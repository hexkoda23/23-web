import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// "Welcome to TWENTY3" — the screen every visit opens on. The letters rise,
// a gold line counts to 100, then the two halves part to reveal the page.
// A tap or key press skips it (and, being the first interaction, turns the
// header music's sound on).
const LETTERS = 'TWENTY3'.split('');
const HOLD = 2300;   // ms before it opens on its own
const OPEN = 900;    // ms the halves take to part
const ease = [0.16, 1, 0.3, 1];
const curtain = [0.85, 0, 0.15, 1];

export default function LoadingScreen({ onComplete }) {
  const [leaving, setLeaving] = useState(false);
  const [count, setCount] = useState(0);
  const done = useRef(onComplete);
  const started = useRef(0);

  useEffect(() => { done.current = onComplete; }, [onComplete]);

  useEffect(() => {
    started.current = performance.now();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  // The counter follows an ease-out curve so it slows near 100.
  useEffect(() => {
    let frame;
    const tick = now => {
      const t = Math.min(1, (now - started.current - 250) / (HOLD - 450));
      setCount(Math.round(100 * (1 - (1 - Math.max(0, t)) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!leaving) {
      const t = setTimeout(() => setLeaving(true), HOLD);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => done.current(), OPEN);
    return () => clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    const skip = () => { if (performance.now() - started.current > 500) setLeaving(true); };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, []);

  const shown = leaving ? 100 : count;

  return (
    <div
      className={`welcome ${leaving ? 'is-leaving' : ''}`}
      role="status"
      aria-label="Welcome to Twenty3"
      onPointerDown={() => { if (performance.now() - started.current > 500) setLeaving(true); }}
    >
      <motion.div className="welcome-half top" initial={{ y: 0 }} animate={{ y: leaving ? '-100%' : 0 }} transition={{ duration: OPEN / 1000, ease: curtain }} />
      <motion.div className="welcome-half bottom" initial={{ y: 0 }} animate={{ y: leaving ? '100%' : 0 }} transition={{ duration: OPEN / 1000, ease: curtain }} />

      <motion.div
        className="welcome-body"
        animate={leaving ? { opacity: 0, y: -18, filter: 'blur(6px)' } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: leaving ? 0.35 : 0.4 }}
      >
        <motion.p className="welcome-kicker" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.8, ease }}>
          Welcome to
        </motion.p>
        <h1 className="welcome-mark brand-wordmark" aria-hidden="true">
          {LETTERS.map((letter, i) => (
            <span key={i} className="welcome-letter">
              <motion.span
                className={letter === '3' ? 'welcome-three' : undefined}
                initial={{ y: '110%', rotate: 6 }}
                animate={{ y: '0%', rotate: 0 }}
                transition={{ delay: 0.35 + i * 0.07, duration: 0.9, ease }}
              >{letter}</motion.span>
            </span>
          ))}
          <motion.span className="tm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 0.5 }}>TM</motion.span>
        </h1>
        <motion.p className="welcome-tagline" initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.32em' }} transition={{ delay: 1.05, duration: 1.1, ease }}>
          Wear your world
        </motion.p>
      </motion.div>

      <motion.div className="welcome-foot" animate={{ opacity: leaving ? 0 : 1 }} transition={{ duration: 0.3 }}>
        <div className="welcome-meta"><span>Lagos · Est. 2023</span><span className="welcome-count">{String(shown).padStart(3, '0')}</span></div>
        <div className="welcome-line"><span style={{ transform: `scaleX(${shown / 100})` }} /></div>
        <motion.p className="welcome-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 0.6 }}>Tap to enter · sound on</motion.p>
      </motion.div>
    </div>
  );
}
