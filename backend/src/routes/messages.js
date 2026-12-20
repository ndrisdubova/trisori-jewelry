// POST /api/messages: a message from the website's contact form; the owner gets an email.
// The website also keeps it for the admin panel. Replying to the email writes to the customer.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { sendMail } from '../mail/mailer.js';
import { REASONS, newMessageEmail } from '../mail/templates/newMessage.js';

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
  if (!env.ownerEmail && env.smtp.host) {
    console.error('OWNER_EMAIL is not set: the message email has nowhere to go.');
    return res.status(503).json({ error: 'Messages are not set up yet.' });
  }

  const { subject, html, text: plain } = newMessageEmail({ ...msg, sentAt: Date.now() });
  await sendMail({
    to: env.ownerEmail || 'owner@example.com',
    subject,
    html,
    text: plain,
    replyTo: `${msg.name.replace(/["<>]/g, '')} <${msg.email}>`,
  });
  console.log(`New message email sent (from ${msg.email})`);
  res.status(202).json({ ok: true });
});

export default router;
