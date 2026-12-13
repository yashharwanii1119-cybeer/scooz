import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { LabourPaymentMode, LabourPaymentType } from '@prisma/client';
import { requireAuth } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { AppError } from '../middlewares/error.middleware';
import { ActivityService } from '../services/activity.service';
import { resolveRecordedBy } from '../utils/recorded-by';

const router = Router();

const workerSchema = z.object({
  name: z.string().trim().min(2, 'Worker name must be at least 2 characters'),
  roleOrWorkType: z.string().trim().min(2, 'Role / work type is required'),
  phone: z.string().trim().optional().nullable(),
  rateType: z.string().trim().min(1).default('Daily'),
  baseRate: z.coerce.number().min(0, 'Rate cannot be negative').default(0),
  active: z.boolean().default(true),
});

const paymentSchema = z.object({
  workerId: z.string().uuid().optional().nullable().or(z.literal('')),
  workerName: z.string().trim().min(2, 'Worker name is required'),
  roleOrWorkType: z.string().trim().min(2, 'Role / work type is required'),
  paymentType: z.nativeEnum(LabourPaymentType),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  paymentMode: z.nativeEnum(LabourPaymentMode).default(LabourPaymentMode.CASH),
  paymentDate: z.string().optional(),
  notes: z.string().trim().optional().nullable(),
  recordedBy: z.string().trim().optional(),
});

// ================= WORKERS (PAYROLL CONTACTS ONLY, NO LOGIN) =================

router.get('/workers', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { search, active } = req.query as Record<string, string | undefined>;
    const where: any = {};

    if (active === 'true') where.active = true;
    else if (active === 'false') where.active = false;

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { roleOrWorkType: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    const workers = await prisma.worker.findMany({
      where,
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
      include: {
        payments: {
          select: { paymentType: true, amount: true },
        },
      },
    });

    const serialized = workers.map((w) => {
      let totalPaid = 0;
      let totalAdvances = 0;
      let totalDeductions = 0;
      for (const p of w.payments) {
        const amt = Number(p.amount);
        if (p.paymentType === 'ADVANCE') totalAdvances += amt;
        else if (p.paymentType === 'DEDUCTION') totalDeductions += amt;
        else totalPaid += amt;
      }
      const advanceBalance = Math.max(0, totalAdvances - totalDeductions);
      return {
        id: w.id,
        name: w.name,
        roleOrWorkType: w.roleOrWorkType,
        phone: w.phone,
        rateType: w.rateType,
        baseRate: Number(w.baseRate),
        active: w.active,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt,
        stats: {
          paymentCount: w.payments.length,
          totalPaid: totalPaid + totalAdvances - totalDeductions,
          totalAdvances,
          totalDeductions,
          advanceBalance,
        },
      };
    });

    res.json({ success: true, workers: serialized });
  } catch (err) {
    next(err);
  }
});

router.post('/workers', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const data = workerSchema.parse(req.body);
    const worker = await prisma.worker.create({
      data: {
        name: data.name,
        roleOrWorkType: data.roleOrWorkType,
        phone: data.phone || null,
        rateType: data.rateType,
        baseRate: data.baseRate,
        active: data.active,
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'WORKER_ADDED',
      entityType: 'Worker',
      entityId: worker.id,
      details: `${worker.name} (${worker.roleOrWorkType}) added to labour roster`,
    });

    res.status(201).json({
      success: true,
      worker: { ...worker, baseRate: Number(worker.baseRate) },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/workers/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.worker.findUnique({ where: { id } });
    if (!existing) throw new AppError('Worker record not found', 404);

    const data = workerSchema.parse(req.body);
    const worker = await prisma.worker.update({
      where: { id },
      data: {
        name: data.name,
        roleOrWorkType: data.roleOrWorkType,
        phone: data.phone || null,
        rateType: data.rateType,
        baseRate: data.baseRate,
        active: data.active,
      },
    });

    res.json({
      success: true,
      worker: { ...worker, baseRate: Number(worker.baseRate) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/workers/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.worker.findUnique({ where: { id } });
    if (!existing) throw new AppError('Worker record not found', 404);

    await prisma.worker.delete({ where: { id } });
    res.json({ success: true, message: 'Worker removed from payroll roster' });
  } catch (err) {
    next(err);
  }
});

// ================= LABOUR & TEAM PAYMENT LEDGER =================

router.get('/payments', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { search, workerName, paymentType, paymentMode, from, to } = req.query as Record<
      string,
      string | undefined
    >;

    const andConditions: any[] = [];

    if (paymentType && paymentType !== 'ALL') {
      andConditions.push({ paymentType: paymentType as LabourPaymentType });
    }
    if (paymentMode && paymentMode !== 'ALL') {
      andConditions.push({ paymentMode: paymentMode as LabourPaymentMode });
    }
    if (workerName && workerName !== 'ALL') {
      andConditions.push({ workerName: { equals: workerName, mode: 'insensitive' } });
    }
    if (from || to) {
      const range: any = {};
      if (from && !isNaN(Date.parse(from))) range.gte = new Date(from);
      if (to && !isNaN(Date.parse(to))) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        range.lte = end;
      }
      if (Object.keys(range).length > 0) {
        andConditions.push({ paymentDate: range });
      }
    }
    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { paymentCode: { contains: q, mode: 'insensitive' } },
          { workerName: { contains: q, mode: 'insensitive' } },
          { roleOrWorkType: { contains: q, mode: 'insensitive' } },
          { notes: { contains: q, mode: 'insensitive' } },
          { recordedBy: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const [payments, allPayments] = await Promise.all([
      prisma.labourPayment.findMany({
        where,
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          worker: { select: { id: true, name: true, roleOrWorkType: true, phone: true } },
        },
      }),
      prisma.labourPayment.findMany({
        select: {
          workerName: true,
          roleOrWorkType: true,
          paymentType: true,
          amount: true,
          paymentDate: true,
        },
      }),
    ]);

    let totalPaidThisMonth = 0;
    let totalAdvances = 0;
    let totalDeductions = 0;
    let totalWagesAndSalary = 0;

    const workerMap = new Map<
      string,
      {
        workerName: string;
        roleOrWorkType: string;
        totalWages: number;
        totalAdvances: number;
        totalDeductions: number;
        netPaid: number;
        pendingBalance: number;
        paymentCount: number;
      }
    >();

    for (const p of allPayments) {
      const amt = Number(p.amount);
      const pd = new Date(p.paymentDate);
      const isThisMonth = pd >= monthStart && pd <= monthEnd;

      if (p.paymentType === 'ADVANCE') {
        totalAdvances += amt;
        if (isThisMonth) totalPaidThisMonth += amt;
      } else if (p.paymentType === 'DEDUCTION') {
        totalDeductions += amt;
        if (isThisMonth) totalPaidThisMonth -= amt;
      } else {
        totalWagesAndSalary += amt;
        if (isThisMonth) totalPaidThisMonth += amt;
      }

      const key = p.workerName.toLowerCase();
      if (!workerMap.has(key)) {
        workerMap.set(key, {
          workerName: p.workerName,
          roleOrWorkType: p.roleOrWorkType,
          totalWages: 0,
          totalAdvances: 0,
          totalDeductions: 0,
          netPaid: 0,
          pendingBalance: 0,
          paymentCount: 0,
        });
      }
      const agg = workerMap.get(key)!;
      agg.paymentCount += 1;
      if (p.paymentType === 'ADVANCE') {
        agg.totalAdvances += amt;
        agg.netPaid += amt;
      } else if (p.paymentType === 'DEDUCTION') {
        agg.totalDeductions += amt;
        agg.netPaid -= amt;
      } else {
        agg.totalWages += amt;
        agg.netPaid += amt;
      }
      agg.pendingBalance = Math.max(0, agg.totalAdvances - agg.totalDeductions);
    }

    const pendingBalance = Math.max(0, totalAdvances - totalDeductions);
    const workerBreakdown = Array.from(workerMap.values()).sort((a, b) => b.netPaid - a.netPaid);

    const serialized = payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
    }));

    res.json({
      success: true,
      summary: {
        totalPaidThisMonth: Math.max(0, totalPaidThisMonth),
        totalAdvances,
        totalDeductions,
        pendingBalance,
        totalNetPaid: Math.max(0, totalWagesAndSalary + totalAdvances - totalDeductions),
        entryCount: serialized.length,
      },
      workerBreakdown,
      payments: serialized,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/payments', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const data = paymentSchema.parse(req.body);
    const recordedBy = resolveRecordedBy(req, data.recordedBy);

    let workerId: string | null = null;
    let workerName = data.workerName;
    let roleOrWorkType = data.roleOrWorkType;

    if (data.workerId) {
      const worker = await prisma.worker.findUnique({ where: { id: data.workerId } });
      if (!worker) throw new AppError('Selected worker not found', 404);
      workerId = worker.id;
      workerName = worker.name;
      if (!req.body.roleOrWorkType) {
        roleOrWorkType = worker.roleOrWorkType;
      }
    }

    const year = new Date().getFullYear();
    let seq = (await prisma.labourPayment.count()) + 1;
    let paymentCode = `LP-${year}-${String(seq).padStart(4, '0')}`;
    while (await prisma.labourPayment.findUnique({ where: { paymentCode } })) {
      seq++;
      paymentCode = `LP-${year}-${String(seq).padStart(4, '0')}`;
    }

    const parsedDate =
      data.paymentDate && !isNaN(Date.parse(data.paymentDate))
        ? new Date(data.paymentDate)
        : new Date();

    const payment = await prisma.labourPayment.create({
      data: {
        paymentCode,
        workerId,
        workerName,
        roleOrWorkType,
        paymentType: data.paymentType,
        amount: data.amount,
        paymentMode: data.paymentMode,
        paymentDate: parsedDate,
        notes: data.notes || null,
        recordedBy,
      },
      include: {
        worker: { select: { id: true, name: true, roleOrWorkType: true, phone: true } },
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'LABOUR_PAYMENT_RECORDED',
      entityType: 'LabourPayment',
      entityId: payment.id,
      details: `${payment.paymentCode} — ${payment.workerName} (${payment.paymentType}): ₹${Number(payment.amount).toLocaleString('en-IN')} by ${recordedBy}`,
    });

    res.status(201).json({
      success: true,
      payment: { ...payment, amount: Number(payment.amount) },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/payments/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.labourPayment.findUnique({ where: { id } });
    if (!existing) throw new AppError('Payment record not found', 404);

    const data = paymentSchema.parse(req.body);
    const updatedBy = resolveRecordedBy(req);
    const recordedBy = existing.recordedBy || updatedBy;

    let workerId: string | null = null;
    if (data.workerId) {
      const worker = await prisma.worker.findUnique({ where: { id: data.workerId } });
      if (!worker) throw new AppError('Selected worker not found', 404);
      workerId = worker.id;
    }

    const parsedDate =
      data.paymentDate && !isNaN(Date.parse(data.paymentDate))
        ? new Date(data.paymentDate)
        : existing.paymentDate;

    const payment = await prisma.labourPayment.update({
      where: { id },
      data: {
        workerId,
        workerName: data.workerName,
        roleOrWorkType: data.roleOrWorkType,
        paymentType: data.paymentType,
        amount: data.amount,
        paymentMode: data.paymentMode,
        paymentDate: parsedDate,
        notes: data.notes ?? null,
        recordedBy,
      },
      include: {
        worker: { select: { id: true, name: true, roleOrWorkType: true, phone: true } },
      },
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'LABOUR_PAYMENT_UPDATED',
      entityType: 'LabourPayment',
      entityId: payment.id,
      details: `${payment.paymentCode} — ${payment.workerName} updated by ${updatedBy}`,
    });

    res.json({
      success: true,
      payment: { ...payment, amount: Number(payment.amount) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/payments/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.labourPayment.findUnique({ where: { id } });
    if (!existing) throw new AppError('Payment record not found', 404);

    await prisma.labourPayment.delete({ where: { id } });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'LABOUR_PAYMENT_DELETED',
      entityType: 'LabourPayment',
      entityId: existing.id,
      details: `${existing.paymentCode} — ${existing.workerName} deleted`,
    });

    res.json({ success: true, message: 'Payment record deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
