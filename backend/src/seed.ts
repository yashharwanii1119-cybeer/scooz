import prisma from './db/prisma';
import { ensureFixedAdmins } from './utils/admin-seed';

async function seed() {
  console.log('[Seed] Initializing Scooz database...');

  if (process.env.ALLOW_DESTRUCTIVE_SEED === 'true') {
    await prisma.stockUsage.deleteMany();
    await prisma.stockInward.deleteMany();
    await prisma.rawMaterial.deleteMany();
    await prisma.labourPayment.deleteMany();
    await prisma.worker.deleteMany();
    await prisma.activityLog.deleteMany();
    await prisma.accountEntry.deleteMany();
    await prisma.lead.deleteMany();
    await prisma.user.deleteMany();
  }

  await ensureFixedAdmins();

  console.log('[Seed] Scooz Admin accounts ready:');
  console.log('  Honey: honey@scooz.in / Honey@123');
  console.log('  Akash: akash@scooz.in / Akash@123');
}

seed()
  .catch((err) => {
    console.error('[Seed Error]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
