/** Something handwritten. `taped` sits on a page; otherwise it covers the slide. */
export default function Note({ text, taped = false }: { text: string; taped?: boolean }) {
  if (taped) return <p className="rw-note rw-note-taped">{text}</p>;
  return (
    <div className="rw-note-over">
      <p className="rw-note">{text}</p>
    </div>
  );
}
