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

const rawCors = [
  process.env.CORS_ORIGIN || '',
  process.env.FRONTEND_URL || '',
  process.env.ALLOWED_ORIGINS || '',
]
  .join(',')
  .trim();

const explicitOrigins = rawCors
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const hasExplicitCors = Boolean(process.env.CORS_ORIGIN && process.env.CORS_ORIGIN.trim() !== '*');
const allowAllCors = !hasExplicitCors || explicitOrigins.includes('*');

export const config = {
  env: process.env.NODE_ENV || 'development',
  isDev: !isProd,
  isTest: process.env.NODE_ENV === 'test',
  isProd,
  port: parseInt(process.env.PORT || '5001', 10),
  jwtSecret: jwtSecret || 'dev-only-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  allowAllCors,
  corsOrigins: explicitOrigins,
};
