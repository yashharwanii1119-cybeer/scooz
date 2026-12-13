import { Router, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { requireAuth } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';

const router = Router();

// Read-only list of fixed Scooz Admins (Honey & Akash) for lead ownership assignment.
// Team joining / invite / user creation workflows are intentionally disabled.
router.get('/', requireAuth, async (_req: Request, res: Response, next) => {
  try {
    const admins = await prisma.user.findMany({
      where: { active: true, role: Role.ADMIN },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
        _count: {
          select: { assignedLeads: true },
        },
      },
    });

    res.json({ success: true, team: admins });
  } catch (err) {
    next(err);
  }
});

export default router;
