import { Shot } from './Pile';
import { CARD_STEP, type Of } from './types';

/** An old promise, a face-down card, and the character on the other side. */
export default function Character({ slide, step }: { slide: Of<'character'>; step: number }) {
  const turned = step >= CARD_STEP;
  return (
    <div className="rw-royal" data-step={step}>
      <div className="rw-shards" aria-hidden="true" />
      <div className="rw-pad rw-reign">
        <p className="rw-promise">{slide.promise}</p>
        {step > 0 && (
          <>
            <h2>{slide.title}</h2>
            <div className="rw-court">
              <div className="rw-card" data-flipped={turned || undefined}>
                <div className="rw-card-back" aria-hidden={turned}><Queen /></div>
                <div className="rw-card-front" aria-hidden={!turned}>
                  <div className="rw-portrait">{slide.photos[0] ? <Shot photo={slide.photos[0]} /> : <Portrait name={slide.name} />}</div>
                  <div className="rw-plate">
                    <h3>{slide.name}</h3>
                    <p>{slide.from}</p>
                  </div>
                </div>
              </div>
            </div>
            <p className="rw-why" data-on={turned || undefined} aria-hidden={!turned}>{slide.why}</p>
          </>
        )}
      </div>
    </div>
  );
}

/** The chess queen. */
function Queen() {
  return (
    <svg viewBox="0 0 100 150" aria-hidden="true">
      <circle cx="50" cy="12" r="7" />
      <path d="M22 26l12 14 8-18 8 18 8-18 8 18 12-14-9 34H31zM33 64h34v7H33zM38 74h24c0 24 4 38 13 50H25c9-12 13-26 13-50zM20 126h60v9H20zM14 137h72v9H14z" />
    </svg>
  );
}

/** A paper-cut portrait, shown until a picture is uploaded. */
function Portrait({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 300 340" preserveAspectRatio="xMidYMin slice" role="img" aria-label={`${name}, drawn with long dark violet hair and a silver crown`}>
      <defs>
        <linearGradient id="rw-m1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#170019" /><stop offset="1" stopColor="#a8008f" /></linearGradient>
        <linearGradient id="rw-m2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1b0626" /><stop offset=".55" stopColor="#3a0f52" /><stop offset="1" stopColor="#7a1c94" /></linearGradient>
      </defs>
      <path d="M0 0h300v340H0z" fill="url(#rw-m1)" />
      <path d="M210 0h50L120 340H50zM290 0h10v60L200 340h-34z" fill="#fff" opacity=".07" />
      {/* hair behind */}
      <path d="M150 56c-62 0-84 44-84 98 0 60-26 86-66 104 22 10 42 8 56 0-12 34-32 58-56 82h300c-24-24-42-50-52-82 14 10 32 12 52 4-40-20-58-52-58-108 0-54-30-98-92-98z" fill="url(#rw-m2)" />
      <path d="M8 262c40-12 66-46 72-100M20 330c30-30 48-62 54-104M290 270c-36-18-56-50-62-104M276 328c-24-28-38-58-44-96" fill="none" stroke="#c77be0" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
      {/* gown and neck */}
      <path d="M128 226h44v44l40 22v48H88v-48l40-22z" fill="#f0d3e6" />
      <path d="M128 240q22 16 44 0v14q-22 14-44 0z" fill="#c795bf" />
      <path d="M40 340c2-40 22-58 56-64 6 26 26 44 54 44s48-18 54-44c34 6 54 24 56 64z" fill="#14060f" />
      <path d="M96 276c6 26 26 44 54 44s48-18 54-44" fill="none" stroke="#6d2a63" strokeWidth="9" strokeDasharray="4 4" />
      <path d="M44 330c4-30 22-46 46-50M256 330c-4-30-22-46-46-50" fill="none" stroke="#4d1a47" strokeWidth="5" strokeDasharray="7 5" />
      <path d="M112 268q38 34 76 0" fill="none" stroke="#dcd6ea" strokeWidth="3" strokeDasharray="1 6" strokeLinecap="round" />
      <path d="M150 284l8 11-8 13-8-13z" fill="#a24be0" stroke="#e9e2f5" strokeWidth="2" />
      {/* face */}
      <path d="M100 138c0-40 22-58 50-58s50 18 50 58c0 46-24 92-50 104-26-12-50-58-50-104z" fill="#f9e2ef" />
      <path d="M150 242c26-12 50-58 50-104 0-20-6-35-15-45 6 60-8 110-35 149z" fill="#e3b4d6" opacity=".7" />
      {/* brows, eyes, mouth */}
      <path d="M108 147q12-13 34-2M192 143q-14-12-34 2" fill="none" stroke="#2a0b38" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M110 168q14-15 32-2-3 12-15 12-12 0-17-10zM190 168q-14-15-32-2 3 12 15 12 12 0 17-10z" fill="#fff" />
      <circle cx="129" cy="169" r="8.5" fill="#8a2be2" /><circle cx="175" cy="169" r="8.5" fill="#8a2be2" />
      <circle cx="129" cy="170" r="4" fill="#1b0626" /><circle cx="175" cy="170" r="4" fill="#1b0626" />
      <path d="M106 168q14-19 38-3l-2 3q-17-7-32 1zM194 168q-14-19-38-3l2 3q17-7 32 1z" fill="#e7bfdc" />
      <circle cx="132" cy="168" r="2" fill="#fff" /><circle cx="178" cy="168" r="2" fill="#fff" />
      <path d="M100 162q10 6 14 4 14-6 30 1M200 162q-10 6-14 4-14-6-30 1" fill="none" stroke="#1b0626" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M151 184l-4 12 6 1" fill="none" stroke="#c58fb5" strokeWidth="2" strokeLinecap="round" />
      <path d="M134 212q9-6 16-3 8-4 20-6-5 14-20 15-10 0-16-6z" fill="#b3123f" />
      <path d="M134 212q16 4 38-10" fill="none" stroke="#5e0a26" strokeWidth="2" strokeLinecap="round" />
      {/* hair in front */}
      <path d="M150 70c-40 0-62 28-62 84 0 26-4 44-12 62 26-14 34-44 34-72 16-10 30-26 38-48 10 24 26 38 44 46 0 30 8 60 34 76-9-18-13-38-13-66 0-54-23-82-63-82z" fill="url(#rw-m2)" />
      <path d="M124 92c-14 12-22 30-24 54M176 92c12 12 22 26 27 44" fill="none" stroke="#c77be0" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      {/* crown */}
      <path d="M92 78 84 26l26 22 14-34 26 30 26-30 14 34 26-22-8 52q-58-22-116 0z" fill="#d9d4e6" stroke="#7d7494" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M92 78q58-22 116 0l-2 12q-56-20-112 0z" fill="#a79fbd" />
      <g fill="#a24be0" stroke="#f3eefc" strokeWidth="1.5"><path d="M150 46l8 10-8 11-8-11zM116 52l6 8-6 9-6-9zM184 52l6 8-6 9-6-9z" /></g>
      <g fill="#fff"><circle cx="84" cy="24" r="4" /><circle cx="124" cy="12" r="4" /><circle cx="176" cy="12" r="4" /><circle cx="216" cy="24" r="4" /></g>
      <path d="M97 190l5 9-5 12-5-12zM203 190l5 9-5 12-5-12z" fill="#a24be0" stroke="#e9e2f5" strokeWidth="1.5" />
    </svg>
  );
}
