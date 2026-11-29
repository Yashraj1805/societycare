import fs from 'fs';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import { ZodError } from 'zod';
import { config } from './config';
import { acquireLock, flushDb, hasDb, isRemoteDb, loadDb, releaseLock, setDb, withRequestDb } from './db/store';
import { buildSeed, svgPhoto } from './seed';
import { HttpError } from './lib/util';
import authRoutes from './routes/auth';
import complaintRoutes from './routes/complaints';
import societyRoutes from './routes/societies';
import userRoutes from './routes/users';
import { activityRouter, analyticsRouter, notificationsRouter, settingsRouter } from './routes/misc';

if (!['json', 'redis'].includes(config.dbDriver)) {
  throw new Error(`Unsupported DB_DRIVER=${config.dbDriver}. Use "json" (local) or "redis" (Upstash / Vercel).`);
}

/** Load the dataset; seed demo data when storage is empty. */
export async function initDb() {
  if (!(await loadDb())) {
    console.log('[db] Storage empty - creating demo seed data...');
    await setDb(buildSeed());
  }
}

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // correct client IPs (rate limiting) behind Vercel / reverse proxies
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.clientOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));

if (!config.isVercel) {
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  app.use('/uploads', express.static(config.uploadsDir, { maxAge: '7d', fallthrough: false }));
}

// Generated placeholder images used by the seed data (no storage required).
app.get('/api/media/placeholder.svg', (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=604800, immutable');
  res.send(svgPhoto(String(q.c ?? 'Other'), String(q.t ?? 'Photo'), String(q.v ?? 'complaint')));
});

app.get('/api/health', (_req, res) => res.json({ ok: true, storage: config.dbDriver, media: config.mediaDriver, demoMode: config.demoMode, time: new Date().toISOString() }));

// Remote storage (serverless): each request gets a private copy of the latest dataset.
// Writes hold a distributed lock from load to save and are flushed before the response,
// so concurrent requests on any number of instances never lose each other's changes.
if (isRemoteDb) {
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    (async () => {
      let lock = isWrite ? await acquireLock() : null;
      let released = false;
      const release = async () => {
        if (lock && !released) {
          released = true;
          await releaseLock(lock);
        }
      };
      res.on('close', () => void release()); // safety net if the response ends unexpectedly

      await withRequestDb(async () => {
        try {
          // First request ever: seed demo data (under the lock so it happens exactly once).
          if (!hasDb()) {
            if (!lock) lock = await acquireLock();
            if (!(await loadDb())) await setDb(buildSeed());
          }
          const json = res.json.bind(res);
          res.json = ((body: unknown) => {
            // Persist only successful requests: a failed request never saves partial changes.
            const persist = res.statusCode < 400 ? flushDb() : Promise.resolve();
            persist
              .then(release)
              .then(() => json(body))
              .catch(async (err) => {
                console.error('[db] save failed', err);
                await release();
                res.status(500);
                json({ error: 'Could not save your change. Please try again.' });
              });
            return res;
          }) as Response['json'];
          next();
        } catch (err) {
          await release();
          next(err);
        }
      });
    })().catch(next);
  });
}

app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/societies', societyRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/activity', activityRouter);
app.use('/api/settings', settingsRouter);

// Serve the built client when running as a single Node server (not on Vercel, which serves it statically).
const clientDist = path.resolve(config.root, '..', 'client', 'dist');
if (!config.isVercel && fs.existsSync(clientDist)) {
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
