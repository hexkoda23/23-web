import { useState } from 'react';
import { MAILS, MAIL_KINDS, trackingEmail } from '../../server/tracking-email';
import { DAYS, dayNumber, STEPS, trackLine } from '../lib/tracking';

const date = n => new Date(n).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
const LABEL = { waiting: 'Not paid yet', moving: 'Moving', paused: 'On hold', late: 'Past day 5', delivered: 'Delivered', closed: 'Closed' };
const FILTERS = [['all', 'All'], ['waiting', 'Not paid yet'], ['moving', 'Moving'], ['attention', 'Needs you'], ['delivered', 'Delivered']];
const needsYou = o => ['late', 'paused'].includes(o.state) || Boolean(o.problem);

function Order({ order, act, busy }) {
  const [note, setNote] = useState(order.note);
  const change = (input, said) => act('track', { id: order.id, ...input }, said);
  const live = ['moving', 'paused', 'late'].includes(order.state);
  return (
    <article className="growth-panel growth-track">
      <div className="growth-panel-title"><h2>{order.pieces || order.id}</h2><span className="growth-badge">{LABEL[order.state]}</span></div>
      <p>{order.email || 'Customer'} · ₦{Number(order.total).toLocaleString('en-NG')} · {date(order.createdAt)}<br />Order ID {order.id}</p>
      <p><strong>{trackLine(order)}</strong></p>
      <p className="growth-muted">{order.problem ? `${order.problem} It will be tried again tomorrow, or press Email now.` : order.last ? `${order.sent} ${order.sent === 1 ? 'email' : 'emails'} sent. Last: ${MAILS[order.last.kind]?.label}, ${date(order.last.at)}.` : 'No email sent yet.'}{order.mailOff ? ' Emails are off for this order.' : ''}</p>
      {order.state === 'waiting' && <div className="growth-actions"><button type="button" className="growth-primary" disabled={busy} onClick={() => change({ change: 'start' }, 'Day 1 has started.')}>Payment is in, start day 1</button></div>}
      {live && <fieldset className="growth-days"><legend>Move to</legend>{STEPS.map((step, i) => <button key={step} type="button" disabled={busy} aria-pressed={order.day === i + 1} title={step} onClick={() => change({ change: 'day', day: i + 1 }, `Moved to day ${i + 1}: ${step}.`)}>Day {i + 1}</button>)}</fieldset>}
      <div className="growth-actions">
        {live && order.state !== 'late' && <button type="button" disabled={busy} onClick={() => change({ change: 'pause', on: order.state !== 'paused' }, order.state === 'paused' ? 'The days are moving again.' : 'On hold. The day will not change until you resume.')}>{order.state === 'paused' ? 'Resume' : 'Put on hold'}</button>}
        {live && <button type="button" disabled={busy} onClick={() => { if (window.confirm('Has the customer received this order? Marking it delivered tells them straight away.')) change({ change: 'delivered', on: true }, 'Marked as delivered.'); }}>Mark delivered</button>}
        {order.state === 'delivered' && <button type="button" disabled={busy} onClick={() => change({ change: 'delivered', on: false }, 'Back to day 5, on hold.')}>Not delivered yet</button>}
        {order.state !== 'closed' && <button type="button" disabled={busy} onClick={() => change({ change: 'send' }, 'Email sent.')}>Email now</button>}
        {order.state !== 'closed' && <button type="button" disabled={busy} onClick={() => change({ change: 'mail', on: order.mailOff }, order.mailOff ? 'Daily emails are on for this order.' : 'Daily emails are off for this order.')}>{order.mailOff ? 'Turn emails on' : 'Turn emails off'}</button>}
      </div>
      {order.state !== 'closed' && <form className="growth-note" onSubmit={e => { e.preventDefault(); change({ change: 'note', note }, note.trim() ? 'Note saved. The customer sees it in their account and next email.' : 'Note removed.'); }}><label>Note to this customer<textarea rows={2} maxLength={400} value={note} onChange={e => setNote(e.target.value)} placeholder="For example: your rider is Musa, he will call before 2pm." /></label><button type="submit" disabled={busy || note.trim() === order.note}>Save note</button></form>}
    </article>
  );
}

export default function TrackingAdmin({ data, act, busy }) {
  const tracking = data.tracking || { enabled: true, ready: false, edits: {}, orders: [], lastRun: null };
  const [filter, setFilter] = useState('all'), [kind, setKind] = useState('day1'), [draft, setDraft] = useState(null), [today] = useState(() => dayNumber(Date.now()));
  const shown = tracking.orders.filter(o => filter === 'all' || (filter === 'attention' ? needsYou(o) : o.state === filter));
  const words = draft?.kind === kind ? draft : { ...MAILS[kind], ...tracking.edits[kind], kind };
  const place = /^day/.test(kind) ? { state: 'moving', day: Number(kind.slice(3)), arrives: today + DAYS - Number(kind.slice(3)) } : { state: kind, day: { waiting: 0, paused: 2 }[kind] ?? DAYS };
  const preview = trackingEmail({ kind, place, order: { id: 'SAMPLE23', total: 35000, items: [{ name: 'The Club', image: '/wardrobe/23xpolo.jpg', size: 'L', quantity: 1 }] }, firstName: 'Ada', edits: { [kind]: words }, siteUrl: window.location.origin, stopUrl: '#' });
  const run = tracking.lastRun;
  return <>
    <div className="growth-heading"><p>Five days, one email a day</p><h1>Order tracking.</h1><div><p>Every order since 24 December is here. When you record a payment, day 1 starts and the order moves on by itself each day. Customers follow it in their account and get one email a day at about 10am. Orders with no payment recorded get up to five reminders instead.</p></div></div>
    <div className="growth-stats"><article><p>Daily emails</p><strong className="growth-connection">{!tracking.ready ? 'Not connected' : tracking.enabled ? 'On' : 'Off'}</strong><span>{!tracking.ready ? 'Resend is not set up' : tracking.enabled ? 'Sent by themselves every morning' : 'Nobody is being emailed'}</span></article><article><p>On the way</p><strong>{tracking.orders.filter(o => o.state === 'moving').length}</strong></article><article><p>Need you</p><strong>{tracking.orders.filter(needsYou).length}</strong><span>On hold, past day 5, or an email problem</span></article><article><p>Last morning run</p><strong className="growth-connection">{run ? `${run.sent} sent` : 'Not yet'}</strong><span>{run ? `${date(run.at)}${run.failed ? `, ${run.failed} failed` : ''}${run.left ? `, ${run.left} waiting for tomorrow` : ''}` : 'The first one is at the next 10am'}</span></article></div>
    <div className="growth-actions growth-track-switch"><button type="button" disabled={busy} onClick={() => act('track_settings', { enabled: !tracking.enabled }, tracking.enabled ? 'All automatic order emails are off.' : 'Automatic order emails are on.')}>{tracking.enabled ? 'Turn all automatic emails off' : 'Turn automatic emails on'}</button></div>
    <div className="growth-letter-tabs">{FILTERS.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}</div>
    {!shown.length ? <section className="growth-panel"><p>{tracking.orders.length ? 'No orders here.' : 'No orders since 24 December yet.'}</p></section> : shown.map(o => <Order key={`${o.id}-${o.note}`} order={o} act={act} busy={busy} />)}
    <section className="growth-panel"><h2>What the emails say</h2><p>Pick an email, change the words and save. {'{name}'} becomes the customer’s first name.</p>
      <div className="growth-letter-tabs">{MAIL_KINDS.map(id => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>{MAILS[id].label}</button>)}</div>
      <div className="growth-letter-editor"><form className="growth-letter-form" onSubmit={async e => { e.preventDefault(); if (await act('track_settings', { kind, subject: words.subject, message: words.message }, 'Email saved.')) setDraft(null); }}>
        <label>Subject and headline<input required maxLength={120} value={words.subject} onChange={e => setDraft({ ...words, subject: e.target.value })} /></label>
        <label>Message<textarea required rows={9} maxLength={1500} value={words.message} onChange={e => setDraft({ ...words, message: e.target.value })} /></label>
        <div className="growth-actions"><button type="submit" className="growth-primary" disabled={busy || draft?.kind !== kind}>Save</button>{tracking.edits[kind] && <button type="button" disabled={busy} onClick={async () => { if (await act('track_settings', { kind, reset: true }, 'Back to the original words.')) setDraft(null); }}>Use the original</button>}<button type="button" disabled={busy || draft?.kind === kind} onClick={() => act('track_test', { kind }, 'Test sent to your email.')}>Send me a test</button></div>
      </form><iframe title={`${MAILS[kind].label} email preview`} srcDoc={preview.html} sandbox="" className="growth-track-preview" /></div>
    </section>
  </>;
}
