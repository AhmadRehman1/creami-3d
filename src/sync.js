// Keeps the freezer, ratings and own pints the same on every device, through one file in a private GitHub repository of yours.
// Each device holds a full copy. Entries are merged one by one: the newest change wins, and deletions are remembered.
import { store, adopt, onSave, SHARED } from './store.js';

const API = 'https://api.github.com', REPO = 'creami-sync', FILE = 'pints.json', SLOT = 'creami3d-sync', OLD = 400 * 864e5;
export const KEY_LINK = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Creami sync', description: 'Lets Creami 3D read and write creami-sync', expires_in: 'none', contents: 'write' });
export const KEYS_LINK = 'https://github.com/settings/personal-access-tokens';
export const REPO_LINK = 'https://github.com/new?' + new URLSearchParams({ name: REPO, visibility: 'private' });

// ---------- merging
const text = (r) => JSON.stringify(Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1)))), usable = { freezer: (r) => r.at > 0, log: (r) => typeof r.name === 'string' && r.at > 0, custom: (r) => typeof r.name === 'string' && Array.isArray(r.base) && Array.isArray(r.mix_in) };
export function tidy(x) { // only well-formed entries get in
  const out = { v: 1, gone: {} }; for (const [k, id] of Object.entries(SHARED)) out[k] = (Array.isArray(x?.[k]) ? x[k] : []).filter((r) => r && /^[\w-]{1,40}$/.test(String(r[id])) && usable[k](r)).sort((a, b) => (String(a[id]) < String(b[id]) ? -1 : 1));
  for (const n of Object.keys(x?.gone || {}).sort()) if (x.gone[n] > 0) out.gone[n] = x.gone[n]; return out;
}
const newer = (o, r) => ((r.u || 0) > (o.u || 0) || ((r.u || 0) === (o.u || 0) && text(r) > text(o)) ? r : o);
function joinLog(o, r) { // the rating has its own clock, so eating the same pint on two devices can't wipe it
  const bare = ({ stars, rated, ...x }) => x, k = newer(bare(o), bare(r)), s = (r.rated || 0) - (o.rated || 0) || (r.stars || 0) - (o.stars || 0), w = s > 0 ? r : o; return { ...k, stars: w.stars || 0, ...(w.rated ? { rated: w.rated } : {}) };
}
export function merge(a, b, now = Date.now()) {
  a = tidy(a); b = tidy(b); const out = { gone: {} };
  for (const x of [a, b]) for (const n in x.gone) if (now - x.gone[n] < OLD) out.gone[n] = Math.max(out.gone[n] || 0, x.gone[n]);
  for (const [k, id] of Object.entries(SHARED)) {
    const m = new Map(); for (const r of [...a[k], ...b[k]]) { const n = String(r[id]), o = m.get(n); m.set(n, !o ? r : k === 'log' ? joinLog(o, r) : newer(o, r)); }
    out[k] = [...m.values()].filter((r) => { const g = out.gone[`${k}:${r[id]}`]; return !g || (k !== 'log' && g < (r.u || 0)); }); // a removed log entry stays removed
  }
  return tidy(out);
}
const copy = (x) => JSON.parse(JSON.stringify(x)); // the app edits its entries in place, so what was last seen online must never share them
const flat = (x) => JSON.stringify([...Object.keys(SHARED).map((k) => x[k].map(text)), x.gone]), same = (a, b) => flat(a) === flat(b);

// ---------- talking to GitHub
let cfg = null; try { cfg = JSON.parse(localStorage.getItem(SLOT)); } catch {}
const note = () => { try { cfg ? localStorage.setItem(SLOT, JSON.stringify(cfg)) : localStorage.removeItem(SLOT); } catch {} };
export const sync = { get on() { return !!cfg; }, get key() { return cfg?.key; }, state: 'idle', say: '', at: 0 };
let heard = () => {}, took = false, etag = '', sha, remote = null, busy = null, again = false, wait;
export const onSync = (f) => (heard = f);
class Stop extends Error {}
const set = (state, say = '', changed = false) => { sync.state = state; sync.say = say; heard(changed); };
async function call(path, o = {}, key = cfg.key) {
  const r = await fetch(API + path, { ...o, cache: 'no-store', headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...o.headers } });
  if (r.status === 401) throw new Stop('GitHub no longer accepts this key. Turn sync off, then set it up again with a new one.');
  if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) throw new Stop('GitHub asked for a pause. It will try again soon.');
  if (r.status >= 500) throw new Stop('GitHub is having trouble. It will try again soon.'); return r;
}
const pack = (x) => { const b = new TextEncoder().encode(JSON.stringify(x, null, 1)); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); };
const unpack = (t) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), (c) => c.charCodeAt(0))));

async function round() {
  const path = `/repos/${cfg.owner}/${REPO}/contents/${FILE}`;
  for (let n = 0; n < 6; n++) {
    const r = await call(path, etag ? { headers: { 'If-None-Match': etag } } : {});
    if (r.status === 200) { const j = await r.json(); let x; try { x = unpack(j.content); } catch { throw new Stop('The synced file is damaged, so nothing was changed. Undo the last change to pints.json on GitHub.'); } if (x.v > 1) throw new Stop('Another device has a newer version. Close and reopen this app to update it.'); remote = tidy(x); sha = j.sha; etag = r.headers.get('etag') || ''; }
    else if (r.status === 404) { const q = await call(`/repos/${cfg.owner}/${REPO}`); if (q.status !== 200) throw new Stop(`This key can’t see ${REPO} any more. Turn sync off, then set it up again.`); remote = sha = null; etag = ''; }
    else if (r.status !== 304) throw new Stop(`GitHub refused (${r.status}). It will try again soon.`);
    const mine = tidy(store), all = merge(mine, remote || {}); if (!same(mine, all)) { adopt(copy(all)); took = true; }
    if (remote && same(all, remote)) return;
    const w = await call(path, { method: 'PUT', body: JSON.stringify({ message: 'Update pints', content: pack(all), ...(sha ? { sha } : {}) }) });
    if (w.ok) { sha = (await w.json()).content.sha; remote = copy(all); etag = ''; if (same(tidy(store), all)) return; continue; } // changed again while sending
    if (w.status === 403 || w.status === 404) throw new Stop('This key can read but not save. Make a new one with Contents set to Read and write.');
    if (w.status !== 409 && w.status !== 422) throw new Stop(`GitHub refused (${w.status}). It will try again soon.`);
    etag = ''; await new Promise((ok) => setTimeout(ok, 150 + Math.random() * 400 * (n + 1))); // the other device got there first: look again
  }
  throw new Stop('Both devices are saving at once. It will try again soon.');
}
export function syncNow(quiet) {
  if (!cfg) return Promise.resolve(); if (busy) { again = true; return busy; } clearTimeout(wait); sync.state = 'busy'; if (!quiet) heard(false);
  return (busy = round()
    .then(() => { sync.at = Date.now(); set('idle', '', took); }, (e) => set(e instanceof Stop ? 'error' : 'offline', e instanceof Stop ? e.message : 'No connection. Changes are saved here and will sync later.', took))
    .finally(() => { took = false; busy = null; if (again) { again = false; syncNow(); } }));
}
export async function connect(key) { // returns what went wrong, or nothing
  key = key.trim(); if (!/^[\w-]{20,}$/.test(key)) return 'That doesn’t look like a GitHub key. It should start with github_pat_.';
  try {
    const me = await fetch(API + '/user', { cache: 'no-store', headers: { Authorization: `Bearer ${key}` } }); if (me.status === 401) return 'GitHub doesn’t recognise that key. Copy it again, all of it.'; if (!me.ok) return `GitHub refused (${me.status}). Try again in a minute.`;
    const owner = (await me.json()).login, q = await call(`/repos/${owner}/${REPO}`, {}, key); if (q.status !== 200) return `This key works, but it can’t see ${REPO} in the GitHub account ${owner}. Edit the key: under Repository access choose Only select repositories, then ${REPO}. Save it and connect again. The key itself stays the same.`;
    if ((await q.json()).private === false) return `${REPO} is public. Make it private on GitHub first, then connect.`;
    cfg = { key, owner }; note(); etag = ''; sha = remote = null; await syncNow(); return sync.state === 'error' ? ((cfg = null), note(), sync.say) : '';
  } catch (e) { return e instanceof Stop ? e.message : 'Couldn’t reach GitHub. Check your connection.'; }
}
export function disconnect() { cfg = null; note(); clearTimeout(wait); set('idle'); }

onSave(() => { if (!cfg) return; clearTimeout(wait); wait = setTimeout(syncNow, 900); });
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden ? sync.state !== 'idle' || (remote && !same(tidy(store), remote)) : true) syncNow(); }); // catch up on return, send anything unsent on leaving
  addEventListener('online', () => syncNow()); setInterval(() => { if (!document.hidden) syncNow(true); }, 25000);
}
