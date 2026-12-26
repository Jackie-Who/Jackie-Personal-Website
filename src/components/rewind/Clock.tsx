/** `minutesLeft` until midnight; fractions sit between the ticks. `live` drops the easing for hands moved every frame. */
export default function Clock({ minutesLeft, seconds, live = false }: { minutesLeft: number; seconds?: number; live?: boolean }) {
  return (
    <svg className="rw-clock" data-live={live || undefined} viewBox="0 0 100 100" aria-hidden="true">
      <circle className="rw-clock-face" cx="50" cy="50" r="46" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} className="rw-clock-tick" x1="50" y1="10" x2="50" y2={i % 3 === 0 ? 18 : 14} transform={`rotate(${i * 30} 50 50)`} />
      ))}
      <line className="rw-clock-hour" x1="50" y1="53" x2="50" y2="29" style={{ transform: `rotate(${-minutesLeft * 0.5}deg)` }} />
      <line className="rw-clock-minute" x1="50" y1="56" x2="50" y2="15" style={{ transform: `rotate(${-minutesLeft * 6}deg)` }} />
      {seconds !== undefined && (
        <g className="rw-clock-second" style={{ transform: `rotate(${seconds * 6}deg)` }}>
          <line x1="50" y1="60" x2="50" y2="17" />
          <circle cx="50" cy="17" r="5" />
        </g>
      )}
      <circle className="rw-clock-pin" cx="50" cy="50" r="3.4" />
    </svg>
  );
}
