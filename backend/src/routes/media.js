import { randomBytes } from 'node:crypto';
import { Router, raw } from 'express';
import { one, transaction } from '../config/db.js';
import { requireAdmin } from '../auth/admin.js';

const router = Router();
const MAX_MB = 60;
const CHUNK = 1024 * 1024;
const TYPES = /^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|quicktime|webm))$/;
const ID = /^[0-9a-f]{24}$/;

export const newMediaId = () => randomBytes(12).toString('hex');

export async function saveMedia(conn, { id = newMediaId(), contentType, data, createdAt = Date.now() }) {
  await conn.query('INSERT INTO media (id, content_type, size, chunk_size, created_at) VALUES (?, ?, ?, ?, ?)', [
    id,
    contentType,
    data.length,
    CHUNK,
    createdAt,
  ]);
  for (let n = 0; n * CHUNK < data.length; n += 1) {
    await conn.query('INSERT INTO media_chunks (media_id, n, data) VALUES (?, ?, ?)', [
      id,
      n,
      data.subarray(n * CHUNK, (n + 1) * CHUNK),
    ]);
  }
  return id;
}

router.post(
  '/admin/media',
  requireAdmin,
  raw({ type: () => true, limit: `${MAX_MB + 1}mb` }),
  async (req, res) => {
    const type = String(req.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!TYPES.test(type)) return res.status(415).json({ error: 'Please upload a photo (JPG, PNG, WebP) or a video (MP4, MOV, WebM).' });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'The file is empty.' });
    const id = await transaction((conn) => saveMedia(conn, { contentType: type, data: req.body }));
    res.status(201).json({ ref: `/api/media/${id}` });
  }
);

const waitForDrain = (res) =>
  new Promise((resolve) => {
    const done = () => {
      res.off('drain', done);
      res.off('close', done);
      resolve();
    };
    res.on('drain', done);
    res.on('close', done);
  });

router.get('/media/:id', async (req, res) => {
  if (!ID.test(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const file = await one('SELECT * FROM media WHERE id = ?', [req.params.id]);
  if (!file) return res.status(404).json({ error: 'Not found' });

  const size = file.size;
  res.set({
    'Content-Type': file.content_type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
  });

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.get('range') ?? '');
  let start = 0;
  let end = size - 1;
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      res.status(416).set('Content-Range', `bytes */${size}`).end();
      return;
    }
    res.status(206).set('Content-Range', `bytes ${start}-${end}/${size}`);
  }
  res.set('Content-Length', String(end - start + 1));
  if (req.method === 'HEAD' || size === 0) return res.end();

  const chunk = file.chunk_size;
  const first = Math.floor(start / chunk);
  const last = Math.floor(end / chunk);
  try {
    for (let n = first; n <= last; n += 1) {
      if (res.destroyed) return;
      const row = await one('SELECT data FROM media_chunks WHERE media_id = ? AND n = ?', [file.id, n]);
      if (!row) throw new Error(`media ${file.id} is missing part ${n}`);
      const from = n === first ? start - n * chunk : 0;
      const to = n === last ? end - n * chunk + 1 : row.data.length;
      if (!res.write(row.data.subarray(from, to))) await waitForDrain(res);
    }
    res.end();
  } catch (err) {
    console.error(`Could not send media ${file.id}: ${err.message}`);
    res.destroy();
  }
});

export default router;
