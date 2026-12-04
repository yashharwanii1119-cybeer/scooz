import app from './app';
import { config } from './config';
import prisma from './db/prisma';

const PORT = config.port;

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log('[Database] Connected to PostgreSQL database.');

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
