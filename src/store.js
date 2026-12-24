// Everything you save stays in this browser, on this device, and in your own sync store if you turn syncing on.
const KEY = 'creami3d', DEF = { pantry: ['milk', 'whey', 'syrup', 'pb', 'yoghurt', 'xanthan', 'berries', 'raspberries', 'salt'], custom: [], freezer: [], log: [], week: null, target: null, gone: {} };
let s; try { s = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { s = { ...DEF }; }
export const store = s;
export const SHARED = { freezer: 'id', log: 'id', custom: 'number' }; // what syncs, and what each entry is known by
const plain = ({ u, ...r }) => JSON.stringify(r), look = () => Object.fromEntries(Object.entries(SHARED).map(([k, id]) => [k, new Map(s[k].map((r) => [String(r[id]), plain(r)]))]));
let seen = look(), tell = () => {};
export const onSave = (f) => (tell = f);
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } };
export function save() { // note when each entry last changed, and which were deleted, so two devices can be merged
  const now = Date.now(); let moved = false;
  for (const [k, id] of Object.entries(SHARED)) {
    const here = new Set(); for (const r of s[k]) { const n = String(r[id]); here.add(n); if (seen[k].get(n) !== plain(r)) { r.u = Math.max(now, (r.u || 0) + 1); moved = true; } }
    for (const n of seen[k].keys()) if (!here.has(n)) { s.gone[`${k}:${n}`] = now; moved = true; }
  }
  seen = look(); const ok = write(); if (moved) tell(); return ok;
}
export function adopt(x) { // take in a merged copy, keeping the very same objects where nothing changed
  for (const [k, id] of Object.entries(SHARED)) { const old = new Map(s[k].map((r) => [String(r[id]), r])); s[k] = x[k].map((r) => { const o = old.get(String(r[id])); return o && JSON.stringify(o) === JSON.stringify(r) ? o : r; }); }
  s.gone = x.gone; seen = look(); return write();
}
export const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36);
