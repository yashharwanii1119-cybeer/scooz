import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { AccountEntryType, PaymentMode } from '@prisma/client';
import { requireAuth } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { AppError } from '../middlewares/error.middleware';
import { ActivityService } from '../services/activity.service';
import { resolveRecordedBy } from '../utils/recorded-by';

const router = Router();

const accountEntrySchema = z.object({
  type: z.nativeEnum(AccountEntryType),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  category: z.string().trim().min(2, 'Category is required'),
  description: z.string().trim().min(2, 'Description / Client or Vendor reference is required'),
  reference: z.string().trim().optional().nullable(),
  paymentMode: z.nativeEnum(PaymentMode).default(PaymentMode.BANK_TRANSFER),
  entryDate: z.string().optional(),
  recordedBy: z.string().trim().optional(),
});

router.get('/', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { type, from, to, search } = req.query as Record<string, string | undefined>;

    const andConditions: any[] = [];

    if (type && type !== 'ALL') {
      andConditions.push({ type: type as AccountEntryType });
    }

    if (from || to) {
      const dateRange: any = {};
      if (from && !isNaN(Date.parse(from))) {
        dateRange.gte = new Date(from);
      }
      if (to && !isNaN(Date.parse(to))) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        dateRange.lte = end;
      }
      if (Object.keys(dateRange).length > 0) {
        andConditions.push({ entryDate: dateRange });
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { entryCode: { contains: q, mode: 'insensitive' } },
          { category: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { reference: { contains: q, mode: 'insensitive' } },
          { recordedBy: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const [entries, allMatchingForDate] = await Promise.all([
      prisma.accountEntry.findMany({
        where,
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          createdBy: { select: { id: true, name: true } },
        },
      }),
      prisma.accountEntry.findMany({
        where: andConditions.some((c) => c.entryDate)
          ? { entryDate: andConditions.find((c) => c.entryDate).entryDate }
          : {},
        select: { type: true, amount: true },
      }),
    ]);

    let totalRevenue = 0;
    let totalExpenses = 0;
    for (const item of allMatchingForDate) {
      const amt = Number(item.amount);
      if (item.type === 'REVENUE') totalRevenue += amt;
      else totalExpenses += amt;
    }

    const serialized = entries.map((e) => ({
      ...e,
      amount: Number(e.amount),
    }));

    res.json({
      success: true,
      summary: {
        totalRevenue,
        totalExpenses,
        netBalance: totalRevenue - totalExpenses,
        entryCount: serialized.length,
      },
      entries: serialized,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const data = accountEntrySchema.parse(req.body);
    const recordedBy = resolveRecordedBy(req, data.recordedBy);

    const prefix = data.type === AccountEntryType.REVENUE ? 'REV' : 'EXP';
    const year = new Date().getFullYear();
    let seq = (await prisma.accountEntry.count({ where: { type: data.type } })) + 1;
    let entryCode = `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
    while (await prisma.accountEntry.findUnique({ where: { entryCode } })) {
      seq++;
      entryCode = `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
    }

    const parsedDate =
      data.entryDate && !isNaN(Date.parse(data.entryDate))
        ? new Date(data.entryDate)
        : new Date();

    const entry = await prisma.accountEntry.create({
      data: {
        entryCode,
        type: data.type,
        amount: data.amount,
        category: data.category,
        description: data.description,
        reference: data.reference || null,
        paymentMode: data.paymentMode,
        entryDate: parsedDate,
        recordedBy,
        createdById: req.user!.id,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: data.type === 'REVENUE' ? 'REVENUE_RECORDED' : 'EXPENSE_RECORDED',
      entityType: 'AccountEntry',
      entityId: entry.id,
      details: `${entry.entryCode} — ${entry.category}: ₹${Number(entry.amount).toLocaleString('en-IN')} by ${recordedBy}`,
    });

    res.status(201).json({
      success: true,
      entry: { ...entry, amount: Number(entry.amount) },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.accountEntry.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Account entry not found', 404);
    }

    const data = accountEntrySchema.parse(req.body);
    const updatedBy = resolveRecordedBy(req);
    const recordedBy = existing.recordedBy || updatedBy;
    const parsedDate =
      data.entryDate && !isNaN(Date.parse(data.entryDate))
        ? new Date(data.entryDate)
        : existing.entryDate;

    const entry = await prisma.accountEntry.update({
      where: { id },
      data: {
        type: data.type,
        amount: data.amount,
        category: data.category,
        description: data.description,
        reference: data.reference ?? null,
        paymentMode: data.paymentMode,
        entryDate: parsedDate,
        recordedBy,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'ACCOUNT_ENTRY_UPDATED',
      entityType: 'AccountEntry',
      entityId: entry.id,
      details: `${entry.entryCode} — ${entry.category} updated by ${updatedBy}`,
    });

    res.json({
      success: true,
      entry: { ...entry, amount: Number(entry.amount) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.accountEntry.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Account entry not found', 404);
    }

    await prisma.accountEntry.delete({ where: { id } });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'ACCOUNT_ENTRY_DELETED',
      entityType: 'AccountEntry',
      entityId: existing.id,
      details: `${existing.entryCode} (${existing.type}) deleted`,
    });

    res.json({ success: true, message: 'Account entry deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
