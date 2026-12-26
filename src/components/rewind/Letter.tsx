import { useEffect, useState } from 'react';
import Clock from './Clock';
import type { Of } from './types';

type Stage = 'front' | 'back' | 'opening' | 'open';
const OPENING_MS = 2500;

/** An envelope: turn it over, break the seal, and the letter slides out. */
export default function Letter({ slide, onNext }: { slide: Of<'letter'>; onNext: () => void }) {
  const [stage, setStage] = useState<Stage>('front');

  useEffect(() => {
    if (stage !== 'opening') return;
    const id = window.setTimeout(() => setStage('open'), OPENING_MS);
    return () => window.clearTimeout(id);
  }, [stage]);

  if (stage === 'open') {
    return (
      <div className="rw-letter-page">
        <div className="rw-letter" data-own-touch tabIndex={0} role="document">
          <p className="rw-greeting">{slide.greeting}</p>
          {slide.paragraphs.map((t, i) => <p key={i}>{t}</p>)}
          <p className="rw-greeting">{slide.signoff}</p>
        </div>
        <button type="button" className="rw-btn" onClick={onNext}>Keep going</button>
      </div>
    );
  }

  return (
    <div className="rw-pad rw-center rw-mail" data-stage={stage}>
      <button
        type="button"
        className="rw-env"
        aria-label={stage === 'front' ? `An envelope for ${slide.to}. ${slide.turn}` : slide.open}
        onClick={() => setStage(stage === 'front' ? 'back' : 'opening')}
        disabled={stage === 'opening'}
      >
        <span className="rw-env-turn">
          <span className="rw-env-front">
            <span className="rw-stamp"><Clock minutesLeft={0} /></span>
            <span className="rw-to">{slide.to}</span>
          </span>
          <span className="rw-env-back">
            <span className="rw-env-sheet"><i /><i /><i /><i /></span>
            <span className="rw-env-pocket" />
            <span className="rw-env-flap" />
            <span className="rw-seal">{slide.signoff.slice(0, 1)}</span>
          </span>
        </span>
      </button>
      <p className="rw-line">{stage === 'front' ? slide.turn : stage === 'back' ? slide.open : ' '}</p>
    </div>
  );
}
