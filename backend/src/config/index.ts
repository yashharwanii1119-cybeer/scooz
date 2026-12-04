import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isProd = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET;

if (isProd && (!jwtSecret || jwtSecret.includes('replace-with'))) {
  throw new Error(
    '[Config Error] JWT_SECRET must be set to a strong secret in production environment variables.'
  );
}

const rawCors = (process.env.CORS_ORIGIN || process.env.ALLOWED_ORIGINS || '').trim();
const corsOrigins =
  !rawCors || rawCors === '*'
    ? ['*']
    : rawCors
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);

export const config = {
  env: process.env.NODE_ENV || 'development',
  isDev: !isProd,
  isTest: process.env.NODE_ENV === 'test',
  isProd,
  port: parseInt(process.env.PORT || '5001', 10),
  jwtSecret: jwtSecret || 'dev-only-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins,
};
