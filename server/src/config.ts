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
  isVercel: !!process.env.VERCEL,
  port: Number(process.env.PORT || 4000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  dbDriver: process.env.DB_DRIVER || 'json',
  dbFile: path.join(ROOT, 'data', process.env.DB_FILE || 'db.json'),
  redis: {
    url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
    token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
  },
  mediaDriver: process.env.MEDIA_DRIVER || 'local',
  uploadsDir: path.join(ROOT, 'uploads'),
  // Demo panel: on by default in development; in production only when DEMO_MODE=true is set
  // explicitly (used for the hosted client-demo environment).
  demoMode: isProd ? process.env.DEMO_MODE === 'true' : process.env.DEMO_MODE !== 'false',
};
