import { HttpError } from './growth-store.js';
import { ACCEPT_DEFAULT, acceptanceEmail, cleanTemplate, STATUSES } from './acceptance-email.js';

const RESEND = 'https://api.resend.com';
const siteUrl = () => (process.env.SITE_URL || 'https://www.shopfrom23.com').replace(/\/$/, '');
const templateRef = db => db.collection('_growth_settings').doc('acceptance_email');
const applicationRef = (db, id) => db.collection('_growth_applications').doc(id);
export const savedTemplate = async db => ({ ...ACCEPT_DEFAULT, ...(await templateRef(db).get()).data()?.template });

// Replies go to the owner, so the creative can answer with their size and piece.
export async function acceptCreative(db, id, input, owner, { fetcher = fetch, now = Date.now() } = {}) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) throw new HttpError(400, 'Connect Resend first: add RESEND_API_KEY and EMAIL_FROM, then redeploy.');
  const template = cleanTemplate(input);
  if (!template.subject || !template.message) throw new HttpError(400, 'Add a subject and a message.');
  const ref = applicationRef(db, id);
  const application = (await ref.get()).data();
  if (!application) throw new HttpError(404, 'That application was not found.');
  const sends = application.acceptanceSends || 0;
  if (application.status === 'accepted' && input.again !== true) throw new HttpError(400, 'You already accepted this person.');
  const email = acceptanceEmail(application, template, siteUrl());
  const response = await fetcher(`${RESEND}/emails`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Idempotency-Key': `accept-${id}-${sends}` },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [application.email], reply_to: owner.email ? [owner.email] : undefined, subject: email.subject, html: email.html, text: email.text }) });
  if (!response.ok) throw new HttpError(502, 'Resend did not accept the email. Check the address and try again.');
  await ref.set({ ...application, status: 'accepted', acceptedAt: application.acceptedAt || now, emailedAt: now, acceptanceSends: sends + 1 });
  await templateRef(db).set({ template, updatedAt: now });
}
export async function setApplicationStatus(db, id, status) {
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
  const ref = applicationRef(db, id);
  const application = (await ref.get()).data();
  if (!application) throw new HttpError(404, 'That application was not found.');
  await ref.set({ ...application, status });
}
