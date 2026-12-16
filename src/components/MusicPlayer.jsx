import { useEffect, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';

// Background-music button in the header.
// The track loops. Browsers block audible autoplay until the visitor interacts,
// so the track starts muted (always allowed) and is un-muted on the first tap
// or key press anywhere — the welcome screen's tap counts. The button shows a
// pause icon and moving bars while sound is on, a play icon when it is off.
export default function MusicPlayer({ className = '' }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const userPaused = useRef(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = false;
    audio.play().catch(() => {
      audio.muted = true;
      audio.play().catch(() => { /* still blocked — wait for first interaction */ });
    });
  }, []);

  useEffect(() => {
    const unmute = e => {
      if (e.target?.closest?.('[data-music-toggle]')) return;
      const audio = audioRef.current;
      if (!audio || userPaused.current) return;
      audio.muted = false;
      if (audio.paused) audio.play().catch(() => {});
    };
    window.addEventListener('pointerdown', unmute, { once: true });
    window.addEventListener('keydown', unmute, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unmute);
      window.removeEventListener('keydown', unmute);
    };
  }, []);

  const on = playing && !muted;
  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (on) {
      userPaused.current = true;
      audio.pause();
    } else {
      userPaused.current = false;
      audio.muted = false;
      audio.play().catch(() => {});
    }
  };

  return (
    <>
      <audio
        ref={audioRef}
        src="/music/from-23.mp3"
        loop
        autoPlay
        preload="auto"
        onPlay={e => { setPlaying(true); setMuted(e.currentTarget.muted); }}
        onPause={() => setPlaying(false)}
        onPlaying={e => setMuted(e.currentTarget.muted)}
        onVolumeChange={e => setMuted(e.currentTarget.muted)}
        className="hidden"
      />
      <button
        type="button"
        data-music-toggle
        onClick={toggle}
        aria-label={on ? 'Pause music' : 'Play music'}
        aria-pressed={on}
        title={on ? 'Pause music' : 'Play music'}
        className={`sound ${on ? 'is-on' : ''} ${className}`}
      >
        <span className="sound-icon">{on ? <Pause size={13} strokeWidth={2} fill="currentColor" /> : <Play size={13} strokeWidth={2} fill="currentColor" />}</span>
        <span className="sound-eq" aria-hidden="true"><i /><i /><i /><i /></span>
        <span className="sound-label">{on ? 'Sound on' : 'Sound off'}</span>
      </button>
    </>
  );
}
