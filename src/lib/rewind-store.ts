import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import bcrypt from 'bcryptjs';
import { getDb } from './db';
import { deleteFromR2, presignUploadUrl, r2PublicUrl, uploadToR2 } from './r2';

/**
 * Storage for /secret: its text, media, accounts and saved photos.
 *
 * The text lives here and not in the repo, because the repo is public.
 *
 * Normally everything goes to the site's Turso database and R2 bucket.
 * With REWIND_DATABASE_URL set to a file: URL, both stay on this
 * computer instead: the database in that file and uploads next to it.
 */

const get = (k: string): string | undefined =>
  (import.meta.env as Record<string, string | undefined>)[k] ?? process.env[k];

const localUrl = (() => {
  const u = get('REWIND_DATABASE_URL');
  return u?.startsWith('file:') ? u : undefined;
})();
export const isLocal = localUrl !== undefined;
const localDir = localUrl ? path.resolve(path.dirname(localUrl.slice('file:'.length))) : '';

let ready: Promise<Client> | undefined;

function db(): Promise<Client> {
  ready ??= open().catch((e) => {
    ready = undefined; // let the next request try again
    throw e;
  });
  return ready;
}

async function open(): Promise<Client> {
  if (localUrl) await mkdir(path.join(localDir, 'media'), { recursive: true });
  const c = localUrl ? createClient({ url: `file:${path.join(localDir, path.basename(localUrl)).replaceAll('\\', '/')}` }) : getDb();
  await c.batch(
    [
      `CREATE TABLE IF NOT EXISTS rewind_content (id TEXT PRIMARY KEY, json TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
      `CREATE TABLE IF NOT EXISTS rewind_media (id TEXT PRIMARY KEY, slot TEXT NOT NULL, media_key TEXT NOT NULL, filename TEXT NOT NULL, sort_order INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
      `CREATE TABLE IF NOT EXISTS rewind_accounts (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`,
      `CREATE TABLE IF NOT EXISTS rewind_memories (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, media_key TEXT NOT NULL, taken_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS rewind_attempts (id TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL)`,
    ],
    'write',
  );
  if (localUrl) await seed(c);
  return c;
}

/** First run on this computer: load .rewind-local/seed.json. */
async function seed(c: Client): Promise<void> {
  if ((await c.execute('SELECT 1 FROM rewind_content LIMIT 1')).rows.length) return;
  const raw = await readFile(path.join(localDir, 'seed.json'), 'utf8').catch(() => null);
  if (!raw) return;
  const s = JSON.parse(raw) as { content: unknown; accounts: { username: string; password: string }[] };
  await c.execute({ sql: `INSERT INTO rewind_content (id, json) VALUES ('main', ?)`, args: [JSON.stringify(s.content)] });
  for (const a of s.accounts) {
    await c.execute({
      sql: 'INSERT OR IGNORE INTO rewind_accounts (id, username, password_hash) VALUES (?, ?, ?)',
      args: [crypto.randomUUID(), a.username, await bcrypt.hash(a.password, 10)],
    });
  }
}

// ---------- Text ----------

export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

export async function readContent(): Promise<Json | null> {
  const r = await (await db()).execute(`SELECT json FROM rewind_content WHERE id = 'main'`);
  return r.rows[0] ? (JSON.parse(String(r.rows[0].json)) as Json) : null;
}

/** Replaces existing text or number values. It can't change the structure. */
export async function editContent(edits: { path: (string | number)[]; value: string | number }[]): Promise<void> {
  const content = await readContent();
  if (!content) throw new Error('There is no content to edit yet.');
  for (const { path: p, value } of edits) {
    let node: Json | undefined = content;
    for (const k of p.slice(0, -1)) {
      node = node !== null && typeof node === 'object' && Object.hasOwn(node, k) ? (node as Record<string | number, Json>)[k] : undefined;
    }
    const key = p[p.length - 1];
    if (node === null || typeof node !== 'object' || !Object.hasOwn(node, key)) throw new Error('That field no longer exists. Reload the page.');
    const parent = node as Record<string | number, Json>;
    if (typeof parent[key] !== typeof value) throw new Error('Wrong type of value for that field.');
    parent[key] = value;
  }
  await (await db()).execute({
    sql: `UPDATE rewind_content SET json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'main'`,
    args: [JSON.stringify(content)],
  });
}

// ---------- Media ----------

export interface Media {
  id: string;
  slot: string;
  key: string;
  filename: string;
  url: string;
}

const PREFIX = 'rewind/';
export const isMediaKey = (k: string) => /^rewind\/[a-z0-9-]+\/[a-z0-9-]+\.[a-z0-9]{2,5}$/.test(k);
const localFile = (key: string) => path.join(localDir, 'media', key.slice(PREFIX.length).replace('/', '__'));

/** The random id is what keeps these links unguessable in a public bucket. */
export function newMediaKey(folder: string, ext: string): string {
  return `${PREFIX}${folder}/${crypto.randomUUID()}.${ext}`;
}

export const mediaUrl = (key: string) => (isLocal ? `/api/rewind/file?key=${encodeURIComponent(key)}` : r2PublicUrl(key));

export async function uploadTarget(key: string, contentType: string): Promise<string> {
  return isLocal ? mediaUrl(key) : (await presignUploadUrl(key, contentType)).url;
}

export async function putMedia(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  if (isLocal) await writeFile(localFile(key), bytes);
  else await uploadToR2(key, bytes, contentType);
}

export const readLocalMedia = (key: string) => readFile(localFile(key));

async function dropMedia(key: string): Promise<void> {
  if (isLocal) await rm(localFile(key), { force: true });
  else await deleteFromR2(key);
}

export async function listMedia(): Promise<Media[]> {
  const r = await (await db()).execute('SELECT * FROM rewind_media ORDER BY slot, sort_order');
  return r.rows.map((m) => ({
    id: String(m.id),
    slot: String(m.slot),
    key: String(m.media_key),
    filename: String(m.filename),
    url: mediaUrl(String(m.media_key)),
  }));
}

export async function addMedia(slot: string, key: string, filename: string): Promise<void> {
  await (await db()).execute({
    sql: `INSERT INTO rewind_media (id, slot, media_key, filename, sort_order)
          VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM rewind_media WHERE slot = ?))`,
    args: [crypto.randomUUID(), slot, key, filename, slot],
  });
}

/** Swaps a file with the one before it in its slot. */
export async function moveMediaEarlier(id: string): Promise<void> {
  const list = await listMedia();
  const m = list.find((x) => x.id === id);
  if (!m) return;
  const peers = list.filter((x) => x.slot === m.slot);
  const i = peers.indexOf(m);
  if (i < 1) return;
  [peers[i - 1], peers[i]] = [peers[i], peers[i - 1]];
  await (await db()).batch(
    peers.map((p, n) => ({ sql: 'UPDATE rewind_media SET sort_order = ? WHERE id = ?', args: [n + 1, p.id] })),
    'write',
  );
}

export async function removeMedia(id: string): Promise<void> {
  const m = (await listMedia()).find((x) => x.id === id);
  if (!m) return;
  await (await db()).execute({ sql: 'DELETE FROM rewind_media WHERE id = ?', args: [id] });
  await dropMedia(m.key);
}

// ---------- Accounts ----------

export interface Account {
  id: string;
  username: string;
}

export async function listAccounts(): Promise<(Account & { photos: string[] })[]> {
  const c = await db();
  const [a, m] = await Promise.all([
    c.execute('SELECT id, username FROM rewind_accounts ORDER BY created_at, username'),
    c.execute('SELECT account_id, media_key FROM rewind_memories ORDER BY taken_at DESC'),
  ]);
  return a.rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    photos: m.rows.filter((x) => x.account_id === r.id).map((x) => mediaUrl(String(x.media_key))),
  }));
}

export async function getAccount(id: string): Promise<Account | null> {
  const r = await (await db()).execute({ sql: 'SELECT id, username FROM rewind_accounts WHERE id = ?', args: [id] });
  return r.rows[0] ? { id: String(r.rows[0].id), username: String(r.rows[0].username) } : null;
}

export async function addAccount(username: string, password: string): Promise<void> {
  const c = await db();
  if ((await c.execute({ sql: 'SELECT 1 FROM rewind_accounts WHERE username = ?', args: [username] })).rows.length) {
    throw new Error('That username is taken.');
  }
  await c.execute({
    sql: 'INSERT INTO rewind_accounts (id, username, password_hash) VALUES (?, ?, ?)',
    args: [crypto.randomUUID(), username, await bcrypt.hash(password, 10)],
  });
}

export async function removeAccount(id: string): Promise<void> {
  const c = await db();
  const photos = await c.execute({ sql: 'SELECT media_key FROM rewind_memories WHERE account_id = ?', args: [id] });
  await c.batch(
    [
      { sql: 'DELETE FROM rewind_memories WHERE account_id = ?', args: [id] },
      { sql: 'DELETE FROM rewind_accounts WHERE id = ?', args: [id] },
    ],
    'write',
  );
  for (const p of photos.rows) await dropMedia(String(p.media_key));
}

// Compared against when the username is unknown, so both cases take as long.
const DUMMY = bcrypt.hashSync('no such account', 10);

export async function checkAccount(username: string, password: string): Promise<Account | null> {
  const r = await (await db()).execute({ sql: 'SELECT * FROM rewind_accounts WHERE username = ?', args: [username] });
  const row = r.rows[0];
  const ok = await bcrypt.compare(password, row ? String(row.password_hash) : DUMMY);
  return row && ok ? { id: String(row.id), username: String(row.username) } : null;
}

// ---------- Failed sign-ins ----------

/** Counted in the database, so the limit holds across every server. */
export async function failuresFor(id: string): Promise<number> {
  const r = await (await db()).execute({ sql: 'SELECT count FROM rewind_attempts WHERE id = ? AND reset_at > ?', args: [id, Date.now()] });
  return Number(r.rows[0]?.count ?? 0);
}

export async function addFailure(id: string, windowMs: number): Promise<void> {
  const now = Date.now();
  await (await db()).batch(
    [
      { sql: 'DELETE FROM rewind_attempts WHERE reset_at <= ?', args: [now] },
      { sql: 'INSERT INTO rewind_attempts (id, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(id) DO UPDATE SET count = count + 1', args: [id, now + windowMs] },
    ],
    'write',
  );
}

export async function clearFailures(ids: string[]): Promise<void> {
  await (await db()).batch(ids.map((id) => ({ sql: 'DELETE FROM rewind_attempts WHERE id = ?', args: [id] })), 'write');
}

// ---------- The photo taken at the end ----------

export interface Memory {
  src: string;
  takenAt: string;
}

/** Retakes are added, never overwritten. The newest one is shown. */
export async function saveMemory(accountId: string, jpeg: Uint8Array): Promise<Memory> {
  const key = newMediaKey('memories', 'jpg');
  const takenAt = new Date().toISOString();
  await putMedia(key, jpeg, 'image/jpeg');
  await (await db()).execute({
    sql: 'INSERT INTO rewind_memories (id, account_id, media_key, taken_at) VALUES (?, ?, ?, ?)',
    args: [crypto.randomUUID(), accountId, key, takenAt],
  });
  return { src: mediaUrl(key), takenAt };
}

/** The newest photo itself, for saving to a phone. */
export async function latestMemoryFile(accountId: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const r = await (await db()).execute({
    sql: 'SELECT media_key FROM rewind_memories WHERE account_id = ? ORDER BY taken_at DESC LIMIT 1',
    args: [accountId],
  });
  if (!r.rows[0]) return null;
  const key = String(r.rows[0].media_key);
  if (isLocal) return new Uint8Array(await readLocalMedia(key));
  const res = await fetch(mediaUrl(key));
  if (!res.ok) throw new Error(`Photo storage answered ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function latestMemory(accountId: string): Promise<Memory | null> {
  const r = await (await db()).execute({
    sql: 'SELECT media_key, taken_at FROM rewind_memories WHERE account_id = ? ORDER BY taken_at DESC LIMIT 1',
    args: [accountId],
  });
  const row = r.rows[0];
  return row ? { src: mediaUrl(String(row.media_key)), takenAt: String(row.taken_at) } : null;
}
