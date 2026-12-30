import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Note from './Note';
import { CARD_STEP, type Of, type Paper } from './types';

const DIR = '/rewind/manhwa/';
/** One scene for each panel, in order. Shown until the real panels are uploaded. */
const SCENES = ['alone', 'left', 'care'];
export const manhwaImages = () => ['border-1', 'border-2', 'border-3'].map((n) => `${DIR}${n}.webp`);

/**
 * An old promise, told as an episode of a webcomic. The first two taps play
 * the opening. Then it becomes a strip to scroll: bubbles pop as they are
 * reached, and three dots after each scene open what there is to say about it.
 */
interface Props {
  slide: Of<'character'>;
  step: number;
  /** The colour of the page that follows: the strip scrolls into it. */
  into: Paper;
  /** Swaps to the next page with no wipe. */
  onPast: () => void;
}

export default function Character({ slide, step, into, onPast }: Props) {
  return (
    <div className="rw-royal" data-step={step}>
      {step < CARD_STEP ? <Opening slide={slide} step={step} /> : <Strip slide={slide} into={into} onPast={onPast} />}
    </div>
  );
}

function Opening({ slide, step }: { slide: Of<'character'>; step: number }) {
  return (
    <div className="rw-ep">
      <p className="rw-narrate">{slide.promise}</p>
      {step > 0 && (
        <>
          <i className="rw-impact" aria-hidden="true" />
          <h2 className="rw-bubble">{slide.title}</h2>
        </>
      )}
    </div>
  );
}

type Trait = NonNullable<Of<'character'>['traits']>[number];

function Strip({ slide, into, onPast }: { slide: Of<'character'>; into: Paper; onPast: () => void }) {
  const traits = slide.traits ?? [];
  const strip = useRef<HTMLDivElement>(null);
  const exit = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  const width = useRef(0);
  // The way out opens once the last words have been said.
  const [told, setTold] = useState(traits.length === 0);
  const toldAt = useRef(0);
  const lastWords = useCallback(() => {
    toldAt.current = performance.now();
    setTold(true);
  }, []);
  /** How long the last comments take to pop up. */
  const wait = (traits.at(-1)?.say.split(/\n+/).filter((x) => x.trim()).length ?? 0) * WORD_MS;
  const [cue, setCue] = useState(false);
  // Whether the closing words have been reached; until then the prompt only says there is more below.
  const [closing, setClosing] = useState(!slide.more && !slide.why && !slide.aside);
  useEffect(() => {
    if (!told) return;
    const id = window.setTimeout(() => setCue(true), wait + 900);
    return () => window.clearTimeout(id);
  }, [told, wait]);

  // Everything plays as it is scrolled to.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const seen = new IntersectionObserver(
      (list) => {
        for (const e of list)
          if (e.isIntersecting) {
            const x = e.target as HTMLElement;
            // The closing words let the last comments finish first.
            if (x.dataset.after !== undefined) {
              x.style.transitionDelay = `${Math.max(0, wait - (performance.now() - toldAt.current))}ms`;
              // Only the last of them means that everything has been said.
              if (!x.nextElementSibling) setClosing(true);
            }
            x.dataset.in = '';
            seen.unobserve(x);
          }
      },
      { root: el, rootMargin: '0px 0px -12% 0px' },
    );
    el.querySelectorAll('[data-arrive]:not([data-in])').forEach((x) => seen.observe(x));
    // These wait until they are further up the screen, by so many percent of it.
    const beats = [['words', 30], ['border', 20], ['fall', 24]].map(([name, up]) => {
      const beat = new IntersectionObserver(
        (list) => {
          for (const e of list)
            if (e.isIntersecting) {
              (e.target as HTMLElement).dataset[String(name)] = 'in';
              beat.unobserve(e.target);
            }
        },
        { root: el, rootMargin: `0px 0px -${up}% 0px` },
      );
      el.querySelectorAll(`[data-${name}='']`).forEach((x) => beat.observe(x));
      return beat;
    });
    return () => {
      seen.disconnect();
      for (const b of beats) b.disconnect();
    };
  }, [told, wait]);

  // At the end the strip has become the next page's colour, so the pages can simply swap.
  const onScroll = () => {
    const el = strip.current;
    const out = exit.current;
    if (!el || !out || gone.current) return;
    // Turning the phone changes every height, which can throw the strip to its end: go back to just before it.
    if (width.current && width.current !== el.clientWidth) {
      width.current = el.clientWidth;
      el.scrollTop = Math.min(el.scrollTop, out.offsetTop - el.clientHeight);
      return;
    }
    width.current = el.clientWidth;
    const top = out.getBoundingClientRect().top - el.getBoundingClientRect().top;
    el.parentElement?.toggleAttribute('data-out', top < el.clientHeight * -0.1);
    // The prompt belongs to the end: not once it is passed, nor when going back up to reread.
    const talk = el.querySelector('[data-last] .rw-talk');
    const above = !!talk && talk.getBoundingClientRect().top - el.getBoundingClientRect().top > el.clientHeight * 0.8;
    el.parentElement?.toggleAttribute('data-leaving', above || top < el.clientHeight * 0.72);
    if (el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 3) {
      gone.current = true;
      onPast();
    }
  };

  const face = slide.photos[0];
  let tone = 'dark';
  return (
    <>
    <div ref={strip} className="rw-strip" data-own-touch onScroll={onScroll}>
      <div className="rw-strip-in">
        <figure className="rw-lead-panel">
          <img src={face?.src ?? `${DIR}open.webp`} alt={face ? slide.name : ''} draggable={false} />
          <figcaption>
            <h2>{slide.name}</h2>
            <p>{slide.from}</p>
          </figcaption>
        </figure>
        <Onward>Scroll down</Onward>
        {traits.map((t, i) => {
          const was = tone;
          tone = t.photos.length ? (t.tone ?? 'dark') : 'dark';
          return (
            <Fragment key={i}>
              {was !== tone && <div className="rw-fade-page" data-from={was} data-to={tone} aria-hidden="true" />}
              {i > 0 && i === traits.length - 1 && <div className="rw-leaf" data-tone={tone}><Dominoes /></div>}
              <Scene trait={t} tone={tone} fallback={SCENES[i % SCENES.length]} strip={strip} onTold={i === traits.length - 1 ? lastWords : undefined} />
              {(i < traits.length - 1 || told) && <Border which={i % BORDERS.length} />}
            </Fragment>
          );
        })}
        {told && (
          <>
            <div className="rw-leaf rw-last" data-tone={tone}>
              {slide.why && <p className="rw-narrate" data-arrive data-after="">{slide.why}</p>}
              {slide.more && <p className="rw-narrate" data-arrive data-after="">{slide.more}</p>}
              {slide.aside && <div className="rw-tag-on" data-arrive data-after=""><Note text={slide.aside} taped /></div>}
            </div>
            <div ref={exit} className="rw-exit" data-tone={tone} data-paper={into}>
              <button type="button" className="rw-btn rw-focus-only" onClick={onPast}>Keep going</button>
            </div>
          </>
        )}
      </div>
    </div>
    {/* Pinned, so it shows however long the comments are. */}
    {told && <div className="rw-cue" data-on={cue || undefined} data-tone={tone}><Onward>{closing ? 'Scroll down to continue' : 'Scroll down'}</Onward></div>}
    </>
  );
}

/** How far apart the comment boxes pop up. Matches rewind.css. */
const WORD_MS = 620;

function Onward({ children }: { children: string }) {
  return (
    <p className="rw-onward">
      {children}
      <svg viewBox="0 0 40 34" aria-hidden="true"><path d="M6 4l14 11L34 4" /><path d="M6 18l14 11 14-11" /></svg>
    </p>
  );
}

/**
 * What closes each scene, one of a kind but from one jeweller: a queen alone in
 * her niche, held by enamelled arms; a strand of pearls that has snapped, in
 * thorns, with roses on one side only; and an open crown with a small stone on
 * a chain for each person it answers for. `glints` are where light catches,
 * `loose` where things fall from, `jewel` what glows; all in percent.
 */
const BORDERS: { size: [number, number]; glints: [number, number][]; loose?: boolean; jewel?: [number, number] }[] = [
  { size: [1400, 543], glints: [[50, 11], [25.4, 62], [67.2, 78], [50, 91], [74.6, 62], [32.8, 78]] },
  { size: [1400, 387], glints: [[45, 42], [49.7, 92], [20, 76], [62, 28]], loose: true },
  { size: [1400, 698], glints: [[35.6, 37], [59, 86], [64.5, 50], [41, 86], [29.4, 33], [50, 92]], jewel: [50, 62] },
];
/** A dusky petal, one red one, and pearls. */
const LOOSE = [3, 1, 3, 1, 3, 2, 3, 1];

function Border({ which }: { which: number }) {
  const { size, glints, loose, jewel } = BORDERS[which];
  const src = `${DIR}border-${which + 1}.webp`;
  return (
    <div className="rw-border" aria-hidden="true">
      {/* Its middle has to come into view before it opens. */}
      <i className="rw-border-mid" data-border="" />
      <div className="rw-border-in" style={{ aspectRatio: `${size[0]} / ${size[1]}` }}>
        {jewel && <i className="rw-jewel" style={{ left: `${jewel[0]}%`, top: `${jewel[1]}%` }} />}
        <img src={src} alt="" draggable={false} />
        <i className="rw-sheen" style={{ WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")` }} />
        {glints.map(([x, y], i) => <i key={i} className="rw-spark" style={{ left: `${x}%`, top: `${y}%`, '--i': i } as React.CSSProperties} />)}
        {loose && LOOSE.map((n, i) => <img key={i} className="rw-petal" src={`${DIR}petal-${n}.webp`} alt="" draggable={false} data-pearl={n === 3 || undefined} style={{ '--i': i } as React.CSSProperties} />)}
      </div>
    </div>
  );
}

/** One line of hers: its panels stacked edge to edge, then what there is to say about it. */
function Scene({ trait, tone, fallback, strip, onTold }: { trait: Trait; tone: string; fallback: string; strip: React.RefObject<HTMLDivElement | null>; onTold?: () => void }) {
  const [open, setOpen] = useState(false);
  const spot = useRef<HTMLDivElement>(null);
  const say = trait.say.split(/\n+/).filter((x) => x.trim());

  const tell = () => {
    setOpen(true);
    onTold?.();
  };
  // Then bring the words up to where they can be read, with what follows below them.
  useEffect(() => {
    const el = strip.current;
    const at = spot.current;
    if (open && el && at) el.scrollBy({ top: at.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight * 0.16, behavior: 'smooth' });
  }, [open, strip]);

  return (
    <section className="rw-leaf" data-tone={tone} data-last={onTold ? '' : undefined}>
      {trait.photos.length ? (
        <>
          <p className="rw-heard">{trait.quote}</p>
          {trait.photos.map((p, i) => <Plate key={p.src} src={p.src} art={trait.art?.[i]} />)}
        </>
      ) : (
        <div className="rw-panel" data-arrive>
          <span className="rw-panel-art"><img src={`${DIR}${fallback}.webp`} alt="" draggable={false} /></span>
          <p className="rw-bubble">{trait.quote}</p>
        </div>
      )}
      <div ref={spot} className="rw-talk" aria-live="polite">
        {open ? (
          say.map((x, i) => <p key={i} className="rw-narrate" style={{ '--i': i } as React.CSSProperties}>{x}</p>)
        ) : (
          <button type="button" className="rw-dots" data-arrive onClick={tell} aria-label="See what I have to say about this">
            <i /><i /><i />
            <span>Tap</span>
          </button>
        )}
      </div>
    </section>
  );
}

type Art = NonNullable<Trait['art']>[number];

/** A panel. Its bubbles are there from the start, but empty: the words appear as they are scrolled to. */
function Plate({ src, art }: { src: string; art?: Art }) {
  // A different picture was uploaded: its bubbles are elsewhere, so just show it.
  const [fits, setFits] = useState(true);
  const live = art && fits;
  return (
    <div className="rw-plate" data-arrive data-fx={art?.fx} style={live ? { aspectRatio: `${art.size[0]} / ${art.size[1]}` } : undefined}>
      <img
        src={src}
        alt=""
        draggable={false}
        onLoad={(e) => art && setFits(Math.abs((e.currentTarget.naturalWidth * art.size[1]) / (e.currentTarget.naturalHeight * art.size[0]) - 1) < 0.02)}
      />
      {live && art.glow?.map(([x, y], i) => <i key={i} className="rw-gaze" style={{ left: `${x}%`, top: `${y}%` }} />)}
      {live &&
        art.pops.map(({ k, box: [x, y, w, h], poly }, i) => (
          <i key={i} className="rw-hush" data-words="" data-k={k} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, clipPath: poly && `polygon(${poly})` }} />
        ))}
      {live && art.mark?.map(([x, y, w, h], i) => <span key={i} className="rw-mark" data-words="" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, '--i': i } as React.CSSProperties}><i /></span>)}
    </div>
  );
}

/** A run of red dominoes in the gap before the last panel. They go over as she gets there. */
function Dominoes() {
  return (
    <div className="rw-dominoes" data-fall="" aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
    </div>
  );
}
