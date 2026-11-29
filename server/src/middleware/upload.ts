import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { config } from '../config';
import { uid, nowIso } from '../lib/util';
import type { Actor, MediaFile } from '../types';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const month = new Date().toISOString().slice(0, 7);
    const dir = path.join(config.uploadsDir, month);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  // Random, unguessable file names - original names are never used on disk.
  filename: (_req, file, cb) => cb(null, `${uid()}${EXT[file.mimetype] || '.bin'}`),
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED.has(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG, WEBP or GIF images are allowed'));
  },
});

export function toMedia(files: Express.Multer.File[] | undefined, kind: MediaFile['kind'], by: Actor): MediaFile[] {
  return (files || []).map((f) => {
    const rel = path.relative(config.uploadsDir, f.path).split(path.sep).join('/');
    return { id: uid(), url: `/uploads/${rel}`, name: f.originalname.slice(0, 120), kind, uploadedBy: by, at: nowIso() };
  });
}
