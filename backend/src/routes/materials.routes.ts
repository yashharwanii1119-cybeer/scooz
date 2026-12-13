import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { PurchasePaymentStatus } from '@prisma/client';
import { requireAuth } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { AppError } from '../middlewares/error.middleware';
import { ActivityService } from '../services/activity.service';
import { resolveRecordedBy } from '../utils/recorded-by';

const router = Router();

const inwardSchema = z.object({
  materialId: z.string().uuid().optional().nullable().or(z.literal('')),
  materialName: z.string().trim().min(2, 'Material name is required').optional(),
  category: z.string().trim().min(1).default('General'),
  unit: z.string().trim().min(1).default('pcs'),
  lowStockThreshold: z.coerce.number().min(0).default(10),
  supplierName: z.string().trim().min(2, 'Supplier name is required'),
  supplierContact: z.string().trim().optional().nullable(),
  billNumber: z.string().trim().optional().nullable(),
  quantityPurchased: z.coerce.number().positive('Quantity purchased must be greater than 0'),
  unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative'),
  purchaseDate: z.string().optional(),
  paymentStatus: z.nativeEnum(PurchasePaymentStatus).default(PurchasePaymentStatus.PAID),
  notes: z.string().trim().optional().nullable(),
  recordedBy: z.string().trim().optional(),
});

const usageSchema = z.object({
  materialId: z.string().uuid('Please select a raw material'),
  quantityUsed: z.coerce.number().positive('Quantity used must be greater than 0'),
  usedFor: z.string().trim().min(2, 'Purpose / batch / order is required'),
  workerId: z.string().uuid().optional().nullable().or(z.literal('')),
  usedByWorker: z.string().trim().optional().nullable(),
  usageDate: z.string().optional(),
  notes: z.string().trim().optional().nullable(),
  recordedBy: z.string().trim().optional(),
});

const updateMaterialSchema = z.object({
  materialName: z.string().trim().min(2, 'Material name is required'),
  category: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  supplierName: z.string().trim().min(2),
  supplierContact: z.string().trim().optional().nullable(),
  lowStockThreshold: z.coerce.number().min(0),
});

function serializeMaterial(m: any) {
  const currentStock = Number(m.currentStock);
  const unitCost = Number(m.unitCost);
  const lowStockThreshold = Number(m.lowStockThreshold);
  return {
    id: m.id,
    materialCode: m.materialCode,
    materialName: m.materialName,
    category: m.category,
    unit: m.unit,
    supplierName: m.supplierName,
    supplierContact: m.supplierContact,
    unitCost,
    totalPurchased: Number(m.totalPurchased),
    totalUsed: Number(m.totalUsed),
    currentStock,
    lowStockThreshold,
    stockValue: Number((currentStock * unitCost).toFixed(2)),
    isLowStock: currentStock <= lowStockThreshold,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

// Overview + Inventory + Inward & Usage History
router.get('/', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { search, from, to } = req.query as Record<string, string | undefined>;

    const matWhere: any = {};
    if (search && search.trim()) {
      const q = search.trim();
      matWhere.OR = [
        { materialCode: { contains: q, mode: 'insensitive' } },
        { materialName: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
        { supplierName: { contains: q, mode: 'insensitive' } },
      ];
    }

    const dateRange: any = {};
    if (from && !isNaN(Date.parse(from))) dateRange.gte = new Date(from);
    if (to && !isNaN(Date.parse(to))) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      dateRange.lte = end;
    }
    const hasDate = Object.keys(dateRange).length > 0;

    const inwardWhere: any = hasDate ? { purchaseDate: dateRange } : {};
    const usageWhere: any = hasDate ? { usageDate: dateRange } : {};

    if (search && search.trim()) {
      const q = search.trim();
      inwardWhere.OR = [
        { inwardCode: { contains: q, mode: 'insensitive' } },
        { supplierName: { contains: q, mode: 'insensitive' } },
        { billNumber: { contains: q, mode: 'insensitive' } },
        { material: { materialName: { contains: q, mode: 'insensitive' } } },
      ];
      usageWhere.OR = [
        { usageCode: { contains: q, mode: 'insensitive' } },
        { usedFor: { contains: q, mode: 'insensitive' } },
        { usedByWorker: { contains: q, mode: 'insensitive' } },
        { material: { materialName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const [allMaterials, filteredMaterials, inwards, usages, monthInwards] = await Promise.all([
      prisma.rawMaterial.findMany({ orderBy: { materialName: 'asc' } }),
      prisma.rawMaterial.findMany({ where: matWhere, orderBy: { materialName: 'asc' } }),
      prisma.stockInward.findMany({
        where: inwardWhere,
        orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          material: { select: { id: true, materialCode: true, materialName: true, unit: true } },
        },
      }),
      prisma.stockUsage.findMany({
        where: usageWhere,
        orderBy: [{ usageDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          material: { select: { id: true, materialCode: true, materialName: true, unit: true } },
          worker: { select: { id: true, name: true } },
        },
      }),
      prisma.stockInward.findMany({
        where: { purchaseDate: { gte: monthStart, lte: monthEnd } },
        select: { totalCost: true },
      }),
    ]);

    let totalStockValue = 0;
    let lowStockCount = 0;
    let totalConsumedQuantity = 0;
    for (const m of allMaterials) {
      const stk = Number(m.currentStock);
      const cost = Number(m.unitCost);
      const thresh = Number(m.lowStockThreshold);
      totalStockValue += stk * cost;
      if (stk <= thresh) lowStockCount += 1;
      totalConsumedQuantity += Number(m.totalUsed);
    }

    const totalPurchasesThisMonth = monthInwards.reduce(
      (acc, i) => acc + Number(i.totalCost),
      0
    );

    res.json({
      success: true,
      summary: {
        totalMaterials: allMaterials.length,
        totalStockValue: Number(totalStockValue.toFixed(2)),
        lowStockCount,
        totalPurchasesThisMonth: Number(totalPurchasesThisMonth.toFixed(2)),
        totalConsumedQuantity: Number(totalConsumedQuantity.toFixed(2)),
        totalUsageLogs: usages.length,
      },
      materials: filteredMaterials.map(serializeMaterial),
      inwards: inwards.map((i) => ({
        ...i,
        quantityPurchased: Number(i.quantityPurchased),
        unitCost: Number(i.unitCost),
        totalCost: Number(i.totalCost),
      })),
      usages: usages.map((u) => ({
        ...u,
        quantityUsed: Number(u.quantityUsed),
        remainingAfter: Number(u.remainingAfter),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Edit material metadata / low-stock threshold
router.put('/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.rawMaterial.findUnique({ where: { id } });
    if (!existing) throw new AppError('Raw material not found', 404);

    const data = updateMaterialSchema.parse(req.body);

    const dup = await prisma.rawMaterial.findFirst({
      where: {
        materialName: { equals: data.materialName, mode: 'insensitive' },
        id: { not: id },
      },
    });
    if (dup) throw new AppError('Another raw material already uses this name', 409);

    const updated = await prisma.rawMaterial.update({
      where: { id },
      data: {
        materialName: data.materialName,
        category: data.category,
        unit: data.unit,
        supplierName: data.supplierName,
        supplierContact: data.supplierContact || null,
        lowStockThreshold: data.lowStockThreshold,
      },
    });

    res.json({ success: true, material: serializeMaterial(updated) });
  } catch (err) {
    next(err);
  }
});

// Log Inward Purchase (for existing material OR creating new material inline)
router.post('/inward', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const data = inwardSchema.parse(req.body);
    const recordedBy = resolveRecordedBy(req, data.recordedBy);
    const totalCost = Number((data.quantityPurchased * data.unitCost).toFixed(2));
    const parsedDate =
      data.purchaseDate && !isNaN(Date.parse(data.purchaseDate))
        ? new Date(data.purchaseDate)
        : new Date();

    const result = await prisma.$transaction(async (tx) => {
      let material = null;

      if (data.materialId) {
        material = await tx.rawMaterial.findUnique({ where: { id: data.materialId } });
        if (!material) throw new AppError('Raw material not found', 404);
      } else {
        if (!data.materialName) {
          throw new AppError('Please provide a material name or select an existing material', 400);
        }
        material = await tx.rawMaterial.findFirst({
          where: { materialName: { equals: data.materialName, mode: 'insensitive' } },
        });
        if (!material) {
          let matSeq = (await tx.rawMaterial.count()) + 1;
          let materialCode = `MAT-${String(matSeq).padStart(4, '0')}`;
          while (await tx.rawMaterial.findUnique({ where: { materialCode } })) {
            matSeq++;
            materialCode = `MAT-${String(matSeq).padStart(4, '0')}`;
          }
          material = await tx.rawMaterial.create({
            data: {
              materialCode,
              materialName: data.materialName,
              category: data.category,
              unit: data.unit,
              supplierName: data.supplierName,
              supplierContact: data.supplierContact || null,
              unitCost: data.unitCost,
              lowStockThreshold: data.lowStockThreshold,
            },
          });
        }
      }

      const year = new Date().getFullYear();
      let seq = (await tx.stockInward.count()) + 1;
      let inwardCode = `PUR-${year}-${String(seq).padStart(4, '0')}`;
      while (await tx.stockInward.findUnique({ where: { inwardCode } })) {
        seq++;
        inwardCode = `PUR-${year}-${String(seq).padStart(4, '0')}`;
      }

      const inward = await tx.stockInward.create({
        data: {
          inwardCode,
          materialId: material.id,
          supplierName: data.supplierName,
          supplierContact: data.supplierContact || null,
          billNumber: data.billNumber || null,
          quantityPurchased: data.quantityPurchased,
          unitCost: data.unitCost,
          totalCost,
          purchaseDate: parsedDate,
          paymentStatus: data.paymentStatus,
          notes: data.notes || null,
          recordedBy,
        },
        include: {
          material: { select: { id: true, materialCode: true, materialName: true, unit: true } },
        },
      });

      const updatedMaterial = await tx.rawMaterial.update({
        where: { id: material.id },
        data: {
          supplierName: data.supplierName,
          supplierContact: data.supplierContact || material.supplierContact,
          unitCost: data.unitCost,
          totalPurchased: { increment: data.quantityPurchased },
          currentStock: { increment: data.quantityPurchased },
        },
      });

      return { inward, updatedMaterial };
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'STOCK_PURCHASE_LOGGED',
      entityType: 'StockInward',
      entityId: result.inward.id,
      details: `${result.inward.inwardCode} — +${data.quantityPurchased} ${result.updatedMaterial.unit} ${result.updatedMaterial.materialName} from ${data.supplierName} (₹${totalCost.toLocaleString('en-IN')}) by ${recordedBy}`,
    });

    res.status(201).json({
      success: true,
      inward: {
        ...result.inward,
        quantityPurchased: Number(result.inward.quantityPurchased),
        unitCost: Number(result.inward.unitCost),
        totalCost: Number(result.inward.totalCost),
      },
      material: serializeMaterial(result.updatedMaterial),
    });
  } catch (err) {
    next(err);
  }
});

// Log Stock Usage (deducts from currentStock atomically, prevents negative stock)
router.post('/usage', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const data = usageSchema.parse(req.body);
    const recordedBy = resolveRecordedBy(req, data.recordedBy);
    const parsedDate =
      data.usageDate && !isNaN(Date.parse(data.usageDate))
        ? new Date(data.usageDate)
        : new Date();

    const result = await prisma.$transaction(async (tx) => {
      const material = await tx.rawMaterial.findUnique({ where: { id: data.materialId } });
      if (!material) throw new AppError('Raw material not found', 404);

      const available = Number(material.currentStock);
      if (data.quantityUsed > available) {
        throw new AppError(
          `Insufficient stock for ${material.materialName}. Available: ${available} ${material.unit}, Requested: ${data.quantityUsed} ${material.unit}.`,
          400
        );
      }

      let workerId: string | null = null;
      let usedByWorker = data.usedByWorker || null;
      if (data.workerId) {
        const worker = await tx.worker.findUnique({ where: { id: data.workerId } });
        if (!worker) throw new AppError('Selected worker not found', 404);
        workerId = worker.id;
        usedByWorker = worker.name;
      }

      const remainingAfter = Number((available - data.quantityUsed).toFixed(2));

      const year = new Date().getFullYear();
      let seq = (await tx.stockUsage.count()) + 1;
      let usageCode = `USE-${year}-${String(seq).padStart(4, '0')}`;
      while (await tx.stockUsage.findUnique({ where: { usageCode } })) {
        seq++;
        usageCode = `USE-${year}-${String(seq).padStart(4, '0')}`;
      }

      const usage = await tx.stockUsage.create({
        data: {
          usageCode,
          materialId: material.id,
          quantityUsed: data.quantityUsed,
          usedFor: data.usedFor,
          workerId,
          usedByWorker,
          remainingAfter,
          usageDate: parsedDate,
          notes: data.notes || null,
          recordedBy,
        },
        include: {
          material: { select: { id: true, materialCode: true, materialName: true, unit: true } },
          worker: { select: { id: true, name: true } },
        },
      });

      const updatedMaterial = await tx.rawMaterial.update({
        where: { id: material.id },
        data: {
          totalUsed: { increment: data.quantityUsed },
          currentStock: { decrement: data.quantityUsed },
        },
      });

      return { usage, updatedMaterial };
    });

    await ActivityService.log({
      userId: req.user!.id,
      action: 'STOCK_USAGE_LOGGED',
      entityType: 'StockUsage',
      entityId: result.usage.id,
      details: `${result.usage.usageCode} — -${data.quantityUsed} ${result.updatedMaterial.unit} ${result.updatedMaterial.materialName} for "${data.usedFor}" (Remaining: ${Number(result.updatedMaterial.currentStock)} ${result.updatedMaterial.unit}) by ${recordedBy}`,
    });

    res.status(201).json({
      success: true,
      usage: {
        ...result.usage,
        quantityUsed: Number(result.usage.quantityUsed),
        remainingAfter: Number(result.usage.remainingAfter),
      },
      material: serializeMaterial(result.updatedMaterial),
    });
  } catch (err) {
    next(err);
  }
});

// Delete inward purchase record (only if stock does not go negative)
router.delete('/inward/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    await prisma.$transaction(async (tx) => {
      const inward = await tx.stockInward.findUnique({
        where: { id },
        include: { material: true },
      });
      if (!inward) throw new AppError('Purchase record not found', 404);

      const qty = Number(inward.quantityPurchased);
      if (Number(inward.material.currentStock) < qty) {
        throw new AppError(
          `Cannot delete ${inward.inwardCode}: ${qty} ${inward.material.unit} has already been consumed from current stock.`,
          400
        );
      }

      await tx.stockInward.delete({ where: { id } });
      await tx.rawMaterial.update({
        where: { id: inward.materialId },
        data: {
          totalPurchased: { decrement: qty },
          currentStock: { decrement: qty },
        },
      });
    });

    res.json({ success: true, message: 'Purchase record deleted and stock adjusted' });
  } catch (err) {
    next(err);
  }
});

// Delete usage record (restores stock)
router.delete('/usage/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    await prisma.$transaction(async (tx) => {
      const usage = await tx.stockUsage.findUnique({ where: { id } });
      if (!usage) throw new AppError('Usage record not found', 404);

      const qty = Number(usage.quantityUsed);
      await tx.stockUsage.delete({ where: { id } });
      await tx.rawMaterial.update({
        where: { id: usage.materialId },
        data: {
          totalUsed: { decrement: qty },
          currentStock: { increment: qty },
        },
      });
    });

    res.json({ success: true, message: 'Usage record deleted and stock restored' });
  } catch (err) {
    next(err);
  }
});

// Delete a raw material (and its associated logs)
router.delete('/:id', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.rawMaterial.findUnique({ where: { id } });
    if (!existing) throw new AppError('Raw material not found', 404);

    await prisma.rawMaterial.delete({ where: { id } });
    res.json({ success: true, message: 'Raw material deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
