import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Character, { manhwaImages } from './Character';
import Clock from './Clock';
import Day, { type TearHandle } from './Day';
import Gift from './Gift';
import Letter from './Letter';
import Midnight from './Midnight';
import Note from './Note';
import { Cover, Dm, TimeRewind } from './Opening';
import { Count, Fireworks, Flight, Month, Quiet, Reveal, Shoot, Title, Uninstall } from './Scenes';
import { autoStep, CARD_STEP, clockLabel, notePopsUp, photosIn, START_MINUTES, stepsIn, type Memory, type RewindContent, type Slide } from './types';
import { meadowImages } from './Meadow';
import { musicPlayer, type Player } from './music';
import Pickup from './Pickup';
import { CAMERA_KEY } from './Snap';
import { Lights, Stage, stageImages } from './Stage';
import Tunnel, { tunnelImages } from './Tunnel';
import TapHint from './TapHint';
import './rewind.css';

/**
 * The year-in-review player.
 *
 *   calendar pages  tear off to move on
 *   presents        rip open, then "Keep going"
 *   tap slides      tap right to go on, left to go back
 *   everything else has its own buttons
 *
 * While a calendar page is showing, the next slide is already mounted
 * underneath it, clipped to the page's outline, so a tear uncovers it.
 *
 * A month slide branches: its days open the slides marked with that
 * `stop`, and the last of those leads back to the month.
 */

interface Pos {
  slide: number;
  step: number;
}

const SAVE_KEY = 'rewind-slide';
const SEEN_KEY = 'rewind-seen';
const WIPE_MS = 620;
const TEAR_MS = 600;
const RACE_MS = 2000;
const TAP_KINDS = new Set<Slide['kind']>(['dm', 'title', 'quiet', 'lights', 'items', 'character', 'flight', 'shoot', 'tunnel', 'count']);

interface Props {
  content: RewindContent;
  memory: Memory | null;
}

export default function Rewind({ content, memory: initialMemory }: Props) {
  const { slides } = content;
  const last = slides.length - 1;

  const [pos, setPos] = useState<Pos>({ slide: 0, step: 0 });
  const [leaving, setLeaving] = useState<{ slide: number; step: number; back: boolean } | null>(null);
  const [tearing, setTearing] = useState(false);
  const [racing, setRacing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [clipSound, setClipSound] = useState(false);
  const [saved, setSaved] = useState(0);
  const [visited, setVisited] = useState<number[]>([]);
  const [memory, setMemory] = useState(initialMemory);
  const [reduced, setReduced] = useState(false);
  const [run, setRun] = useState(0);
  const [noTouch, setNoTouch] = useState(false);

  const root = useRef<HTMLElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const player = useRef<Player | null>(null);
  const musicWanted = useRef(false);
  /** The slide that has asked for its song to fade away before it leaves. */
  const [hushed, setHushed] = useState(-1);
  const page = useRef<TearHandle>(null);
  const slide = slides[pos.slide];

  const monthBefore = useCallback((i: number) => slides.findLastIndex((s, n) => n < i && s.kind === 'month'), [slides]);
  /** Where a slide leads. The last slide of a day leads back to its month. */
  const after = useCallback(
    (i: number): number => {
      const s = slides[i];
      if (s.kind === 'month') return slides.findIndex((x, n) => n > i && x.stop === undefined);
      if (s.stop !== undefined && slides[i + 1]?.stop !== s.stop) return monthBefore(i);
      return Math.min(i + 1, last);
    },
    [slides, last, monthBefore],
  );
  const before = useCallback(
    (i: number): number => {
      const prev = slides[i - 1];
      if (!prev || prev.kind === 'cover' || prev.kind === 'rewind') return i;
      return prev.stop !== undefined && prev.stop !== slides[i].stop ? monthBefore(i) : i - 1;
    },
    [slides, monthBefore],
  );
  // Finishing a day ticks it off, so count it as soon as it leads back.
  const seenAfter = (i: number) => {
    const stop = slides[i].stop;
    return stop === undefined || visited.includes(stop) || slides[after(i)].kind !== 'month' ? visited : [...visited, stop];
  };

  // What the clock, colours and music follow: mid-tear, that's the next slide.
  const shown = tearing ? after(pos.slide) : pos.slide;

  // Clock time and song for every slide, carried forward where unset.
  const track = useMemo(() => {
    let song: string | undefined;
    // Days opened from the month share its time, whatever order she picks.
    const main = slides.filter((s) => s.stop === undefined && !['cover', 'rewind', 'midnight'].includes(s.kind));
    let left = START_MINUTES;
    return slides.map((s) => {
      const at = main.indexOf(s);
      if (at >= 0) left = START_MINUTES - ((START_MINUTES - 1) * at) / Math.max(1, main.length - 1);
      if (s.song !== undefined) song = s.song;
      const first = song;
      if (s.kind === 'character' && s.revealSong !== undefined) song = s.revealSong;
      return { left, song: first, revealed: song };
    });
  }, [slides]);
  const firstDay = slides.findIndex((s) => s.kind === 'day');
  const firstTap = slides.findIndex((s) => TAP_KINDS.has(s.kind));
  const firstGift = slides.findIndex((s) => s.kind === 'gift');
  const memoryAt = slides.findIndex((s) => s.kind === 'day' && s.camera);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try {
      const n = Number(sessionStorage.getItem(SAVE_KEY));
      if (n > 0 && n <= last) setSaved(n);
      setVisited(JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as number[]);
      // The page was reloaded while the camera was open: go straight back.
      if (sessionStorage.getItem(CAMERA_KEY) && memoryAt > 0) {
        sessionStorage.removeItem(CAMERA_KEY);
        musicWanted.current = true;
        setPos({ slide: memoryAt, step: 0 });
      }
    } catch {
      /* storage blocked: no resuming */
    }
  }, [last, memoryAt]);

  const goTo = useCallback(
    (next: Pos, wipe = true) => {
      if (next.slide !== pos.slide) {
        setLeaving(wipe ? { ...pos, back: next.slide < pos.slide && slides[next.slide].kind !== 'month' } : null);
        try {
          sessionStorage.setItem(SAVE_KEY, String(next.slide));
          sessionStorage.removeItem(CAMERA_KEY); // the camera was cancelled
        } catch {
          /* storage blocked */
        }
        // Buttons vanish with their slide; keep keyboard focus in the player.
        root.current?.focus({ preventScroll: true });
      }
      setPos(next);
    },
    [pos, slides],
  );

  const leaveSlide = (wipe = true) => {
    const seen = seenAfter(pos.slide);
    if (seen !== visited) {
      setVisited(seen);
      try {
        sessionStorage.setItem(SEEN_KEY, JSON.stringify(seen));
      } catch {
        /* storage blocked */
      }
    }
    goTo({ slide: after(pos.slide), step: 0 }, wipe);
  };

  const next = () => {
    if (tearing || racing) return;
    if (pos.step < stepsIn(slide)) goTo({ slide: pos.slide, step: pos.step + 1 });
    else if (pos.slide < last) {
      if (slide.kind === 'day') page.current?.tear();
      else if (slide.kind === 'count' && !reduced) setRacing(true);
      else leaveSlide();
    }
  };

  const back = () => {
    if (tearing || racing) return;
    if (pos.step > 0) goTo({ slide: pos.slide, step: pos.step - 1 });
    else if (before(pos.slide) !== pos.slide) goTo({ slide: before(pos.slide), step: 0 });
  };

  // Timers call whatever these are at the time, not when they were set.
  const latest = useRef({ next, back, leaveSlide });
  useEffect(() => {
    latest.current = { next, back, leaveSlide };
  });
  const onNext = useCallback(() => latest.current.next(), []);
  const onPast = useCallback(() => latest.current.leaveSlide(false), []);

  // The page is away: once it has dropped, promote the slide beneath.
  useEffect(() => {
    if (!tearing) return;
    const id = window.setTimeout(() => {
      latest.current.leaveSlide(false);
      setTearing(false);
    }, reduced ? 60 : TEAR_MS);
    return () => window.clearTimeout(id);
  }, [tearing, reduced]);

  // The message count races off before the slide wipes.
  useEffect(() => {
    if (!racing) return;
    const id = window.setTimeout(() => {
      latest.current.leaveSlide();
      setRacing(false);
    }, RACE_MS);
    return () => window.clearTimeout(id);
  }, [racing]);

  // Slides that play by themselves.
  const wait = autoStep(slide, pos.step);
  useEffect(() => {
    if (wait === undefined) return;
    const id = window.setTimeout(() => latest.current.next(), wait);
    return () => window.clearTimeout(id);
  }, [wait, pos.slide, pos.step]);

  // Drop the outgoing slide once the wipe has covered it.
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => setLeaving(null), WIPE_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);

  // Have the next few slides' photos decoded before she gets there.
  useEffect(() => {
    for (const s of slides.slice(pos.slide + 1, pos.slide + 4)) {
      for (const src of [...(s.kind === 'items' ? meadowImages() : s.kind === 'stage' ? stageImages() : s.kind === 'tunnel' ? tunnelImages() : s.kind === 'character' ? manhwaImages() : []), ...photosIn(s).map((p) => p.src)]) {
        const img = new Image();
        img.src = src;
        img.decode?.().catch(() => {});
      }
    }
  }, [pos.slide, slides]);

  // Music. One element for every song: iOS keeps it unlocked after the
  // first tap, where a fresh element would be refused.
  const { song: first, revealed } = track[shown];
  const song = !tearing && pos.step >= CARD_STEP ? revealed : first;
  // During the silence before a reveal, have its song loaded and ready.
  const cued = song || revealed;
  const syncMusic = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    player.current ??= musicPlayer(a);
    const quiet = hushed === pos.slide;
    player.current.set({
      src: quiet ? '' : (song ?? ''),
      next: quiet ? '' : (cued ?? ''),
      on: musicWanted.current && !muted && !clipSound && !document.hidden,
      // Someone is waiting for silence: quick. Otherwise it drifts off.
      out: document.hidden ? 0 : muted || clipSound ? 220 : 900,
    });
  }, [song, cued, muted, clipSound, hushed, pos.slide]);
  useEffect(() => () => player.current?.dispose(), []);
  const onHush = useCallback(() => setHushed(pos.slide), [pos.slide]);
  // Coming back to that slide brings its song back.
  useEffect(() => setHushed(-1), [pos.slide]);
  useEffect(() => {
    syncMusic();
    document.addEventListener('visibilitychange', syncMusic);
    return () => document.removeEventListener('visibilitychange', syncMusic);
  }, [syncMusic]);

  const start = (at: number) => {
    musicWanted.current = true;
    const a = audioRef.current;
    const first = track[at].song;
    if (a && first) {
      player.current ??= musicPlayer(a);
      player.current.start(first, !muted);
    }
    setHushed(-1);
    // Ready before the slides that first use them.
    for (const f of ['400 1em "Bad Script"', '700 1em Cinzel', '700 1em "Comic Neue"', '600 1em "Source Sans 3"']) document.fonts?.load(f).catch(() => {});
    if (at === 1) {
      setVisited([]);
      sessionStorage.removeItem(SEEN_KEY);
    }
    goTo({ slide: at, step: 0 });
  };

  const replay = () => {
    setRun((r) => r + 1);
    setSaved(0);
    goTo({ slide: 0, step: 0 });
  };

  const tapSlide = TAP_KINDS.has(slide.kind);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (slide.kind === 'cover' || slide.kind === 'rewind') return;
      if (e.key === 'ArrowLeft') latest.current.back();
      if (e.key === 'ArrowRight' && (tapSlide || slide.kind === 'day')) latest.current.next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slide.kind, tapSlide]);

  // iPhones only report touches where something listens for them, and can
  // miss listeners that sit on Astro's boxless wrapper, where React puts
  // its own. (rewind.css also gives that wrapper a box.) If a real click
  // still arrives with no touch before it, show the buttons that are
  // otherwise only for keyboards, so nothing is ever a dead end.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let touched = false;
    const touch = () => {
      touched = true;
    };
    const click = (e: MouseEvent) => {
      if (e.isTrusted && e.detail > 0 && !touched) setNoTouch(true);
    };
    const types = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
    for (const t of types) el.addEventListener(t, touch);
    el.addEventListener('click', click, true);
    return () => {
      for (const t of types) el.removeEventListener(t, touch);
      el.removeEventListener('click', click, true);
    };
  }, []);

  const logOut = () => {
    try {
      // The next person to sign in here starts from the beginning.
      sessionStorage.removeItem(SAVE_KEY);
      sessionStorage.removeItem(SEEN_KEY);
      sessionStorage.removeItem(CAMERA_KEY);
    } catch {
      /* storage blocked */
    }
  };

  // Taps and vertical swipes on tap slides. The other kinds handle their own.
  // Taps go by click, which phones deliver more reliably than pointer events.
  const press = useRef<[number, number] | null>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: React.PointerEvent) => {
    press.current = null;
    dragged.current = false;
    if (!tapSlide || !e.isPrimary || e.button !== 0) return;
    if ((e.target as Element).closest('button, a, [data-own-touch]')) return;
    press.current = [e.clientX, e.clientY];
  };
  const onPointerUp = (e: React.PointerEvent) => {
    // The song was refused or failed to load: a touch is allowed to start it.
    const a = audioRef.current;
    if (musicWanted.current && a && (a.paused || a.error)) syncMusic();
    const p = press.current;
    press.current = null;
    if (!p) return;
    const dx = e.clientX - p[0];
    const dy = e.clientY - p[1];
    dragged.current = Math.hypot(dx, dy) >= 14;
    if (Math.abs(dy) > 56 && Math.abs(dy) > Math.abs(dx)) {
      if (dy > 0) back();
      else next();
    }
  };
  const onClick = (e: React.MouseEvent) => {
    // With a mouse, the end of a drag is a click too.
    if (!tapSlide || dragged.current) return;
    if ((e.target as Element).closest('button, a, [data-own-touch]')) return;
    if (e.clientX < window.innerWidth / 4) back();
    else next();
  };

  const render = (i: number, step: number, active: boolean) => {
    const s = slides[i];
    switch (s.kind) {
      case 'cover':
        return <Cover slide={s} saved={saved} onStart={start} onMemory={memory && memoryAt > 0 ? () => start(memoryAt) : undefined} />;
      case 'rewind':
        return <TimeRewind slide={s} year={content.year} still={reduced} onDone={onNext} />;
      case 'dm':
        return <Dm slide={s} step={step} />;
      case 'day': {
        const prev = slides[i - 1];
        return (
          <Day
            ref={i === pos.slide ? page : undefined}
            slide={s}
            stub={prev?.kind === 'day' && prev.stop === s.stop ? prev.paper : undefined}
            hint={active && i === firstDay}
            memory={memory}
            onSaved={setMemory}
            onTear={() => setTearing(true)}
          />
        );
      }
      case 'gift':
        return <Gift slide={s} active={active} hint={active && i === firstGift} me={content.me} onNext={onNext} />;
      case 'letter':
        return <Letter slide={s} onNext={onNext} />;
      case 'lights':
        return <Lights slide={s} />;
      case 'stage':
        return <Stage slide={s} active={active} onSound={setClipSound} onNext={onNext} />;
      case 'reveal':
        return <Reveal slide={s} active={active} onSound={setClipSound} onNext={onNext} />;
      case 'items':
        return <Pickup slide={s} step={step} moving={active && !reduced} />;
      case 'character':
        return <Character slide={s} step={step} into={slides[Math.min(i + 1, last)].paper} onPast={onPast} />;
      case 'month':
        return (
          <Month
            slide={s}
            visited={i === pos.slide ? visited : seenAfter(pos.slide)}
            onOpen={(day) => goTo({ slide: slides.findIndex((x, n) => n > i && x.stop === day), step: 0 })}
            onNext={onNext}
          />
        );
      case 'quiet':
        return <Quiet slide={s} step={step} />;
      case 'title':
        return <Title slide={s} />;
      case 'flight':
        return <Flight slide={s} step={step} />;
      case 'uninstall':
        return <Uninstall slide={s} onGone={onHush} onNext={onNext} />;
      case 'fireworks':
        return <Fireworks slide={s} active={active} still={reduced} onNext={onNext} />;
      case 'shoot':
        return <Shoot slide={s} step={Math.min(step, s.photos.length - 1)} />;
      case 'tunnel':
        return <Tunnel slide={s} active={active} still={reduced} />;
      case 'count':
        return <Count slide={s} still={reduced || !(active || i === leaving?.slide)} racing={racing && i === pos.slide} />;
      case 'midnight':
        return <Midnight content={content} slide={s} memory={memory} onReplay={replay} onLogOut={logOut} />;
    }
  };

  // Rendered as one keyed list so a slide keeps its state as it moves from
  // "underneath" to "current" to "leaving".
  const layers: { i: number; step: number; role: 'current' | 'under' | 'leaving' }[] = [{ i: pos.slide, step: pos.step, role: 'current' }];
  if (slide.kind === 'day' && pos.slide < last && !leaving) layers.push({ i: after(pos.slide), step: 0, role: 'under' });
  if (leaving) layers.unshift({ i: leaving.slide, step: leaving.step, role: 'leaving' });

  const left = track[shown].left;
  const now = slides[shown].kind;
  const clockShown = now !== 'midnight';

  return (
    <main
      ref={root}
      tabIndex={-1}
      className="rw"
      data-now={now}
      data-no-touch={noTouch || undefined}
      data-paper={now === 'day' ? 'night' : slides[shown].paper}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (press.current = null)}
      onClick={onClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      {layers.map(({ i, step, role }) => (
        <section
          key={`${run}-${i}`}
          className="rw-slide"
          data-paper={slides[i].kind === 'day' ? 'night' : slides[i].paper}
          data-kind={slides[i].kind}
          data-role={role}
          data-enter={role === 'current' && leaving ? (leaving.back ? 'back' : 'next') : undefined}
          data-from={role === 'current' && leaving ? slides[leaving.slide].kind : undefined}
          data-revealed={role === 'under' && tearing ? '' : undefined}
          aria-hidden={role !== 'current' || undefined}
          aria-live={role === 'current' ? 'polite' : undefined}
          inert={role !== 'current'}
        >
          {render(i, step, role === 'current' ? !tearing : role === 'under' && tearing)}
          {notePopsUp(slides[i]) && step === stepsIn(slides[i]) && <Note text={slides[i].note ?? ''} />}
          {i === firstTap && step === stepsIn(slides[i]) && <TapHint />}
        </section>
      ))}

      {now !== 'cover' && now !== 'rewind' && (
        <header className="rw-bar">
          {clockShown && (
            <div className="rw-time">
              <Clock minutesLeft={left} />
              <span>{clockLabel(left)}</span>
            </div>
          )}
          <div className="rw-tools">
            {before(pos.slide) !== pos.slide && clockShown && (
              <button type="button" onClick={back} aria-label="Go back">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path className="rw-stroke" d="M10 6L4 12l6 6M4.5 12H20" /></svg>
              </button>
            )}
            {song && (
              <button type="button" onClick={() => setMuted((v) => !v)} aria-label={muted ? 'Turn music on' : 'Turn music off'}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 9v6h4l5 4V5L8 9z" />
                  <path className="rw-stroke" d={muted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M16 9a4.5 4.5 0 010 6M18.5 6.5a8 8 0 010 11'} />
                </svg>
              </button>
            )}
          </div>
        </header>
      )}

      {(tapSlide || slide.kind === 'day' || slide.kind === 'fireworks') && (
        <nav className="rw-keys" aria-label="Slides">
          <button type="button" onClick={next} disabled={tearing || racing}>{slide.kind === 'day' ? 'Tear off this page' : 'Next'}</button>
        </nav>
      )}

      <audio ref={audioRef} loop preload="auto" />
    </main>
  );
}
