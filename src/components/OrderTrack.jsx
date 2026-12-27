import { DAYS, STEPS, trackLine } from '../lib/tracking';

// The five days of one order, as the customer sees them.
export default function OrderTrack({ track }) {
  if (!track || track.state === 'closed') return null;
  const now = track.state === 'delivered' ? 0 : track.day;
  return (
    <div className="track">
      <p className="track-line">{trackLine(track)}</p>
      <ol className="track-steps" aria-label={`Day ${track.day} of ${DAYS}`}>
        {STEPS.map((step, i) => <li key={step} className={i < track.day ? 'is-done' : undefined} aria-current={i + 1 === now ? 'step' : undefined}><span>{step}</span></li>)}
      </ol>
      {track.note && <p className="track-note">{track.note}</p>}
    </div>
  );
}
