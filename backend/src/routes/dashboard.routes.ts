import { Router, Request, Response } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';

const router = Router();

function buildDateRange(timeFilter?: string, from?: string, to?: string) {
  const now = new Date();
  let gte: Date | undefined;
  let lte: Date | undefined;

  if (timeFilter === 'THIS_MONTH') {
    gte = new Date(now.getFullYear(), now.getMonth(), 1);
    lte = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  } else if (timeFilter === 'THIS_QUARTER') {
    const qMonth = Math.floor(now.getMonth() / 3) * 3;
    gte = new Date(now.getFullYear(), qMonth, 1);
    lte = new Date(now.getFullYear(), qMonth + 3, 0, 23, 59, 59, 999);
  } else {
    if (from && !isNaN(Date.parse(from))) {
      gte = new Date(from);
    }
    if (to && !isNaN(Date.parse(to))) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      lte = end;
    }
  }

  if (!gte && !lte) return undefined;
  const range: any = {};
  if (gte) range.gte = gte;
  if (lte) range.lte = lte;
  return range;
}

router.get('/stats', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const { timeFilter, from, to } = req.query as {
      timeFilter?: string;
      from?: string;
      to?: string;
    };

    const dateRange = buildDateRange(timeFilter, from, to);
    const leadDateWhere = dateRange ? { enquiryDate: dateRange } : {};
    const accountDateWhere = dateRange ? { entryDate: dateRange } : {};

    const [
      leads,
      accountEntries,
      totalTeamMembers,
      activeTeamMembers,
      adminCount,
      recentActivity,
      recentLeads,
    ] = await Promise.all([
      prisma.lead.findMany({
        where: leadDateWhere,
        select: { id: true, status: true, source: true, enquiryDate: true },
      }),
      prisma.accountEntry.findMany({
        where: accountDateWhere,
        select: { id: true, type: true, amount: true, entryDate: true, category: true },
        orderBy: { entryDate: 'asc' },
      }),
      prisma.user.count(),
      prisma.user.count({ where: { active: true } }),
      prisma.user.count({ where: { role: 'ADMIN', active: true } }),
      prisma.activityLog.findMany({
        take: 12,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, role: true } },
        },
      }),
      prisma.lead.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          assignedTo: { select: { id: true, name: true } },
        },
      }),
    ]);

    const totalLeads = leads.length;
    const newLeads = leads.filter((l) => l.status === 'NEW').length;
    const inProgressLeads = leads.filter((l) => l.status === 'IN_PROGRESS').length;
    const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length;
    const closedLeads = leads.filter((l) => l.status === 'CLOSED').length;
    const activePendingEnquiries = newLeads + inProgressLeads;
    const conversionRate =
      totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;

    let totalRevenue = 0;
    let totalExpenses = 0;

    for (const entry of accountEntries) {
      const amt = Number(entry.amount);
      if (entry.type === 'REVENUE') {
        totalRevenue += amt;
      } else {
        totalExpenses += amt;
      }
    }

    const netBalance = totalRevenue - totalExpenses;

    // Build 6-month trend for chart (always covers last 6 months for clean visualization)
    const now = new Date();
    const monthlyTrend: {
      month: string;
      revenue: number;
      expenses: number;
      enquiries: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const label = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });

      const rev = accountEntries
        .filter((e) => {
          const ed = new Date(e.entryDate);
          return e.type === 'REVENUE' && ed.getFullYear() === year && ed.getMonth() === month;
        })
        .reduce((acc, e) => acc + Number(e.amount), 0);

      const exp = accountEntries
        .filter((e) => {
          const ed = new Date(e.entryDate);
          return e.type === 'EXPENSE' && ed.getFullYear() === year && ed.getMonth() === month;
        })
        .reduce((acc, e) => acc + Number(e.amount), 0);

      const enq = leads.filter((l) => {
        const ld = new Date(l.enquiryDate);
        return ld.getFullYear() === year && ld.getMonth() === month;
      }).length;

      monthlyTrend.push({
        month: label,
        revenue: Math.round(rev),
        expenses: Math.round(exp),
        enquiries: enq,
      });
    }

    const leadStatusBreakdown = [
      { status: 'NEW', label: 'New', count: newLeads, color: '#8D5B4C' },
      { status: 'IN_PROGRESS', label: 'In Progress', count: inProgressLeads, color: '#D97706' },
      { status: 'CONVERTED', label: 'Converted', count: convertedLeads, color: '#0F766E' },
      { status: 'CLOSED', label: 'Closed', count: closedLeads, color: '#78716C' },
    ];

    res.json({
      success: true,
      kpis: {
        totalLeads,
        newLeads,
        inProgressLeads,
        convertedLeads,
        closedLeads,
        activePendingEnquiries,
        conversionRate,
        totalRevenue,
        totalExpenses,
        netBalance,
        totalEntries: accountEntries.length,
        activeTeamMembers,
        totalTeamMembers,
        adminCount,
      },
      charts: {
        monthlyTrend,
        leadStatusBreakdown,
      },
      recentActivity,
      recentLeads,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
