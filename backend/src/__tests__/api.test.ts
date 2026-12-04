import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import prisma from '../db/prisma';

let adminToken = '';
let tempStaffId = '';
let tempStaffToken = '';

describe('FootFlow Core 5 Modules Integration Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();

    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@footflow.in', password: 'Admin@123' });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    // Create a temporary staff user for RBAC testing and clean up in afterAll
    const staffCreate = await request(app)
      .post('/api/team')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Temp Test Staff',
        email: 'temp.test.staff@footflow.in',
        password: 'Password@123',
        role: 'STAFF',
      });
    expect(staffCreate.status).toBe(201);
    tempStaffId = staffCreate.body.member.id;

    const staffRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'temp.test.staff@footflow.in', password: 'Password@123' });
    expect(staffRes.status).toBe(200);
    tempStaffToken = staffRes.body.token;
  });

  afterAll(async () => {
    if (tempStaffId) {
      await prisma.user.deleteMany({ where: { id: tempStaffId } });
    }
    await prisma.activityLog.deleteMany({
      where: {
        OR: [
          { details: { contains: 'Temp Test' } },
          { details: { contains: 'Vitest' } },
          { details: { contains: 'TEST-INV-001' } },
        ],
      },
    });
    await prisma.$disconnect();
  });

  it('1. Dashboard KPIs & charts return clean structure', async () => {
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.kpis.totalLeads).toBe('number');
    expect(typeof res.body.kpis.totalRevenue).toBe('number');
    expect(typeof res.body.kpis.totalExpenses).toBe('number');
    expect(res.body.kpis.activeTeamMembers).toBeGreaterThanOrEqual(1);
    expect(res.body.charts.monthlyTrend.length).toBe(6);
  });

  it('2. Leads CRUD lifecycle works end-to-end', async () => {
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${tempStaffToken}`)
      .send({
        customerName: 'Vitest Client',
        contactInfo: '+91 99999 00001',
        requirement: '100 pairs Canvas Sneakers',
        source: 'Website',
        status: 'NEW',
      });
    expect(createRes.status).toBe(201);
    const createdLeadId = createRes.body.lead.id;
    expect(createRes.body.lead.leadCode).toMatch(/^LD-\d{4}-\d{4}$/);

    const statusRes = await request(app)
      .patch(`/api/leads/${createdLeadId}/status`)
      .set('Authorization', `Bearer ${tempStaffToken}`)
      .send({ status: 'IN_PROGRESS' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.lead.status).toBe('IN_PROGRESS');

    const delRes = await request(app)
      .delete(`/api/leads/${createdLeadId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });

  it('3. Accounts Revenue & Expense CRUD updates running totals and INR CSV export', async () => {
    const revRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'REVENUE',
        amount: 125000,
        category: 'Wholesale Sales',
        description: 'Vitest Client Order',
        reference: 'TEST-INV-001',
        paymentMode: 'UPI',
      });
    expect(revRes.status).toBe(201);
    const revId = revRes.body.entry.id;

    const expRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'EXPENSE',
        amount: 25000,
        category: 'Logistics',
        description: 'Vitest Dispatch',
        paymentMode: 'BANK_TRANSFER',
      });
    expect(expRes.status).toBe(201);
    const expId = expRes.body.entry.id;

    const listRes = await request(app)
      .get('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.summary.netBalance).toBe(
      listRes.body.summary.totalRevenue - listRes.body.summary.totalExpenses
    );

    const csvRes = await request(app)
      .get('/api/export/accounts?type=REVENUE')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text.charCodeAt(0)).toBe(0xfeff);
    expect(csvRes.text).toContain('Entry Code,Type,Category');
    expect(csvRes.text).toContain('₹1,25,000.00');
    expect(csvRes.text).not.toContain(',EXPENSE,');

    await request(app)
      .delete(`/api/accounts/${revId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    await request(app)
      .delete(`/api/accounts/${expId}`)
      .set('Authorization', `Bearer ${adminToken}`);
  });

  it('4. Team RBAC enforces Admin-only creation and modification', async () => {
    const forbiddenRes = await request(app)
      .post('/api/team')
      .set('Authorization', `Bearer ${tempStaffToken}`)
      .send({
        name: 'Unauthorized Add',
        email: 'unauth@footflow.in',
        password: 'Password@123',
        role: 'STAFF',
      });
    expect(forbiddenRes.status).toBe(403);

    const toggleRes = await request(app)
      .patch(`/api/team/${tempStaffId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ active: false });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.member.active).toBe(false);
  });

  it('5. Data Export preview & Team CSV include UTF-8 BOM', async () => {
    const previewRes = await request(app)
      .get('/api/export/preview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.team.rowCount).toBeGreaterThanOrEqual(1);

    const teamCsv = await request(app)
      .get('/api/export/team')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(teamCsv.status).toBe(200);
    expect(teamCsv.text.charCodeAt(0)).toBe(0xfeff);
    expect(teamCsv.text).toContain('admin@footflow.in');
  });
});
