// The acceptance email for the First 23. No server code here, so the dashboard can preview it.
import { escapeHtml } from './weekly-letter.js';

const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const text = (value, limit) => String(value ?? '').trim().slice(0, limit);
export const FIRST_23 = 23;
export const ACCEPT_DEFAULT = {
  subject: 'You are in: the First 23',
  message: `Hi {name},

Thank you for applying to Twenty3. We loved your work, and we would like you to be one of the First 23 creatives. Your piece is free.

Here is what to do next:

1. Create your digital profile with the button below, using this email address. Add your best work, a short bio, your city and how people can book you. This is the page that opens when someone scans the code on your piece, so make it yours.

2. Reply to this email with your size and the piece you would like from the collection.

Once your profile is up, we put its code on your piece and get it to you.

Welcome in,
Twenty3`,
};
export const STATUSES = ['new', 'accepted', 'declined'];

const firstName = value => text(value, 80).split(/\s+/)[0] || 'there';
export const cleanTemplate = input => ({ subject: text(input?.subject, 120), message: text(input?.message, 3000) });
// {name} and {craft} fill in for each person, so one message works for everyone.
export function acceptanceEmail(application, template = ACCEPT_DEFAULT, site = 'https://www.shopfrom23.com') {
  const fill = value => value.replace(/\{name\}/gi, firstName(application.name)).replace(/\{craft\}/gi, text(application.craft, 60) || 'creative');
  const subject = fill(template.subject);
  const message = fill(template.message);
  const link = `${site}/identity-forge`;
  const paragraphs = message.split(/\n\s*\n/).map(block => `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.6;color:#1a1a1a;">${escapeHtml(block).replace(/\r?\n/g, '<br/>')}</p>`).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escapeHtml(subject)}</title></head><body style="margin:0;padding:0;background:#f4f1ec;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ec;"><tr><td align="center" style="padding:28px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;"><tr><td align="center" style="padding:30px 32px 6px;font-family:Georgia,'Times New Roman',serif;font-size:26px;letter-spacing:6px;color:#171717;">TWENTY3</td></tr><tr><td align="center" style="padding:0 32px 26px;font-family:${SANS};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#7a716a;">The First 23</td></tr><tr><td style="padding:8px 32px 8px;">${paragraphs}</td></tr><tr><td align="center" style="padding:4px 32px 34px;"><a href="${escapeHtml(link)}" style="display:inline-block;background:#171717;color:#ffffff;font-family:${SANS};font-size:12px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;padding:15px 28px;">Create my digital profile</a></td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text: `${message}\n\nCreate your digital profile: ${link}` };
}
