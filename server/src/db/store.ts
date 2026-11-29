/**
 * Storage adapter.
 *
 * The demo ships with a JSON-file adapter ("local demo mode"): the whole
 * dataset is kept in memory and every mutation is flushed atomically to
 * server/data/db.json, so data survives page refreshes and server restarts.
 *
 * All route handlers go through getDb()/save(), so swapping this module for a
 * MongoDB/Mongoose adapter only touches the data layer (see README > Production).
 */
import fs from 'fs';
import path from 'path';
import { config } from '../config';
import type { DB } from '../types';

let db: DB | null = null;

export function loadDb(): DB | null {
  if (!fs.existsSync(config.dbFile)) return null;
  const raw = fs.readFileSync(config.dbFile, 'utf8');
  db = JSON.parse(raw) as DB;
  return db;
}

export function setDb(next: DB) {
  db = next;
  save();
}

export function getDb(): DB {
  if (!db) throw new Error('Database not initialised');
  return db;
}

export function save() {
  if (!db) return;
  fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
  const tmp = `${config.dbFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, config.dbFile);
}
