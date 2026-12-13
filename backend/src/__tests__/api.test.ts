import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import prisma from '../db/prisma';
import { ensureFixedAdmins } from '../utils/admin-seed';

let honeyToken = '';
let akashToken = '';

describe('Scooz End-to-End Integration Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();
    await ensureFixedAdmins();

    const honeyRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'honey@scooz.in', password: 'Honey@123' });
    expect(honeyRes.status).toBe(200);
    expect(honeyRes.body.user.name).toBe('Honey');
    expect(honeyRes.body.user.role).toBe('ADMIN');
    honeyToken = honeyRes.body.token;

    const akashRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'akash@scooz.in', password: 'Akash@123' });
    expect(akashRes.status).toBe(200);
    expect(akashRes.body.user.name).toBe('Akash');
    expect(akashRes.body.user.role).toBe('ADMIN');
    akashToken = akashRes.body.token;
  });

  afterAll(async () => {
    await prisma.stockUsage.deleteMany({
      where: { usedFor: { contains: 'Vitest Batch' } },
    });
    await prisma.stockInward.deleteMany({
      where: { supplierName: { contains: 'Vitest Supplier' } },
    });
    await prisma.rawMaterial.deleteMany({
      where: { materialName: { contains: 'Vitest Rexine' } },
    });
    await prisma.labourPayment.deleteMany({
      where: { workerName: { contains: 'Vitest Worker' } },
    });
    await prisma.worker.deleteMany({
      where: { name: { contains: 'Vitest Worker' } },
    });
    await prisma.activityLog.deleteMany({
      where: {
        OR: [
          { details: { contains: 'Vitest' } },
          { details: { contains: 'TEST-INV-001' } },
        ],
      },
    });
    await prisma.$disconnect();
  });

  it('1. Fixed Admins Honey & Akash are active, and user-invite POST /api/team is removed', async () => {
    const adminsRes = await request(app)
      .get('/api/team')
      .set('Authorization', `Bearer ${honeyToken}`);
    expect(adminsRes.status).toBe(200);
    const emails = adminsRes.body.team.map((u: any) => u.email);
    expect(emails).toContain('honey@scooz.in');
    expect(emails).toContain('akash@scooz.in');

    const inviteRes = await request(app)
      .post('/api/team')
      .set('Authorization', `Bearer ${honeyToken}`)
      .send({ name: 'Blocked', email: 'blocked@scooz.in', password: 'Password@123' });
    expect(inviteRes.status).toBe(404);
  });

  it('2. Labour Workers & Payment Ledger CRUD calculates totals and tracks recordedBy', async () => {
    const workerRes = await request(app)
      .post('/api/labour/workers')
      .set('Authorization', `Bearer ${honeyToken}`)
      .send({
        name: 'Vitest Worker Raju',
        roleOrWorkType: 'Stitching',
        phone: '+91 98000 11111',
        rateType: 'Daily',
        baseRate: 700,
      });
    expect(workerRes.status).toBe(201);
    const workerId = workerRes.body.worker.id;

    const advRes = await request(app)
      .post('/api/labour/payments')
      .set('Authorization', `Bearer ${honeyToken}`)
      .send({
        workerId,
        workerName: 'Vitest Worker Raju',
        roleOrWorkType: 'Stitching',
        paymentType: 'ADVANCE',
        amount: 2000,
        paymentMode: 'CASH',
        recordedBy: 'Honey',
      });
    expect(advRes.status).toBe(201);
    expect(advRes.body.payment.recordedBy).toBe('Honey');

    const wageRes = await request(app)
      .post('/api/labour/payments')
      .set('Authorization', `Bearer ${akashToken}`)
      .send({
        workerId,
        workerName: 'Vitest Worker Raju',
        roleOrWorkType: 'Stitching',
        paymentType: 'DAILY_WAGE',
        amount: 3500,
        paymentMode: 'UPI',
        recordedBy: 'Akash',
      });
    expect(wageRes.status).toBe(201);
    expect(wageRes.body.payment.recordedBy).toBe('Akash');

    const listRes = await request(app)
      .get('/api/labour/payments')
      .set('Authorization', `Bearer ${honeyToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.summary.totalAdvances).toBeGreaterThanOrEqual(2000);
    expect(listRes.body.summary.totalPaidThisMonth).toBeGreaterThanOrEqual(5500);
    expect(
      listRes.body.workerBreakdown.some((w: any) => w.workerName === 'Vitest Worker Raju')
    ).toBe(true);
  });

  it('3. Raw Materials Inward & Usage tracks stock atomically and prevents negative stock', async () => {
    const inwardRes = await request(app)
      .post('/api/materials/inward')
      .set('Authorization', `Bearer ${honeyToken}`)
      .send({
        materialName: 'Vitest Rexine Roll',
        category: 'Upper / Rexine',
        unit: 'meters',
        lowStockThreshold: 15,
        supplierName: 'Vitest Supplier Co',
        billNumber: 'BILL-101',
        quantityPurchased: 50,
        unitCost: 220,
        paymentStatus: 'PAID',
        recordedBy: 'Honey',
      });
    expect(inwardRes.status).toBe(201);
    expect(inwardRes.body.inward.totalCost).toBe(11000);
    expect(inwardRes.body.material.currentStock).toBe(50);
    const materialId = inwardRes.body.material.id;

    // Attempting to use more than available stock must fail with 400
    const overUseRes = await request(app)
      .post('/api/materials/usage')
      .set('Authorization', `Bearer ${akashToken}`)
      .send({
        materialId,
        quantityUsed: 60,
        usedFor: 'Vitest Batch Overflow',
        recordedBy: 'Akash',
      });
    expect(overUseRes.status).toBe(400);

    // Valid usage deducts stock cleanly
    const useRes = await request(app)
      .post('/api/materials/usage')
      .set('Authorization', `Bearer ${akashToken}`)
      .send({
        materialId,
        quantityUsed: 20,
        usedFor: 'Vitest Batch #1',
        usedByWorker: 'Vitest Worker Raju',
        recordedBy: 'Akash',
      });
    expect(useRes.status).toBe(201);
    expect(useRes.body.usage.remainingAfter).toBe(30);
    expect(useRes.body.material.currentStock).toBe(30);
  });

  it('4. Dashboard KPIs include Labour Payouts and Raw Material Stock metrics', async () => {
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${honeyToken}`);
    expect(res.status).toBe(200);
    expect(res.body.kpis.totalLabourPaid).toBeGreaterThanOrEqual(5500);
    expect(res.body.kpis.totalStockValue).toBeGreaterThanOrEqual(6600);
    expect(res.body.kpis.totalMaterialsCount).toBeGreaterThanOrEqual(1);
  });

  it('5. CSV Exports include Labour Payments and Raw Material Stock/Usage with UTF-8 BOM', async () => {
    const previewRes = await request(app)
      .get('/api/export/preview')
      .set('Authorization', `Bearer ${honeyToken}`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.labourPayments.rowCount).toBeGreaterThanOrEqual(2);
    expect(previewRes.body.materialsStock.rowCount).toBeGreaterThanOrEqual(1);
    expect(previewRes.body.materialsPurchases.rowCount).toBeGreaterThanOrEqual(1);
    expect(previewRes.body.materialsUsage.rowCount).toBeGreaterThanOrEqual(1);

    const labourCsv = await request(app)
      .get('/api/export/labour-payments')
      .set('Authorization', `Bearer ${honeyToken}`);
    expect(labourCsv.status).toBe(200);
    expect(labourCsv.text.charCodeAt(0)).toBe(0xfeff);
    expect(labourCsv.text).toContain('Vitest Worker Raju');

    const usageCsv = await request(app)
      .get('/api/export/materials-usage')
      .set('Authorization', `Bearer ${akashToken}`);
    expect(usageCsv.status).toBe(200);
    expect(usageCsv.text.charCodeAt(0)).toBe(0xfeff);
    expect(usageCsv.text).toContain('Vitest Rexine Roll');
  });
});
