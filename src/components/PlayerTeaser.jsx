import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Move } from 'lucide-react';

// Two live characters. The 3D code is only fetched once this section is close.
export default function PlayerTeaser() {
  const holder = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stage, gone = false;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      Promise.all([import('../avatar/stage'), import('../avatar/options')]).then(([{ Stage }, { PLAYERS }]) => {
        if (gone) return;
        stage = new Stage(holder.current, { still: true });
        stage.show([PLAYERS.ada, PLAYERS.tobi]); setReady(true);
      }).catch(() => {});
    }, { rootMargin: '500px' });
    near.observe(holder.current);
    return () => { gone = true; near.disconnect(); stage?.dispose(); };
  }, []);
  return (
    <section className="players">
      <div className="players-copy">
        <p className="eyebrow">23 Studio</p>
        <h2>Pick a player. <em>Dress them in 23.</em></h2>
        <p>Build a character with your face, your hair and your height. Then try the whole wardrobe on, from the leather to the unreleased.</p>
        <div className="rh-actions"><Link to="/ai-studio" className="btn btn--ink">Make your character</Link></div>
      </div>
      <div className="players-hold"><div ref={holder} className={`players-stage ${ready ? 'is-ready' : ''}`} role="img" aria-label="Two anime characters wearing Twenty3 jackets" />{ready && <p className="turn-hint"><Move size={12} strokeWidth={1.5} /> Drag to turn</p>}</div>
    </section>
  );
}
