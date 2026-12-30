/**
 * Plays one song at a time on one <audio>, and never cuts it off mid-note.
 *
 * It has to be the same element throughout: iPhones unlock it on the first tap
 * and would refuse a new one. They also ignore `volume`, so there a song is
 * stopped first and swapped a moment later, which is what avoids the crackle.
 */
export interface Player {
  /** Moves towards playing `src`, or towards silence. `next` is loaded ahead while silent. */
  set(want: { src: string; next?: string; on: boolean; out?: number }): void;
  /** Starts at once, inside a tap. */
  start(src: string, on: boolean): void;
  dispose(): void;
}

const STEP_MS = 30;

export function musicPlayer(a: HTMLAudioElement): Player {
  a.volume = 0.5;
  const fades = a.volume === 0.5;
  a.volume = 1;
  let timer = 0;

  const ramp = (to: number, ms: number, then?: () => void) => {
    window.clearInterval(timer);
    const from = a.volume;
    if (!fades || ms <= 0 || from === to) {
      if (fades) a.volume = to;
      then?.();
      return;
    }
    const t0 = performance.now();
    timer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.min(1, Math.max(0, from + (to - from) * k));
      if (k < 1) return;
      window.clearInterval(timer);
      then?.();
    }, STEP_MS);
  };

  const load = (src: string) => {
    // A song that failed to load is fetched again.
    if (src && (a.getAttribute('src') !== src || a.error)) a.src = src;
  };
  const play = (ms: number) => {
    if (a.paused && fades) a.volume = 0;
    a.play().catch(() => {});
    ramp(1, ms);
  };

  const player: Player = {
    set({ src, next = '', on, out = 900 }) {
      const cue = src || next;
      const swap = cue !== '' && a.getAttribute('src') !== cue;
      if (a.paused || a.error) {
        window.clearInterval(timer);
        load(cue);
        if (on && src) play(1400);
        return;
      }
      if (on && src && !swap) {
        ramp(1, 500);
        return;
      }
      ramp(0, out, () => {
        a.pause();
        // Let the last of the sound leave the speaker before the player is reused.
        timer = window.setTimeout(() => {
          load(cue);
          if (on && src) play(1400);
        }, 140);
      });
    },
    start(src, on) {
      // Already going, as after "Start over": carry on, or fade across.
      if (!a.paused && !a.error) return player.set({ src, on });
      window.clearInterval(timer);
      load(src);
      a.currentTime = 0;
      if (fades) a.volume = 1;
      if (on) a.play().catch(() => {});
    },
    dispose() {
      window.clearInterval(timer);
    },
  };
  return player;
}
