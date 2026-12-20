// POST /api/messages: a message from the website's contact form. It is saved (Admin → Messages)
// and the owner gets an email; replying to the email writes to the customer.
// /api/admin/messages: the admin reads, marks and deletes them.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { sendMail } from '../mail/mailer.js';
import { REASONS, newMessageEmail } from '../mail/templates/newMessage.js';
import mongoose from 'mongoose';
import { requireAdmin } from '../auth/admin.js';
import { Message } from '../models/Message.js';

const text = (max) => z.string().trim().max(max);

const messageSchema = z.object({
  name: text(120).min(1),
  email: z.email().max(254),
  phone: text(40).optional().default(''),
  reason: z.enum(Object.keys(REASONS)),
  piece: text(200).optional().default(''),
  message: text(5000).min(1),
  website: z.string().optional(), // the form's hidden spam trap
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages from this address. Please try again later.' },
});

const router = Router();

router.post('/', limiter, async (req, res) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid message.', fields: z.flattenError(parsed.error).fieldErrors });
  }
  const { website, ...msg } = parsed.data;
  // A bot filled the hidden field: pretend it worked, send nothing.
  if (website) return res.status(202).json({ ok: true });
  // Saved first, so the admin panel has it even if the email can't be sent.
  const saved = await Message.create({ ...msg, page: String(req.body?.page ?? '').slice(0, 500), sentAt: new Date().toISOString() });

  if (!env.ownerEmail && env.smtp.host) {
    console.error('OWNER_EMAIL is not set: the message email has nowhere to go.');
  } else {
    try {
      const { subject, html, text: plain } = newMessageEmail({ ...msg, sentAt: Date.now() });
      await sendMail({
        to: env.ownerEmail || 'owner@example.com',
        subject,
        html,
        text: plain,
        replyTo: `${msg.name.replace(/["<>]/g, '')} <${msg.email}>`,
      });
      console.log(`New message email sent (from ${msg.email})`);
    } catch (err) {
      console.error(`Message ${saved.id}: the owner could not be emailed: ${err.message}`);
    }
  }
  res.status(202).json({ ok: true });
});

/* ---------- Admin: Admin → Messages ---------- */

export const adminMessages = Router();
adminMessages.use(requireAdmin);

const list = async () => (await Message.find().sort({ sentAt: -1 })).map((m) => m.toPublic());
const byId = (id) => (mongoose.isValidObjectId(id) ? Message.findById(id) : null);

adminMessages.get('/', async (req, res) => res.json({ messages: await list() }));

adminMessages.post('/read-all', async (req, res) => {
  await Message.updateMany({ read: false }, { $set: { read: true } });
  res.json({ messages: await list() });
});

adminMessages.patch('/:id', async (req, res) => {
  const parsed = z.object({ read: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid change.' });
  const message = await byId(req.params.id);
  if (!message) return res.status(404).json({ error: 'This message no longer exists.' });
  message.read = parsed.data.read;
  await message.save();
  res.json({ message: message.toPublic() });
});

adminMessages.delete('/:id', async (req, res) => {
  const message = await byId(req.params.id);
  if (!message) return res.status(404).json({ error: 'This message no longer exists.' });
  await message.deleteOne();
  res.status(204).end();
});

export default router;
