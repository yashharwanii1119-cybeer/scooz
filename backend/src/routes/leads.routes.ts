import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { LeadStatus } from '@prisma/client';
import { requireAuth } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { AppError } from '../middlewares/error.middleware';
import { ActivityService } from '../services/activity.service';

const router = Router();

const leadPayloadSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer name must be at least 2 characters'),
  contactInfo: z.string().trim().min(5, 'Contact info is required'),
  requirement: z.string().trim().min(2, 'Enquiry details / requirement is required'),
  source: z.string().trim().min(1).default('Direct Inquiry'),
  status: z.nativeEnum(LeadStatus).default(LeadStatus.NEW),
  assignedToId: z.string().uuid().optional().nullable().or(z.literal('')),
  enquiryDate: z.string().optional(),
  notes: z.string().optional().nullable(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(LeadStatus),
});

router.get('/', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { status, search, assignedToId, from, to } = req.query as Record<string, string | undefined>;

    const andConditions: any[] = [];

    if (status && status !== 'ALL') {
      andConditions.push({ status: status as LeadStatus });
    }

    if (assignedToId && assignedToId !== 'ALL') {
      if (assignedToId === 'UNASSIGNED') {
        andConditions.push({ assignedToId: null });
      } else {
        andConditions.push({ assignedToId });
      }
    }

    if (from || to) {
      const dateRange: any = {};
      if (from && !isNaN(Date.parse(from))) dateRange.gte = new Date(from);
      if (to && !isNaN(Date.parse(to))) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        dateRange.lte = end;
      }
      if (Object.keys(dateRange).length > 0) {
        andConditions.push({ enquiryDate: dateRange });
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { leadCode: { contains: q, mode: 'insensitive' } },
          { customerName: { contains: q, mode: 'insensitive' } },
          { contactInfo: { contains: q, mode: 'insensitive' } },
          { requirement: { contains: q, mode: 'insensitive' } },
          { source: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const leads = await prisma.lead.findMany({
      where,
      orderBy: [{ enquiryDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    res.json({ success: true, leads });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const data = leadPayloadSchema.parse(req.body);

    let seq = (await prisma.lead.count()) + 1;
    const year = new Date().getFullYear();
    let leadCode = `LD-${year}-${String(seq).padStart(4, '0')}`;
    while (await prisma.lead.findUnique({ where: { leadCode } })) {
      seq++;
      leadCode = `LD-${year}-${String(seq).padStart(4, '0')}`;
    }

    let assignedToId: string | null = null;
    if (data.assignedToId) {
      const assignee = await prisma.user.findUnique({ where: { id: data.assignedToId } });
      if (!assignee) {
        throw new AppError('Assigned team member not found', 400);
      }
      assignedToId = assignee.id;
    }

    const parsedDate =
      data.enquiryDate && !isNaN(Date.parse(data.enquiryDate))
        ? new Date(data.enquiryDate)
        : new Date();

    const lead = await prisma.lead.create({
      data: {
        leadCode,
        customerName: data.customerName,
        contactInfo: data.contactInfo,
        requirement: data.requirement,
        source: data.source || 'Direct Inquiry',
        status: data.status,
        assignedToId,
        enquiryDate: parsedDate,
        notes: data.notes || null,
        createdById: req.user!.id,
      },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'LEAD_CREATED',
      entityType: 'Lead',
      entityId: lead.id,
      details: `${lead.leadCode} — ${lead.customerName} (${lead.status})`,
    });

    res.status(201).json({ success: true, lead });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Lead enquiry not found', 404);
    }

    const data = leadPayloadSchema.parse(req.body);

    let assignedToId: string | null = null;
    if (data.assignedToId) {
      const assignee = await prisma.user.findUnique({ where: { id: data.assignedToId } });
      if (!assignee) {
        throw new AppError('Assigned team member not found', 400);
      }
      assignedToId = assignee.id;
    }

    const parsedDate =
      data.enquiryDate && !isNaN(Date.parse(data.enquiryDate))
        ? new Date(data.enquiryDate)
        : existing.enquiryDate;

    const lead = await prisma.lead.update({
      where: { id },
      data: {
        customerName: data.customerName,
        contactInfo: data.contactInfo,
        requirement: data.requirement,
        source: data.source || 'Direct Inquiry',
        status: data.status,
        assignedToId,
        enquiryDate: parsedDate,
        notes: data.notes ?? null,
      },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'LEAD_UPDATED',
      entityType: 'Lead',
      entityId: lead.id,
      details: `${lead.leadCode} — ${lead.customerName} updated`,
    });

    res.json({ success: true, lead });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Lead enquiry not found', 404);
    }

    const { status } = updateStatusSchema.parse(req.body);

    const lead = await prisma.lead.update({
      where: { id },
      data: { status },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'LEAD_STATUS_CHANGED',
      entityType: 'Lead',
      entityId: lead.id,
      details: `${lead.leadCode} status changed from ${existing.status} to ${status}`,
    });

    res.json({ success: true, lead });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Lead enquiry not found', 404);
    }

    await prisma.lead.delete({ where: { id } });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'LEAD_DELETED',
      entityType: 'Lead',
      entityId: existing.id,
      details: `${existing.leadCode} — ${existing.customerName} deleted`,
    });

    res.json({ success: true, message: 'Lead enquiry deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
