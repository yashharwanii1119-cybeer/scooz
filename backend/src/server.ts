import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import app from './app';
import { config } from './config';
import prisma from './db/prisma';

const PORT = config.port;

async function ensureInitialAdmin() {
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    await prisma.user.create({
      data: {
        name: 'Administrator',
        email: 'admin@footflow.in',
        passwordHash,
        role: Role.ADMIN,
        active: true,
      },
    });
    console.log('[Seed] Initialized default Admin account (admin@footflow.in).');
  }
}

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log('[Database] Connected to PostgreSQL database.');

    await ensureInitialAdmin();

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log('=========================================');
      console.log('  FootFlow Backend API Running');
      console.log(`  Port: ${PORT}`);
      console.log(`  Environment: ${config.env}`);
      console.log(`  Health Check: http://localhost:${PORT}/health`);
      console.log('=========================================');
    });

    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await prisma.$disconnect();
        console.log('Server and database connections closed cleanly.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[Bootstrap Error]', err);
    process.exit(1);
  }
}

bootstrap();
