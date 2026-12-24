// Turning the phone or iPad changes the layout, and with it which part of the page scrolls. So remember what's at the top of
// the text, and put the same thing back at the top afterwards. Turning back again returns to exactly where you were.
const $ = (id) => document.getElementById(id), rect = (e) => e.getBoundingClientRect(), wide = () => document.documentElement.clientWidth;
const COLS = ['menu', 'recipe'], FIELD = 'textarea, input:not([type=checkbox], [type=range])';

export function keepPlace({ stacked, busy }) { // stacked: the whole page scrolls. Otherwise each column scrolls by itself
  let spot = null, width = wide(), kept = null, turning = false, last = 'recipe', due = 0, timers = [];
  const scroller = (id) => (id === 'menu' ? document.querySelector('#menu .scroll, #menu > .list') : $('recipe'));
  const lineOf = (id) => (stacked.matches ? rect($('nav')).bottom : rect(scroller(id) || $(id)).top); // where reading starts: under the tabs, or at the top of the column
  const now = () => ({ page: scrollY, menu: scroller('menu')?.scrollTop || 0, recipe: $('recipe').scrollTop });

  function reading(id) { // the thing at the top of a column: the way down to it, and how far through it you are
    const root = $(id), line = lineOf(id), b = rect(root), f = document.activeElement; if (!b.height) return null;
    if (f?.matches(FIELD) && root.contains(f) && rect(f).bottom > line && rect(f).top < innerHeight - 20) { // typing: keep the box near the top, clear of the keyboard
      const way = []; for (let e = f; e !== root; e = e.parentElement) way.unshift([...e.parentElement.children].indexOf(e));
      return { way, part: 0, gap: Math.max(0, Math.min(40, rect(f).top - line)), field: true };
    }
    if ((stacked.matches && b.top >= line) || b.bottom <= line + 1) return null; // not reached yet, or already past
    if (!stacked.matches && scroller(id)?.scrollTop <= 2) return null; // at its top
    const way = []; let e = root;
    for (;;) { const i = [...e.children].findIndex((c) => { const r = rect(c); return r.height && r.bottom > line + 4; }), c = e.children[i]; if (!c || getComputedStyle(c).display === 'inline') break; way.push(i); e = c; }
    const r = rect(e), into = line - r.top; return { way, part: into > 0 ? into / r.height : 0, gap: into > 0 ? 0 : Math.min(24, -into) };
  }
  const later = () => { due ||= setTimeout(note, 100); };
  function note() { // keep this up to date all the time: once the screen has turned, it's too late to measure
    due = 0; if (busy()) return (spot = null); if (Math.abs(wide() - width) > 30) return turn(); if (turning) return put(); // the browser moved the page itself while turning
    width = wide(); const at = now(); if (kept && Object.keys(at).every((k) => Math.abs(at[k] - kept[k]) < 2)) return; kept = null; // still where the turn left it
    const cols = Object.fromEntries(COLS.map((id) => [id, reading(id)])); if (!$(last).offsetHeight) last = COLS.find((id) => id !== last);
    spot = { width, at, cols, main: COLS.find((id) => cols[id]?.field) || (stacked.matches && !cols[last] ? COLS.find((id) => cols[id]) : last) };
  }
  function shift(id) { // how far the column has to move to put you back
    const c = spot.cols[id]; if (!c) return -1e6; let e = $(id); for (const i of c.way) { if (!e.children[i]) break; e = e.children[i]; }
    const r = rect(e); return r.top + r.height * c.part - c.gap - lineOf(id);
  }
  function put() {
    if (!spot) return;
    const back = spot.width === wide(), top = { left: 0, behavior: 'instant' };
    if (stacked.matches) scrollTo({ ...top, top: Math.max(0, back ? spot.at.page : scrollY + shift(spot.main)) });
    else for (const id of COLS) { const s = scroller(id); if (s) s.scrollTop = back ? spot.at[id] : s.scrollTop + shift(id); }
    kept = now();
  }
  function turn() { // phones finish turning in stages and can move the page as they do, so hold the place until it settles
    width = wide(); timers.forEach(clearTimeout); if (busy() || !spot) { spot = null; return later(); }
    turning = true; put(); timers = [60, 200, 450, 800].map((t) => setTimeout(put, t)); timers.push(setTimeout(() => { put(); turning = false; }, 1200));
  }
  const letGo = (e) => { if (turning) { turning = false; timers.forEach(clearTimeout); kept = now(); } const col = e.target.closest?.('#menu, #recipe'); if (col) last = col.id; }; // you've touched it, so it's yours to move

  addEventListener('resize', () => { if (wide() !== width) turn(); });
  addEventListener('scroll', () => (turning ? note() : later()), { capture: true, passive: true });
  for (const k of ['pointerdown', 'wheel', 'keydown']) addEventListener(k, letGo, { capture: true, passive: true });
  addEventListener('click', (e) => { if (e.target.closest?.('[data-act=pick]')) last = 'recipe'; kept = null; later(); }, true); // picking a pint is asking to read about it
  addEventListener('focusin', () => { kept = null; later(); });
  const watch = new MutationObserver(later); for (const id of COLS) watch.observe($(id), { childList: true, subtree: true });
}
