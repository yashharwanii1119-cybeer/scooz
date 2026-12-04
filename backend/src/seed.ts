import bcrypt from 'bcryptjs';
import prisma from './db/prisma';
import { Role } from '@prisma/client';

async function seed() {
  console.log('[Seed] Initializing FootFlow production database...');

  const existingCount = await prisma.user.count();
  if (existingCount > 0 && process.env.ALLOW_DESTRUCTIVE_SEED !== 'true') {
    console.log(
      '[Seed] Database already contains user records. Skipping reset (set ALLOW_DESTRUCTIVE_SEED=true to wipe and re-initialize).'
    );
    return;
  }

  await prisma.activityLog.deleteMany();
  await prisma.accountEntry.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.user.deleteMany();

  const adminHash = await bcrypt.hash('Admin@123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'Administrator',
      email: 'admin@footflow.in',
      passwordHash: adminHash,
      role: Role.ADMIN,
      active: true,
    },
  });

  console.log('[Seed] Production-clean database ready.');
  console.log(`  Initial Admin: ${admin.email} / Admin@123`);
}

seed()
  .catch((err) => {
    console.error('[Seed Error]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
