/**
 * Storage adapter.
 *
 * DB_DRIVER=json  (local demo mode) - dataset kept in memory, every mutation
 *                 written atomically to server/data/db.json. Single process.
 * DB_DRIVER=redis (serverless / Vercel) - dataset stored as one gzip-compressed
 *                 document in Upstash Redis (REST API).
 *
 * Redis mode is built for many concurrent serverless instances:
 *  - every request works on its OWN copy of the dataset (AsyncLocalStorage), so a
 *    concurrent read can never overwrite another request's unsaved changes;
 *  - write requests (non-GET) hold a short distributed lock in Redis from load to
 *    save, so simultaneous writes are applied one after another, never lost.
 *
 * Route handlers only use getDb()/save(), so the drivers are interchangeable.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { AsyncLocalStorage } from 'async_hooks';
import { config } from '../config';
import type { DB } from '../types';

export const isRemoteDb = config.dbDriver === 'redis';

// ---------------- local JSON driver ----------------
let localDb: DB | null = null;

function writeLocal(data: DB) {
  fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
  const tmp = `${config.dbFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, config.dbFile);
}

function readLocal(): DB | null {
  if (!fs.existsSync(config.dbFile)) return null;
  return JSON.parse(fs.readFileSync(config.dbFile, 'utf8')) as DB;
}

// ---------------- Redis (Upstash REST) driver ----------------
const KEY = process.env.REDIS_DB_KEY || 'societycare:db';
const LOCK_KEY = `${KEY}:lock`;
const LOCK_TTL_MS = 20_000;
const LOCK_WAIT_MS = 25_000;

async function redis(command: unknown[]) {
  const { url, token } = config.redis;
  if (!url || !token) throw new Error('Redis REST URL/token not configured (KV_REST_API_URL / KV_REST_API_TOKEN)');
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(command) });
  const body = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || body.error) throw new Error(`Redis error: ${body.error || res.status}`);
  return body.result;
}

async function readRemote(): Promise<DB | null> {
  const raw = (await redis(['GET', KEY])) as string | null;
  if (!raw) return null;
  const json = raw.startsWith('gz:') ? zlib.gunzipSync(Buffer.from(raw.slice(3), 'base64')).toString('utf8') : raw;
  return JSON.parse(json) as DB;
}

async function writeRemote(data: DB) {
  await redis(['SET', KEY, 'gz:' + zlib.gzipSync(JSON.stringify(data)).toString('base64')]);
}

/** Acquire the write lock; returns a token needed to release it. */
export async function acquireLock(): Promise<string> {
  const token = crypto.randomUUID();
  const deadline = Date.now() + LOCK_WAIT_MS;
  let delay = 40;
  while (Date.now() < deadline) {
    if ((await redis(['SET', LOCK_KEY, token, 'NX', 'PX', LOCK_TTL_MS])) === 'OK') return token;
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.5, 300);
  }
  throw new Error('The system is busy. Please try again in a moment.');
}

/** Release only if we still own the lock (atomic compare-and-delete). */
export async function releaseLock(token: string) {
  await redis(['EVAL', "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", 1, LOCK_KEY, token]).catch(
    (e) => console.error('[db] lock release failed', e),
  );
}

// ---------------- per-request context ----------------
interface Ctx {
  db: DB | null;
  dirty: boolean;
}
const als = new AsyncLocalStorage<Ctx>();

/** Run `fn` with a private copy of the latest dataset (Redis mode). */
export async function withRequestDb<T>(fn: () => T): Promise<T> {
  const ctx: Ctx = { db: await readRemote(), dirty: false };
  return als.run(ctx, fn);
}

// ---------------- public API ----------------
export async function loadDb(): Promise<DB | null> {
  if (isRemoteDb) {
    const ctx = als.getStore();
    const data = await readRemote();
    if (ctx && data) ctx.db = data;
    return data;
  }
  const data = readLocal();
  if (data) localDb = data;
  return data;
}

export async function setDb(next: DB) {
  if (isRemoteDb) {
    const ctx = als.getStore();
    if (ctx) {
      ctx.db = next;
      ctx.dirty = false;
    }
    await writeRemote(next);
    return;
  }
  localDb = next;
  writeLocal(next);
}

export function hasDb(): boolean {
  return !!(isRemoteDb ? als.getStore()?.db : localDb);
}

export function getDb(): DB {
  const db = isRemoteDb ? als.getStore()?.db : localDb;
  if (!db) throw new Error('Database not initialised');
  return db;
}

/** Mark the dataset as changed. Local JSON is written immediately; Redis is flushed before the response. */
export function save() {
  if (isRemoteDb) {
    const ctx = als.getStore();
    if (ctx) ctx.dirty = true;
    return;
  }
  if (localDb) writeLocal(localDb);
}

export async function flushDb() {
  const ctx = als.getStore();
  if (!isRemoteDb || !ctx?.dirty || !ctx.db) return;
  ctx.dirty = false;
  await writeRemote(ctx.db);
}
