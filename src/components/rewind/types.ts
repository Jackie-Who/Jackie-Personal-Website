export interface Photo {
  src: string;
  alt: string;
}

/** Palette names, defined in rewind.css. */
export type Paper = 'night' | 'tangerine' | 'pink' | 'lemon' | 'jade' | 'sky' | 'pumpkin' | 'chat' | 'dusk' | 'royal';
export type Wrap = 'dots' | 'stripes' | 'checks' | 'confetti';

interface Base {
  paper: Paper;
  /** YYYY-MM-DD. Printed on calendar pages and gift tags. */
  date?: string;
  /** Starts this song here. It keeps playing until a later slide names another. '' is silence. */
  song?: string;
  /** Handwritten. Taped to calendar pages; pops up over everything else. */
  note?: string;
  /** Belongs to this day of the month calendar before it. */
  stop?: number;
}

export interface Message {
  from: 'me' | 'you';
  /** Shown when a person starts talking. */
  time?: string;
  text: string;
  emoji?: boolean;
}

export type Slide =
  | (Base & { kind: 'cover'; title: string; line: string })
  /** The clock spins back to January, then `line` leads in to what follows. Moves on by itself. */
  | (Base & { kind: 'rewind'; line?: string })
  /** A Discord conversation. */
  | (Base & { kind: 'dm'; me: string; you: string; badge: string; myAvatar: Photo; yourAvatar: Photo; emoji: Photo; messages: Message[]; outro: string })
  /** A tear-off calendar page. The default for an ordinary event. */
  | (Base & {
      kind: 'day';
      date: string;
      title: string;
      story: string;
      photos: Photo[];
      /** Takes a photo with the phone's camera instead of showing some. */
      camera?: { prompt: string; skip: string; savedTitle: string; savedStory: string };
    })
  /** A wrapped present. */
  | (Base & {
      kind: 'gift';
      date: string;
      wrap: Wrap;
      title: string;
      story: string;
      photos: Photo[];
    })
  /** An envelope to turn over and open. */
  | (Base & { kind: 'letter'; to: string; turn: string; open: string; greeting: string; paragraphs: string[]; signoff: string })
  /** The way out of a quiet part: a spotlight slowly comes on. */
  | (Base & { kind: 'lights'; lines: string[] })
  /** A theatre curtain over a YouTube video and photos. */
  | (Base & { kind: 'stage'; heading: string; title: string; hint: string; turn: string; youtube: string; photos: Photo[] })
  /** A question that opens into a video with sound. */
  | (Base & { kind: 'reveal'; heading: string; title: string; prompt: string; clip: string })
  /** Picking up something homemade, the way it looks in Star Resonance. */
  | (Base & { kind: 'items'; heading: string; title: string; action: string; items: { name: string; count: number }[]; caption: string })
  | (Base & {
      kind: 'character';
      promise: string;
      title: string;
      name: string;
      from: string;
      /** Closing words, once the panels are done. Left out when empty. */
      why: string;
      photos: Photo[];
      /** Panels to tap: a line, and what there is to say about it (a new line starts a new box). */
      traits?: {
        quote: string;
        say: string;
        photos: Photo[];
        /** The page behind the panels. */
        tone?: 'white' | 'black';
        /** For each photo: its size, and its bubbles in percent of it ('in' overlaps the art, 'free' stands alone, 'dark' is a caption on black). `mark` is what a highlighter goes over. */
        art?: { size: [number, number]; pops: { k: 'in' | 'free' | 'dark'; box: [number, number, number, number]; poly?: string }[]; fx?: 'quake'; glow?: [number, number][]; mark?: [number, number, number, number][] }[];
      }[];
      /** The last thing said, after the panels. */
      more?: string;
      /** A paper note taped to it. */
      aside?: string;
      /** Like `song`, but starts as the card turns over. */
      revealSong?: string;
    })
  /** A month with days to open in any order. Slides with a matching `stop` follow it. */
  | (Base & {
      kind: 'month';
      date: string;
      title: string;
      line: string;
      /** The `last` day only opens once the others are seen, and leads out of the month. */
      stops: { day: number; name: string; last?: boolean }[];
      early: string;
      ready: string;
    })
  /** For the serious parts: no games, just one line at a time. `hand` writes them by hand. */
  | (Base & { kind: 'quiet'; heading: string; lines: string[]; hand?: boolean })
  | (Base & { kind: 'title'; heading: string; title: string })
  /** A departures board. Without `plane`, the runway is already empty. */
  | (Base & { kind: 'flight'; heading: string; title: string; plane: boolean; rows: { label: string; text: string; then?: string }[] })
  /** Hold the app icon, then delete it. */
  | (Base & { kind: 'uninstall'; name: string; hint: string; confirm: string; icon: Photo })
  | (Base & { kind: 'fireworks'; heading: string; title: string; hint: string; prompt: string; clip: string })
  | (Base & { kind: 'shoot'; heading: string; title: string; hint: string; photos: Photo[] })
  | (Base & { kind: 'tunnel'; heading: string; title: string })
  | (Base & { kind: 'count'; value: number; line: string; small: string; more: string })
  | (Base & { kind: 'midnight'; prompt: string; hint: string; title: string });

export type Of<K extends Slide['kind']> = Extract<Slide, { kind: K }>;

export interface RewindContent {
  year: number;
  me: string;
  you: string;
  slides: Slide[];
}

export interface Memory {
  src: string;
  takenAt: string;
}

/** Calendar pages and presents show their note in place. */
export const notePopsUp = (s: Slide) => Boolean(s.note) && s.kind !== 'day' && s.kind !== 'gift';

/** How many extra taps a slide absorbs before the next one. */
export function stepsIn(s: Slide): number {
  const note = notePopsUp(s) ? 1 : 0;
  switch (s.kind) {
    case 'dm':
      return s.messages.length + 1 + note;
    case 'quiet':
      return s.lines.length - 1 + note;
    case 'items':
      return 1 + note;
    case 'character':
      return CARD_STEP + note;
    case 'shoot':
      return Math.max(0, s.photos.length - 1) + note;
    case 'flight':
      return 1 + note;
    default:
      return note;
  }
}

/** The tap that opens the character's strip, where its song starts. */
export const CARD_STEP = 2;

/** Slides that play by themselves: how long to stay on this step. */
export function autoStep(s: Slide, step: number): number | undefined {
  if (s.kind === 'flight' && step === 0) return 2600;
  // The promise lands, there is time to read it, then the question arrives.
  if (s.kind === 'character' && step === 0) return 2000;
  if (s.kind !== 'dm') return undefined;
  const next = s.messages[step];
  if (next) return next.from === 'me' ? 700 + next.text.length * TYPE_MS : 2400;
  if (step === s.messages.length) return 1700;
  if (step === s.messages.length + 1 && s.note) return 3400;
  return undefined;
}
export const TYPE_MS = 42;

export function photosIn(s: Slide): Photo[] {
  const own = 'photos' in s ? s.photos : [];
  return s.kind === 'character' ? [...own, ...(s.traits ?? []).flatMap((t) => t.photos)] : own;
}

/** The clock in the corner counts from here down to one minute. */
export const START_MINUTES = 10;

export function clockLabel(left: number): string {
  const n = Math.max(1, Math.round(left));
  return n === 1 ? '1 minute to midnight' : `${n} minutes to midnight`;
}

const fmt = (date: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en', { timeZone: 'UTC', ...o }).format(new Date(`${date}T00:00:00Z`));
export const monthOf = (d: string) => fmt(d, { month: 'long' });
export const weekdayOf = (d: string) => fmt(d, { weekday: 'long' });
export const dayOf = (d: string) => Number(d.slice(8));
