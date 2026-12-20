// Uploaded product photos and videos, kept in MongoDB itself (GridFS, bucket "media").
//   POST   /admin/media        the file as the request body (Content-Type image/… or video/…) → { ref }
//   GET    /media/:id          the file (with Range support, so videos can be skipped through)
// A product refers to a file as "/api/media/<id>".
import { Router, raw } from 'express';
import mongoose from 'mongoose';
import { requireAdmin } from '../auth/admin.js';

const router = Router();
const MAX_MB = 60;
const TYPES = /^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|quicktime|webm))$/;

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'media' });

router.post(
  '/admin/media',
  requireAdmin,
  raw({ type: () => true, limit: `${MAX_MB + 1}mb` }),
  async (req, res) => {
    const type = String(req.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!TYPES.test(type)) return res.status(415).json({ error: 'Please upload a photo (JPG, PNG, WebP) or a video (MP4, MOV, WebM).' });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'The file is empty.' });
    const upload = bucket().openUploadStream(`upload-${Date.now()}`, { metadata: { contentType: type } });
    await new Promise((resolve, reject) => {
      upload.once('finish', resolve);
      upload.once('error', reject);
      upload.end(req.body);
    });
    res.status(201).json({ ref: `/api/media/${upload.id}` });
  }
);

router.get('/media/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const _id = new mongoose.Types.ObjectId(req.params.id);
  const file = await mongoose.connection.db.collection('media.files').findOne({ _id });
  if (!file) return res.status(404).json({ error: 'Not found' });

  const size = file.length;
  res.set({
    'Content-Type': file.metadata?.contentType ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable', // a file never changes: a new upload gets a new id
  });

  // Videos ask for parts of the file ("Range: bytes=0-").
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
  bucket()
    .openDownloadStream(_id, { start, end: end + 1 })
    .on('error', () => res.destroy())
    .pipe(res);
});

export default router;
