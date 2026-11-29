import fs from 'fs';
import http from 'http';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import { ZodError } from 'zod';
import { config } from './config';
import { loadDb, setDb } from './db/store';
import { buildSeed } from './seed';
import { initRealtime } from './lib/realtime';
import { HttpError } from './lib/util';
import authRoutes from './routes/auth';
import complaintRoutes from './routes/complaints';
import societyRoutes from './routes/societies';
import userRoutes from './routes/users';
import { activityRouter, analyticsRouter, notificationsRouter, settingsRouter } from './routes/misc';

if (config.dbDriver !== 'json') {
  throw new Error(`DB_DRIVER=${config.dbDriver} is not bundled in this demo build. Use DB_DRIVER=json (see README > Production).`);
}

if (!loadDb()) {
  console.log('[db] No database found - creating demo seed data...');
  setDb(buildSeed());
}
fs.mkdirSync(config.uploadsDir, { recursive: true });

const app = express();
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.clientOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.use('/uploads', express.static(config.uploadsDir, { maxAge: '7d', fallthrough: false }));

app.get('/api/health', (_req, res) => res.json({ ok: true, storage: config.dbDriver, demoMode: config.demoMode, time: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/societies', societyRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/activity', activityRouter);
app.use('/api/settings', settingsRouter);

// Serve the built client in production (npm run build at repo root).
const clientDist = path.resolve(config.root, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api|uploads|socket\.io).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Endpoint not found')));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return res.status(400).json({ error: first?.message || 'Invalid input', fields: err.flatten().fieldErrors });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 5 MB or smaller' : err.code === 'LIMIT_FILE_COUNT' ? 'Too many files' : err.message;
    return res.status(400).json({ error: msg });
  }
  if (err instanceof Error && /images are allowed/.test(err.message)) return res.status(400).json({ error: err.message });
  if ((err as { status?: number })?.status === 404) return res.status(404).json({ error: 'File not found' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

const server = http.createServer(app);
initRealtime(server);
server.listen(config.port, () => {
  console.log(`SocietyCare API listening on http://localhost:${config.port} (storage: ${config.dbDriver}, demo mode: ${config.demoMode})`);
});
