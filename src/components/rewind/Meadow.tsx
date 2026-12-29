import { useEffect, useRef, useState } from 'react';

/**
 * The field from Blue Protocol: Star Resonance, rendered ahead of time as
 * layers: sky, field, the grass in the wind (a short loop of the same view),
 * the bottle's shade, the bottle, the blades in front of it.
 * If the loop can't play (Low Power Mode, reduced motion), the still field
 * beneath it simply stays.
 */
const DIR = '/rewind/field/';
const WIDE = '(min-aspect-ratio: 7/10)';
const shape = () => (window.matchMedia(WIDE).matches ? 'wide' : 'tall');

/** Every picture the page shows, for loading it a few slides early. */
export const meadowImages = () => [...['sky', 'field', 'shade', 'blades'].map((n) => `${DIR}${n}-${shape()}.webp`), `${DIR}serum.webp`, `${DIR}serum-small.webp`];

function Layer({ name, className }: { name: string; className: string }) {
  return (
    <picture>
      <source media={WIDE} srcSet={`${DIR}${name}-wide.webp`} />
      <img className={className} src={`${DIR}${name}-tall.webp`} alt="" draggable={false} />
    </picture>
  );
}

export default function Meadow({ moving, children }: { moving: boolean; children?: React.ReactNode }) {
  return (
    <div className="rw-meadow" aria-hidden="true">
      <Layer name="sky" className="rw-meadow-sky" />
      <Layer name="field" className="rw-meadow-field" />
      {moving && <Wind />}
      <Layer name="shade" className="rw-meadow-shade" />
      <img className="rw-serum" src={`${DIR}serum.webp`} alt="" draggable={false} />
      <Layer name="blades" className="rw-meadow-blades" />
      {children}
    </div>
  );
}

function Wind() {
  const ref = useRef<HTMLVideoElement>(null);
  const [kind, setKind] = useState(shape);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const turn = () => {
      setOn(false);
      setKind(shape());
    };
    mq.addEventListener('change', turn);
    return () => mq.removeEventListener('change', turn);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // iPhones only start a film by themselves when it is muted, and React leaves the attribute out.
    v.muted = true;
    v.setAttribute('muted', '');
    const play = () => {
      if (!document.hidden) v.play().catch(() => {});
    };
    play();
    document.addEventListener('visibilitychange', play);
    return () => document.removeEventListener('visibilitychange', play);
  }, [kind]);

  return <video key={kind} ref={ref} className="rw-meadow-wind" data-on={on || undefined} src={`${DIR}wind-${kind}.mp4`} muted loop playsInline preload="auto" disablePictureInPicture tabIndex={-1} onTimeUpdate={() => setOn(true)} />;
}
