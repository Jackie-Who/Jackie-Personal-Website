import { useCallback, useEffect, useMemo, useState } from 'react';

/** Edits /secret: words, photos, videos, songs and accounts. */

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
type Obj = { [k: string]: Json };
type Path = (string | number)[];
interface Slot { media: 'photos' | 'image' | 'clip' | 'song'; slot: string; label: string; want?: number }
interface Media { id: string; slot: string; filename: string; url: string }
interface Account { id: string; username: string; photos: string[] }
interface Data { content: Obj | null; media: Media[]; accounts: Account[]; local: boolean }
interface Field { path: Path; name: string; value: string | number }

const KINDS: Record<string, string> = {
  cover: 'Cover', rewind: 'Clock rewind', dm: 'Discord chat', day: 'Calendar page', gift: 'Present', reveal: 'Video reveal',
  items: 'Item pickup', character: 'Character card', month: 'Month calendar', title: 'Title', quiet: 'Quiet moment', flight: 'Departures board', uninstall: 'App delete',
  fireworks: 'Fireworks', shoot: 'Photoshoot', tunnel: 'Light tunnel', count: 'Message count', midnight: 'Midnight', letter: 'Letter', lights: 'Spotlight', stage: 'Curtain',
};
const NAMES: Record<string, string> = {
  line: 'Text', lines: 'Line', small: 'Small print', outro: 'After the chat', heading: 'Date text', action: 'Pickup button', early: 'If she taps the last day early', ready: 'Once the last day opens', promise: 'Opening line', why: 'Closing words (hidden while empty)', quote: 'Quote', aside: 'Paper note at the very end', say: 'What you say about it (a new line starts a new box)', from: 'From', count: 'How many', me: 'Your name', you: 'Her name',
  value: 'Number', then: 'Changes to', savedTitle: 'Title once saved', savedStory: 'Story once saved', youtube: 'YouTube link', turn: 'Turn hint', open: 'Open hint', more: 'While it races up', signoff: 'Sign-off', paragraphs: 'Paragraph', confirm: 'Delete message',
};
// These steer the player, so changing them could break it.
const FIXED = new Set(['kind', 'paper', 'date', 'wrap', 'day', 'stop', 'year', 'tone', 'art']);

// Each line of these becomes its own box, so they always need room for more.
const LINES = new Set(['say']);
/** Goes by the saved text, not what is being typed: a box must not turn into a one-line field halfway through. */
const roomy = (f: Field) => LINES.has(String(f.path.at(-1))) || (typeof f.value === 'string' && (f.value.length > 60 || f.value.includes('\n')));

const isSlot = (v: Json): v is Obj & Slot => typeof v === 'object' && v !== null && !Array.isArray(v) && 'media' in v && 'slot' in v;
const label = (path: Path) => {
  const words = path.filter((k) => typeof k === 'string');
  const key = words[words.length - 1] ?? '';
  const n = path.findLast((k) => typeof k === 'number');
  const name = NAMES[key] ?? key[0].toUpperCase() + key.slice(1);
  return path.length > 1 && typeof n === 'number' ? `${name} ${n + 1}` : name;
};

function explore(node: Json, path: Path, fields: Field[], slots: Slot[]): void {
  if (isSlot(node)) slots.push(node);
  else if (typeof node === 'string' || typeof node === 'number') fields.push({ path, name: label(path), value: node });
  else if (Array.isArray(node)) node.forEach((n, i) => explore(n, [...path, i], fields, slots));
  else if (node !== null && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) if (!FIXED.has(k) && !(k === 'from' && (v === 'me' || v === 'you'))) explore(v, [...path, k], fields, slots);
  }
}

async function api<T = unknown>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (r.status === 401) throw new Error('You were signed out. Sign in again in another tab, then retry.');
  if (!r.ok) throw new Error(data.error ?? `That didn’t work (${r.status}).`);
  return data;
}

export default function RewindManager() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [edits, setEdits] = useState<Record<string, { path: Path; value: string | number }>>({});
  const [saving, setSaving] = useState(false);
  const dirty = Object.keys(edits).length;

  const load = useCallback(async () => setData(await api<Data>('/api/rewind')), []);
  /** Runs something, shows what went wrong, then refreshes. */
  const act = useCallback(async (job: () => Promise<unknown>) => {
    setError('');
    try {
      await job();
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      return false;
    }
  }, [load]);
  useEffect(() => {
    act(async () => {});
  }, [act]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const slides = useMemo(() => {
    const list = data?.content?.slides;
    return (Array.isArray(list) ? (list as Obj[]) : []).map((s, i) => {
      const fields: Field[] = [];
      const slots: Slot[] = [];
      explore(s, [], fields, slots);
      return { s, i, fields, slots };
    });
  }, [data]);

  if (!data) return error ? <p className="admin-error" role="alert">{error}</p> : <p>Loading…</p>;
  const all = slides.flatMap((x) => x.slots);
  const missing = all.filter((x) => x.want !== 0 && !data.media.some((m) => m.slot === x.slot)).length;

  const save = async () => {
    setSaving(true);
    if (await act(() => api('/api/rewind', 'PATCH', { edits: Object.values(edits) }))) setEdits({});
    setSaving(false);
  };

  return (
    <div className="rwm">
      {data.local && <p className="admin-notice" style={{ margin: 0 }}>Test mode. Everything here is saved on this computer only, not on the live site.</p>}
      {!data.content && <p className="admin-notice" style={{ margin: 0 }}>There is no content in this database yet.</p>}
      <p className="rwm-meta">{missing ? `${missing} of ${all.length} spots still show a placeholder.` : 'Every spot is filled.'}</p>

      <Accounts accounts={data.accounts} act={act} />

      {slides.map(({ s, i, fields, slots }) =>
        fields.length + slots.length === 0 ? null : (
          <section key={i} className="admin-section">
            <div className="rwm-top">
              <h2>{KINDS[String(s.kind)] ?? String(s.kind)}</h2>
              <span className="rwm-meta">{typeof s.date === 'string' ? new Date(`${s.date}T00:00:00Z`).toLocaleDateString('en', { timeZone: 'UTC', month: 'long', day: 'numeric' }) : ''}</span>
            </div>
            <div className="rwm-fields">
              {fields.map((f) => {
                const path: Path = ['slides', i, ...f.path];
                const key = path.join('.');
                const value = edits[key]?.value ?? f.value;
                const set = (v: string | number) =>
                  setEdits((e) => {
                    const { [key]: _, ...rest } = e;
                    return v === f.value ? rest : { ...rest, [key]: { path, value: v } };
                  });
                return (
                  <label key={key} className="admin-label">
                    {f.name}
                    {typeof f.value === 'number' ? (
                      <input className="admin-input" type="number" min={0} value={value} onChange={(e) => e.target.value !== '' && set(Number(e.target.value))} />
                    ) : roomy(f) ? (
                      <textarea className="admin-textarea" rows={Math.max(3, String(value).split('\n').length + 1)} value={value} onChange={(e) => set(e.target.value)} />
                    ) : (
                      <input className="admin-input" value={value} onChange={(e) => set(e.target.value)} />
                    )}
                  </label>
                );
              })}
            </div>
            {slots.map((x) => <SlotEditor key={x.slot} slot={x} files={data.media.filter((m) => m.slot === x.slot)} act={act} />)}
          </section>
        ),
      )}

      {error && <p className="admin-error" role="alert" style={{ position: 'sticky', bottom: 80, background: '#3a1a22' }}>{error}</p>}
      {dirty > 0 && (
        <div className="rwm-save">
          <button type="button" className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving' : 'Save changes'}</button>
          <button type="button" className="admin-btn" onClick={() => setEdits({})} disabled={saving}>Discard</button>
        </div>
      )}
    </div>
  );
}

type Act = (job: () => Promise<unknown>) => Promise<boolean>;

const ACCEPT = { photos: 'image/*', image: 'image/*', clip: 'video/mp4,video/quicktime', song: 'audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a' };

function SlotEditor({ slot, files, act }: { slot: Slot; files: Media[]; act: Act }) {
  const [busy, setBusy] = useState('');
  const [over, setOver] = useState(false);
  const many = slot.media === 'photos';

  const upload = async (list: FileList | null) => {
    const picked = [...(list ?? [])].slice(0, many ? undefined : 1);
    if (!picked.length || busy) return;
    await act(async () => {
      for (const [n, f] of picked.entries()) {
        setBusy(picked.length > 1 ? `Uploading ${n + 1} of ${picked.length}` : 'Uploading');
        await send(slot, f);
      }
      // Single spots hold one file, so the new one replaces the old.
      if (!many) for (const old of files) await api('/api/rewind/media', 'DELETE', { id: old.id });
    });
    setBusy('');
  };

  return (
    <div className="rwm-slot">
      <span className="rwm-meta">{slot.label}</span>
      <div className="rwm-files">
        {files.map((f, i) => (
          <div key={f.id} className="rwm-file">
            {slot.media === 'clip' ? <video src={f.url} controls preload="metadata" /> : slot.media === 'song' ? <span>{f.filename}</span> : <img src={f.url} alt={f.filename} />}
            <div>
              {i > 0 ? <button type="button" onClick={() => act(() => api('/api/rewind/media', 'PATCH', { id: f.id }))}>Move earlier</button> : <span />}
              <button type="button" onClick={() => confirm(`Remove ${f.filename}?`) && act(() => api('/api/rewind/media', 'DELETE', { id: f.id }))}>Remove</button>
            </div>
          </div>
        ))}
        <label
          className="rwm-add"
          data-over={over || undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            upload(e.dataTransfer.files);
          }}
        >
          <span role="status">{busy || (many ? 'Add photos' : files.length ? 'Replace' : slot.media === 'clip' ? 'Add video' : slot.media === 'song' ? 'Add song' : 'Add picture')}</span>
          <input
            type="file"
            accept={ACCEPT[slot.media]}
            multiple={many}
            disabled={busy !== ''}
            onChange={(e) => {
              upload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </div>
    </div>
  );
}

async function send(slot: Slot, file: File): Promise<void> {
  const image = slot.media === 'photos' || slot.media === 'image';
  // PNGs may be see-through (icons, emoji), so only photos become JPEGs.
  const body = image ? await shrink(file, slot.media === 'image' ? 'image/png' : 'image/jpeg') : file;
  const contentType = image ? body.type : file.type || (/\.m4a$/i.test(file.name) ? 'audio/mp4' : 'audio/mpeg');
  const { key, url } = await api<{ key: string; url: string }>('/api/rewind/media', 'POST', { slot: slot.slot, contentType });
  const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body }).catch(() => null);
  if (!r?.ok) throw new Error(`${file.name} didn’t upload. Check your connection and try again.`);
  await api('/api/rewind/media', 'POST', { slot: slot.slot, key, filename: file.name });
}

/** Resizes a photo. Redrawing it also drops the location and camera details. */
async function shrink(file: File, type: 'image/jpeg' | 'image/png'): Promise<Blob> {
  const max = type === 'image/png' ? 512 : 2000;
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode().catch(() => {
      throw new Error(`This browser can’t open ${file.name}. If it’s an iPhone HEIC photo, upload it from the iPhone or save it as a JPG first.`);
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.86));
    if (!blob) throw new Error(`${file.name} couldn’t be converted.`);
    return blob;
  } finally {
    URL.revokeObjectURL(src);
  }
}

function Accounts({ accounts, act }: { accounts: Account[]; act: Act }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  return (
    <section className="admin-section">
      <div className="rwm-top">
        <h2>Accounts</h2>
        <button type="button" className="admin-btn" onClick={() => act(() => fetch('/api/secret/logout', { method: 'POST' }))}>Sign this browser out of /secret</button>
      </div>
      <ul className="rwm-accounts">
        {accounts.map((a) => (
          <li key={a.id}>
            <strong>{a.username}</strong>
            {a.photos.slice(0, 5).map((p) => <a key={p} href={p} target="_blank" rel="noreferrer"><img src={p} alt={`Photo saved by ${a.username}`} /></a>)}
            {a.photos.length === 0 && <span className="rwm-meta">No photo yet</span>}
            <button
              type="button"
              className="admin-btn admin-btn-danger"
              onClick={() => confirm(`Delete ${a.username}${a.photos.length ? ' and the photos saved to it' : ''}? This can’t be undone.`) && act(() => api('/api/rewind/accounts', 'DELETE', { id: a.id }))}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <form
        className="rwm-new"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(() => api('/api/rewind/accounts', 'POST', { username, password }))) {
            setUsername('');
            setPassword('');
          }
        }}
      >
        <label className="admin-label">Username<input className="admin-input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" autoCapitalize="none" required maxLength={40} /></label>
        <label className="admin-label">Password<input className="admin-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={6} /></label>
        <button type="submit" className="admin-btn admin-btn-primary">Add account</button>
      </form>
    </section>
  );
}
