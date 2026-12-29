import { env } from '../config/env.js';
import { sendMail } from './mailer.js';
import { orderStatusEmail } from './templates/orderStatus.js';

export async function emailCustomerStatus(order) {
  if (!order.email) return 'no_email';
  try {
    const link = `${env.siteUrl}/orders/${encodeURIComponent(order.id)}${order.guest && order.accessKey ? `?key=${order.accessKey}` : ''}`;
    const { subject, html, text } = orderStatusEmail(order, { name: order.customerName || order.address?.fullName || '', link });
    await sendMail({
      to: order.email,
      subject,
      html,
      text,
      ...(env.ownerEmail ? { replyTo: env.ownerEmail } : {}),
    });
    console.log(`Order ${order.id}: "${order.status}" email sent to the customer`);
    return 'sent';
  } catch (err) {
    console.error(`Order ${order.id}: the customer could not be emailed about "${order.status}": ${err.message}`);
    return 'failed';
  }
}
