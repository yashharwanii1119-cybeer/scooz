import { Router, Request, Response } from 'express';
import { AccountEntryType, LeadStatus } from '@prisma/client';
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
  'Assigned Member',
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

const TEAM_COLUMNS = [
  'Name',
  'Email / Login ID',
  'Role',
  'Status',
  'Phone',
  'Assigned Leads',
  'Joined Date',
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
    `attachment; filename="footflow-${filenamePrefix}-${dateStr}.csv"`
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
      teamStatus,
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

    const teamWhere: any = {};
    if (teamStatus === 'ACTIVE') teamWhere.active = true;
    else if (teamStatus === 'INACTIVE') teamWhere.active = false;

    const [
      leadCount,
      sampleLeads,
      accountCount,
      sampleAccounts,
      teamCount,
      sampleTeam,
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
      prisma.user.count({ where: teamWhere }),
      prisma.user.findMany({
        where: teamWhere,
        take: 5,
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
        include: { _count: { select: { assignedLeads: true } } },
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
          a.createdBy?.name || '',
        ]),
      },
      team: {
        rowCount: teamCount,
        columns: TEAM_COLUMNS,
        sampleRows: sampleTeam.map((u) => [
          u.name,
          u.email,
          u.role,
          u.active ? 'Active' : 'Inactive',
          u.phone || '',
          u._count.assignedLeads,
          u.createdAt.toISOString().split('T')[0],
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

    const csv = createCsv(LEAD_COLUMNS, rows);
    sendCsv(res, 'leads', csv);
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
      a.createdBy?.name || '',
    ]);

    const suffix = type && type !== 'ALL' ? `accounts-${type.toLowerCase()}` : 'accounts';
    const csv = createCsv(ACCOUNT_COLUMNS, rows);
    sendCsv(res, suffix, csv);
  } catch (err) {
    next(err);
  }
});

// 3. Export Team Directory CSV
router.get('/team', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { status } = req.query as Record<string, string | undefined>;
    const where: any = {};
    if (status === 'ACTIVE') where.active = true;
    else if (status === 'INACTIVE') where.active = false;

    const users = await prisma.user.findMany({
      where,
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { assignedLeads: true } } },
    });

    const rows = users.map((u) => [
      u.name,
      u.email,
      u.role,
      u.active ? 'Active' : 'Inactive',
      u.phone || '',
      u._count.assignedLeads,
      u.createdAt.toISOString().split('T')[0],
    ]);

    const csv = createCsv(TEAM_COLUMNS, rows);
    sendCsv(res, 'team', csv);
  } catch (err) {
    next(err);
  }
});

export default router;
