import path from 'path';
import dotenv from 'dotenv';

const ROOT = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(ROOT, '.env') });

const isProd = process.env.NODE_ENV === 'production';

let jwtSecret = process.env.JWT_SECRET || '';
if (!jwtSecret || jwtSecret === 'change-me-to-a-long-random-secret') {
  if (isProd) {
    throw new Error('JWT_SECRET must be set to a strong random value in production.');
  }
  jwtSecret = 'societycare-local-dev-secret-not-for-production';
  console.warn('[config] JWT_SECRET not set - using the local development secret.');
}

export const config = {
  root: ROOT,
  isProd,
  port: Number(process.env.PORT || 4000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  dbDriver: process.env.DB_DRIVER || 'json',
  dbFile: path.join(ROOT, 'data', process.env.DB_FILE || 'db.json'),
  uploadsDir: path.join(ROOT, 'uploads'),
  demoMode: !isProd && process.env.DEMO_MODE !== 'false',
};
