import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { put } from '@vercel/blob';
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

const useBlob = config.mediaDriver === 'blob';

// MEDIA_DRIVER=blob keeps files in memory and uploads them to Vercel Blob;
// otherwise files go to server/uploads under random, unguessable names.
const storage = useBlob
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (_req, _file, cb) => {
        const dir = path.join(config.uploadsDir, new Date().toISOString().slice(0, 7));
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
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

export async function toMedia(files: Express.Multer.File[] | undefined, kind: MediaFile['kind'], by: Actor): Promise<MediaFile[]> {
  const list = files || [];
  return Promise.all(
    list.map(async (f) => {
      let url: string;
      if (useBlob) {
        const key = `uploads/${new Date().toISOString().slice(0, 7)}/${uid()}${EXT[f.mimetype] || '.bin'}`;
        const blob = await put(key, f.buffer, { access: 'public', contentType: f.mimetype });
        url = blob.url;
      } else {
        url = `/uploads/${path.relative(config.uploadsDir, f.path).split(path.sep).join('/')}`;
      }
      return { id: uid(), url, name: f.originalname.slice(0, 120), kind, uploadedBy: by, at: nowIso() };
    }),
  );
}
