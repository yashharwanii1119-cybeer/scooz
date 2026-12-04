import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { AppError } from '../middlewares/error.middleware';
import { ActivityService } from '../services/activity.service';

const router = Router();

const createMemberSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Valid email / login ID is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.nativeEnum(Role).default(Role.STAFF),
  phone: z.string().trim().optional().nullable(),
  active: z.boolean().default(true),
});

const updateMemberSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Valid email / login ID is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().or(z.literal('')),
  role: z.nativeEnum(Role),
  phone: z.string().trim().optional().nullable(),
  active: z.boolean(),
});

const statusSchema = z.object({
  active: z.boolean(),
});

// View team directory (authenticated users can view directory and lead assignees)
router.get('/', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { status, search } = req.query as Record<string, string | undefined>;
    const where: any = {};

    if (status === 'ACTIVE') where.active = true;
    else if (status === 'INACTIVE') where.active = false;

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }

    const members = await prisma.user.findMany({
      where,
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        active: true,
        createdAt: true,
        _count: {
          select: { assignedLeads: true },
        },
      },
    });

    res.json({ success: true, team: members });
  } catch (err) {
    next(err);
  }
});

// Create team member (Admin only)
router.post(
  '/',
  requireAuth,
  requireRole([Role.ADMIN]),
  async (req: Request, res: Response, next) => {
    try {
      const data = createMemberSchema.parse(req.body);
      const email = data.email.toLowerCase();

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw new AppError('A team member with this email / login ID already exists', 409);
      }

      const passwordHash = await bcrypt.hash(data.password, 10);

      const member = await prisma.user.create({
        data: {
          name: data.name,
          email,
          passwordHash,
          role: data.role,
          phone: data.phone || null,
          active: data.active,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          active: true,
          createdAt: true,
          _count: { select: { assignedLeads: true } },
        },
      });

      await ActivityService.log({
        userId: req.user!.id,
        action: 'TEAM_MEMBER_CREATED',
        entityType: 'User',
        entityId: member.id,
        details: `${member.name} (${member.role}) added to team`,
      });

      res.status(201).json({ success: true, member });
    } catch (err) {
      next(err);
    }
  }
);

// Edit team member details & role (Admin only)
router.put(
  '/:id',
  requireAuth,
  requireRole([Role.ADMIN]),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError('Team member not found', 404);
      }

      const data = updateMemberSchema.parse(req.body);
      const email = data.email.toLowerCase();

      if (email !== existing.email) {
        const dup = await prisma.user.findUnique({ where: { email } });
        if (dup) {
          throw new AppError('Another team member already uses this email / login ID', 409);
        }
      }

      // Guardrail: prevent self-demotion or self-deactivation
      if (id === req.user!.id) {
        if (data.role !== Role.ADMIN) {
          throw new AppError('You cannot downgrade your own Admin role.', 400);
        }
        if (!data.active) {
          throw new AppError('You cannot deactivate your own active Admin account.', 400);
        }
      }

      // Guardrail: prevent removing the last active Admin
      if (existing.role === Role.ADMIN && existing.active && (data.role !== Role.ADMIN || !data.active)) {
        const otherActiveAdmins = await prisma.user.count({
          where: { role: Role.ADMIN, active: true, id: { not: id } },
        });
        if (otherActiveAdmins === 0) {
          throw new AppError('At least one active Admin must remain in the system.', 400);
        }
      }

      const updateData: any = {
        name: data.name,
        email,
        role: data.role,
        phone: data.phone || null,
        active: data.active,
      };

      if (data.password && data.password.trim().length > 0) {
        updateData.passwordHash = await bcrypt.hash(data.password, 10);
        updateData.tokenVersion = { increment: 1 };
      } else if (!data.active && existing.active) {
        updateData.tokenVersion = { increment: 1 };
      }

      const member = await prisma.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          active: true,
          createdAt: true,
          _count: { select: { assignedLeads: true } },
        },
      });

      await ActivityService.log({
        userId: req.user!.id,
        action: 'TEAM_MEMBER_UPDATED',
        entityType: 'User',
        entityId: member.id,
        details: `${member.name} (${member.role}, ${member.active ? 'Active' : 'Inactive'}) updated`,
      });

      res.json({ success: true, member });
    } catch (err) {
      next(err);
    }
  }
);

// Toggle active/inactive status (Admin only)
router.patch(
  '/:id/status',
  requireAuth,
  requireRole([Role.ADMIN]),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      const { active } = statusSchema.parse(req.body);

      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError('Team member not found', 404);
      }

      if (id === req.user!.id && !active) {
        throw new AppError('You cannot deactivate your own Admin account.', 400);
      }

      if (existing.role === Role.ADMIN && existing.active && !active) {
        const otherActiveAdmins = await prisma.user.count({
          where: { role: Role.ADMIN, active: true, id: { not: id } },
        });
        if (otherActiveAdmins === 0) {
          throw new AppError('At least one active Admin must remain in the system.', 400);
        }
      }

      const member = await prisma.user.update({
        where: { id },
        data: {
          active,
          tokenVersion: !active ? { increment: 1 } : undefined,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          active: true,
          createdAt: true,
          _count: { select: { assignedLeads: true } },
        },
      });

      await ActivityService.log({
        userId: req.user!.id,
        action: active ? 'TEAM_MEMBER_ACTIVATED' : 'TEAM_MEMBER_DEACTIVATED',
        entityType: 'User',
        entityId: member.id,
        details: `${member.name} marked as ${active ? 'Active' : 'Inactive'}`,
      });

      res.json({ success: true, member });
    } catch (err) {
      next(err);
    }
  }
);

// Remove team member (Admin only)
router.delete(
  '/:id',
  requireAuth,
  requireRole([Role.ADMIN]),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      if (id === req.user!.id) {
        throw new AppError('You cannot delete your own Admin account.', 400);
      }

      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        throw new AppError('Team member not found', 404);
      }

      if (existing.role === Role.ADMIN && existing.active) {
        const otherActiveAdmins = await prisma.user.count({
          where: { role: Role.ADMIN, active: true, id: { not: id } },
        });
        if (otherActiveAdmins === 0) {
          throw new AppError('At least one active Admin must remain in the system.', 400);
        }
      }

      await prisma.user.delete({ where: { id } });

      await ActivityService.log({
        userId: req.user!.id,
        action: 'TEAM_MEMBER_DELETED',
        entityType: 'User',
        entityId: existing.id,
        details: `${existing.name} (${existing.email}) removed from team`,
      });

      res.json({ success: true, message: 'Team member removed successfully' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
