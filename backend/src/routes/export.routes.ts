import { Router, Request, Response } from 'express';
import { AccountEntryType, LabourPaymentMode, LabourPaymentType, LeadStatus } from '@prisma/client';
import { requireAuth } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { createCsv } from '../utils/csv.util';

const router = Router();

const LEAD_COLUMNS = [
  'Lead Code',
  'Customer Name',
  'Contact Info',
  'Requirement',
  'Source',
  'Status',
  'Assigned Admin',
  'Enquiry Date',
  'Notes',
];

const ACCOUNT_COLUMNS = [
  'Entry Code',
  'Type',
  'Category',
  'Description / Client or Vendor',
  'Reference',
  'Payment Mode',
  'Amount (INR)',
  'Date',
  'Recorded By',
];

const LABOUR_PAYMENT_COLUMNS = [
  'Payment Code',
  'Worker Name',
  'Role / Work Type',
  'Payment Type',
  'Amount (INR)',
  'Payment Mode',
  'Payment Date',
  'Notes',
  'Recorded By',
];

const MATERIAL_STOCK_COLUMNS = [
  'Material Code',
  'Material Name',
  'Category',
  'Unit',
  'Supplier',
  'Unit Cost (INR)',
  'Total Purchased',
  'Total Used',
  'Available Stock',
  'Stock Value (INR)',
  'Low Stock Threshold',
  'Status',
];

const MATERIAL_PURCHASE_COLUMNS = [
  'Purchase Code',
  'Material Name',
  'Supplier Name',
  'Bill Number',
  'Quantity Purchased',
  'Unit',
  'Unit Cost (INR)',
  'Total Cost (INR)',
  'Payment Status',
  'Purchase Date',
  'Notes',
  'Recorded By',
];

const MATERIAL_USAGE_COLUMNS = [
  'Usage Code',
  'Material Name',
  'Quantity Used',
  'Unit',
  'Used For (Batch / Purpose)',
  'Used By Worker',
  'Remaining Stock',
  'Usage Date',
  'Notes',
  'Recorded By',
];

function formatInrCsv(amount: unknown): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function buildDateWhere(field: string, from?: string, to?: string) {
  if (!from && !to) return {};
  const range: any = {};
  if (from && !isNaN(Date.parse(from))) range.gte = new Date(from);
  if (to && !isNaN(Date.parse(to))) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    range.lte = end;
  }
  return Object.keys(range).length > 0 ? { [field]: range } : {};
}

function sendCsv(res: Response, filenamePrefix: string, csvContent: string) {
  const dateStr = new Date().toISOString().split('T')[0];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="scooz-${filenamePrefix}-${dateStr}.csv"`
  );
  return res.send(csvContent);
}

// Preview row counts, columns, and sample rows before downloading
router.get('/preview', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const {
      leadStatus,
      leadFrom,
      leadTo,
      accountType,
      accountFrom,
      accountTo,
      labourType,
      labourMode,
      labourFrom,
      labourTo,
      materialFrom,
      materialTo,
    } = req.query as Record<string, string | undefined>;

    const leadWhere: any = {
      ...buildDateWhere('enquiryDate', leadFrom, leadTo),
    };
    if (leadStatus && leadStatus !== 'ALL') {
      leadWhere.status = leadStatus as LeadStatus;
    }

    const accountWhere: any = {
      ...buildDateWhere('entryDate', accountFrom, accountTo),
    };
    if (accountType && accountType !== 'ALL') {
      accountWhere.type = accountType as AccountEntryType;
    }

    const labourWhere: any = {
      ...buildDateWhere('paymentDate', labourFrom, labourTo),
    };
    if (labourType && labourType !== 'ALL') {
      labourWhere.paymentType = labourType as LabourPaymentType;
    }
    if (labourMode && labourMode !== 'ALL') {
      labourWhere.paymentMode = labourMode as LabourPaymentMode;
    }

    const purchaseWhere: any = {
      ...buildDateWhere('purchaseDate', materialFrom, materialTo),
    };
    const usageWhere: any = {
      ...buildDateWhere('usageDate', materialFrom, materialTo),
    };

    const [
      leadCount,
      sampleLeads,
      accountCount,
      sampleAccounts,
      labourCount,
      sampleLabour,
      stockCount,
      sampleStock,
      purchaseCount,
      samplePurchases,
      usageCount,
      sampleUsage,
    ] = await Promise.all([
      prisma.lead.count({ where: leadWhere }),
      prisma.lead.findMany({
        where: leadWhere,
        take: 5,
        orderBy: [{ enquiryDate: 'desc' }, { createdAt: 'desc' }],
        include: { assignedTo: { select: { name: true } } },
      }),
      prisma.accountEntry.count({ where: accountWhere }),
      prisma.accountEntry.findMany({
        where: accountWhere,
        take: 5,
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
        include: { createdBy: { select: { name: true } } },
      }),
      prisma.labourPayment.count({ where: labourWhere }),
      prisma.labourPayment.findMany({
        where: labourWhere,
        take: 5,
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.rawMaterial.count(),
      prisma.rawMaterial.findMany({
        take: 5,
        orderBy: { materialName: 'asc' },
      }),
      prisma.stockInward.count({ where: purchaseWhere }),
      prisma.stockInward.findMany({
        where: purchaseWhere,
        take: 5,
        orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
        include: { material: { select: { materialName: true, unit: true } } },
      }),
      prisma.stockUsage.count({ where: usageWhere }),
      prisma.stockUsage.findMany({
        where: usageWhere,
        take: 5,
        orderBy: [{ usageDate: 'desc' }, { createdAt: 'desc' }],
        include: { material: { select: { materialName: true, unit: true } } },
      }),
    ]);

    res.json({
      success: true,
      leads: {
        rowCount: leadCount,
        columns: LEAD_COLUMNS,
        sampleRows: sampleLeads.map((l) => [
          l.leadCode,
          l.customerName,
          l.contactInfo,
          l.requirement,
          l.source,
          l.status,
          l.assignedTo?.name || 'Unassigned',
          l.enquiryDate.toISOString().split('T')[0],
          l.notes || '',
        ]),
      },
      accounts: {
        rowCount: accountCount,
        columns: ACCOUNT_COLUMNS,
        sampleRows: sampleAccounts.map((a) => [
          a.entryCode,
          a.type,
          a.category,
          a.description,
          a.reference || '',
          a.paymentMode,
          formatInrCsv(a.amount),
          a.entryDate.toISOString().split('T')[0],
          a.recordedBy || a.createdBy?.name || '',
        ]),
      },
      labourPayments: {
        rowCount: labourCount,
        columns: LABOUR_PAYMENT_COLUMNS,
        sampleRows: sampleLabour.map((p) => [
          p.paymentCode,
          p.workerName,
          p.roleOrWorkType,
          p.paymentType,
          formatInrCsv(p.amount),
          p.paymentMode,
          p.paymentDate.toISOString().split('T')[0],
          p.notes || '',
          p.recordedBy,
        ]),
      },
      materialsStock: {
        rowCount: stockCount,
        columns: MATERIAL_STOCK_COLUMNS,
        sampleRows: sampleStock.map((m) => {
          const avail = Number(m.currentStock);
          const cost = Number(m.unitCost);
          const thresh = Number(m.lowStockThreshold);
          return [
            m.materialCode,
            m.materialName,
            m.category,
            m.unit,
            m.supplierName,
            formatInrCsv(cost),
            Number(m.totalPurchased),
            Number(m.totalUsed),
            avail,
            formatInrCsv(avail * cost),
            thresh,
            avail <= thresh ? 'Low Stock' : 'In Stock',
          ];
        }),
      },
      materialsPurchases: {
        rowCount: purchaseCount,
        columns: MATERIAL_PURCHASE_COLUMNS,
        sampleRows: samplePurchases.map((i) => [
          i.inwardCode,
          i.material.materialName,
          i.supplierName,
          i.billNumber || '',
          Number(i.quantityPurchased),
          i.material.unit,
          formatInrCsv(i.unitCost),
          formatInrCsv(i.totalCost),
          i.paymentStatus,
          i.purchaseDate.toISOString().split('T')[0],
          i.notes || '',
          i.recordedBy,
        ]),
      },
      materialsUsage: {
        rowCount: usageCount,
        columns: MATERIAL_USAGE_COLUMNS,
        sampleRows: sampleUsage.map((u) => [
          u.usageCode,
          u.material.materialName,
          Number(u.quantityUsed),
          u.material.unit,
          u.usedFor,
          u.usedByWorker || '',
          Number(u.remainingAfter),
          u.usageDate.toISOString().split('T')[0],
          u.notes || '',
          u.recordedBy,
        ]),
      },
    });
  } catch (err) {
    next(err);
  }
});

// 1. Export Leads CSV
router.get('/leads', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { status, from, to } = req.query as Record<string, string | undefined>;
    const where: any = { ...buildDateWhere('enquiryDate', from, to) };
    if (status && status !== 'ALL') {
      where.status = status as LeadStatus;
    }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: [{ enquiryDate: 'desc' }, { createdAt: 'desc' }],
      include: { assignedTo: { select: { name: true } } },
    });

    const rows = leads.map((l) => [
      l.leadCode,
      l.customerName,
      l.contactInfo,
      l.requirement,
      l.source,
      l.status,
      l.assignedTo?.name || 'Unassigned',
      l.enquiryDate.toISOString().split('T')[0],
      l.notes || '',
    ]);

    sendCsv(res, 'leads', createCsv(LEAD_COLUMNS, rows));
  } catch (err) {
    next(err);
  }
});

// 2. Export Accounts CSV
router.get('/accounts', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { type, from, to } = req.query as Record<string, string | undefined>;
    const where: any = { ...buildDateWhere('entryDate', from, to) };
    if (type && type !== 'ALL') {
      where.type = type as AccountEntryType;
    }

    const entries = await prisma.accountEntry.findMany({
      where,
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
      include: { createdBy: { select: { name: true } } },
    });

    const rows = entries.map((a) => [
      a.entryCode,
      a.type,
      a.category,
      a.description,
      a.reference || '',
      a.paymentMode,
      formatInrCsv(a.amount),
      a.entryDate.toISOString().split('T')[0],
      a.recordedBy || a.createdBy?.name || '',
    ]);

    const suffix = type && type !== 'ALL' ? `accounts-${type.toLowerCase()}` : 'accounts';
    sendCsv(res, suffix, createCsv(ACCOUNT_COLUMNS, rows));
  } catch (err) {
    next(err);
  }
});

// 3. Export Labour & Team Payments CSV
router.get('/labour-payments', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { paymentType, paymentMode, from, to } = req.query as Record<
      string,
      string | undefined
    >;
    const where: any = { ...buildDateWhere('paymentDate', from, to) };
    if (paymentType && paymentType !== 'ALL') {
      where.paymentType = paymentType as LabourPaymentType;
    }
    if (paymentMode && paymentMode !== 'ALL') {
      where.paymentMode = paymentMode as LabourPaymentMode;
    }

    const payments = await prisma.labourPayment.findMany({
      where,
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
    });

    const rows = payments.map((p) => [
      p.paymentCode,
      p.workerName,
      p.roleOrWorkType,
      p.paymentType,
      formatInrCsv(p.amount),
      p.paymentMode,
      p.paymentDate.toISOString().split('T')[0],
      p.notes || '',
      p.recordedBy,
    ]);

    sendCsv(res, 'labour-payments', createCsv(LABOUR_PAYMENT_COLUMNS, rows));
  } catch (err) {
    next(err);
  }
});

// 4. Export Raw Materials Current Stock CSV
router.get('/materials-stock', requireAuth, async (_req: Request, res: Response, next) => {
  try {
    const materials = await prisma.rawMaterial.findMany({
      orderBy: { materialName: 'asc' },
    });

    const rows = materials.map((m) => {
      const avail = Number(m.currentStock);
      const cost = Number(m.unitCost);
      const thresh = Number(m.lowStockThreshold);
      return [
        m.materialCode,
        m.materialName,
        m.category,
        m.unit,
        m.supplierName,
        formatInrCsv(cost),
        Number(m.totalPurchased),
        Number(m.totalUsed),
        avail,
        formatInrCsv(avail * cost),
        thresh,
        avail <= thresh ? 'Low Stock' : 'In Stock',
      ];
    });

    sendCsv(res, 'materials-stock', createCsv(MATERIAL_STOCK_COLUMNS, rows));
  } catch (err) {
    next(err);
  }
});

// 5. Export Raw Material Purchases / Inward History CSV
router.get('/materials-purchases', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { from, to } = req.query as Record<string, string | undefined>;
    const where: any = { ...buildDateWhere('purchaseDate', from, to) };

    const inwards = await prisma.stockInward.findMany({
      where,
      orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
      include: { material: { select: { materialName: true, unit: true } } },
    });

    const rows = inwards.map((i) => [
      i.inwardCode,
      i.material.materialName,
      i.supplierName,
      i.billNumber || '',
      Number(i.quantityPurchased),
      i.material.unit,
      formatInrCsv(i.unitCost),
      formatInrCsv(i.totalCost),
      i.paymentStatus,
      i.purchaseDate.toISOString().split('T')[0],
      i.notes || '',
      i.recordedBy,
    ]);

    sendCsv(res, 'materials-purchases', createCsv(MATERIAL_PURCHASE_COLUMNS, rows));
  } catch (err) {
    next(err);
  }
});

// 6. Export Raw Material Usage History CSV
router.get('/materials-usage', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { from, to } = req.query as Record<string, string | undefined>;
    const where: any = { ...buildDateWhere('usageDate', from, to) };

    const usages = await prisma.stockUsage.findMany({
      where,
      orderBy: [{ usageDate: 'desc' }, { createdAt: 'desc' }],
      include: { material: { select: { materialName: true, unit: true } } },
    });

    const rows = usages.map((u) => [
      u.usageCode,
      u.material.materialName,
      Number(u.quantityUsed),
      u.material.unit,
      u.usedFor,
      u.usedByWorker || '',
      Number(u.remainingAfter),
      u.usageDate.toISOString().split('T')[0],
      u.notes || '',
      u.recordedBy,
    ]);

    sendCsv(res, 'materials-usage', createCsv(MATERIAL_USAGE_COLUMNS, rows));
  } catch (err) {
    next(err);
  }
});

export default router;
