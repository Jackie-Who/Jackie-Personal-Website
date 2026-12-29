/** Shows which side to tap, the first time a slide waits for one. */
export default function TapHint() {
  return (
    <div className="rw-tap" aria-hidden="true">
      <p>
        <svg viewBox="0 0 24 24"><path className="rw-stroke" d="M14.5 5.5 8 12l6.5 6.5" /></svg>
        <span>Tap left<br />to go back</span>
      </p>
      <p>
        <span>Tap right<br />to keep going</span>
        <svg viewBox="0 0 24 24"><path className="rw-stroke" d="M9.5 5.5 16 12l-6.5 6.5" /></svg>
      </p>
    </div>
  );
}
