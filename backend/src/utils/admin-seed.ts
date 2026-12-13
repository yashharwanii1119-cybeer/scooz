import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import prisma from '../db/prisma';

export const FIXED_ADMINS = [
  {
    name: 'Honey',
    email: 'honey@scooz.in',
    defaultPassword: 'Honey@123',
  },
  {
    name: 'Akash',
    email: 'akash@scooz.in',
    defaultPassword: 'Akash@123',
  },
] as const;

export async function ensureFixedAdmins(): Promise<void> {
  for (const adminCfg of FIXED_ADMINS) {
    const existing = await prisma.user.findUnique({
      where: { email: adminCfg.email },
    });

    if (!existing) {
      const passwordHash = await bcrypt.hash(adminCfg.defaultPassword, 10);
      await prisma.user.create({
        data: {
          name: adminCfg.name,
          email: adminCfg.email,
          passwordHash,
          role: Role.ADMIN,
          active: true,
        },
      });
      console.log(`[Auth] Initialized Scooz Admin account: ${adminCfg.email}`);
    } else if (!existing.active || existing.role !== Role.ADMIN || existing.name !== adminCfg.name) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          name: adminCfg.name,
          role: Role.ADMIN,
          active: true,
        },
      });
    }
  }

  // Deactivate legacy default admin@footflow.in if it exists so only Honey & Akash remain active
  await prisma.user.updateMany({
    where: { email: 'admin@footflow.in' },
    data: { active: false },
  });
}
