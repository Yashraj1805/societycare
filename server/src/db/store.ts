/**
 * Storage adapter.
 *
 * DB_DRIVER=json  (local demo mode) - dataset kept in memory, every mutation
 *                 written atomically to server/data/db.json.
 * DB_DRIVER=redis (serverless / Vercel) - dataset stored as one gzip-compressed
 *                 document in Upstash Redis (REST API). Each request re-reads the
 *                 latest copy (syncDb) and writes back before the response is
 *                 sent (flushDb), so every serverless instance sees the same data.
 *
 * Route handlers only use getDb()/save(), so the drivers are interchangeable.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { config } from '../config';
import type { DB } from '../types';

let db: DB | null = null;
let dirty = false;

interface Driver {
  read(): Promise<DB | null>;
  write(data: DB): Promise<void>;
}

const jsonDriver: Driver = {
  async read() {
    if (!fs.existsSync(config.dbFile)) return null;
    return JSON.parse(fs.readFileSync(config.dbFile, 'utf8')) as DB;
  },
  async write(data) {
    fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
    const tmp = `${config.dbFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
    fs.renameSync(tmp, config.dbFile);
  },
};

const REDIS_KEY = process.env.REDIS_DB_KEY || 'societycare:db';

async function redis(command: unknown[]) {
  const { url, token } = config.redis;
  if (!url || !token) throw new Error('Redis REST URL/token not configured (KV_REST_API_URL / KV_REST_API_TOKEN)');
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(command) });
  const body = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || body.error) throw new Error(`Redis error: ${body.error || res.status}`);
  return body.result;
}

const redisDriver: Driver = {
  async read() {
    const raw = (await redis(['GET', REDIS_KEY])) as string | null;
    if (!raw) return null;
    const json = raw.startsWith('gz:') ? zlib.gunzipSync(Buffer.from(raw.slice(3), 'base64')).toString('utf8') : raw;
    return JSON.parse(json) as DB;
  },
  async write(data) {
    const packed = 'gz:' + zlib.gzipSync(JSON.stringify(data)).toString('base64');
    await redis(['SET', REDIS_KEY, packed]);
  },
};

const driver: Driver = config.dbDriver === 'redis' ? redisDriver : jsonDriver;
export const isRemoteDb = config.dbDriver === 'redis';

/** Load the latest dataset into memory. Returns null if storage is empty. */
export async function loadDb(): Promise<DB | null> {
  const data = await driver.read();
  if (data) db = data;
  return data;
}

export async function setDb(next: DB) {
  db = next;
  await driver.write(next);
}

export function getDb(): DB {
  if (!db) throw new Error('Database not initialised');
  return db;
}

/** Mark the dataset as changed. Local JSON is written immediately; Redis is flushed before the response. */
export function save() {
  if (!db) return;
  if (isRemoteDb) {
    dirty = true;
    return;
  }
  // Synchronous local write keeps the original "saved before responding" guarantee.
  fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
  const tmp = `${config.dbFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, config.dbFile);
}

export async function flushDb() {
  if (!isRemoteDb || !dirty || !db) return;
  dirty = false;
  await driver.write(db);
}
