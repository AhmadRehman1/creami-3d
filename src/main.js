import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { amountText, TUB_ML } from './timeline.js';
import { info, mixColour, linCss, volume, totals, make, backdrop, CAT } from './ingredients.js';
import { Stage, makeEnv } from './stage.js';
import { Board, Crystals, Macros, Parts, PARTS, MACRO } from './explore.js';
import { parseRecipe, asRecipe } from './parse.js';
import { store, save, uid } from './store.js';
import { keepPlace } from './place.js';
import { sync, syncNow, connect, disconnect, onSync, KEY_LINK, KEYS_LINK, REPO_LINK } from './sync.js';

const $ = (id) => document.getElementById(id), { clamp } = THREE.MathUtils;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let data;
try { const res = await fetch('creami-data.json'); if (!res.ok) throw 0; data = await res.json(); }
catch { $('error').hidden = false; $('error').textContent = location.protocol === 'https:' ? 'Could not load the recipes. Check your signal, then close the app and open it again.' : 'Could not load creami-data.json. Open this page with start.bat rather than double-clicking index.html.'; throw new Error('no data'); }
await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 40px Bricolage`))).catch(() => {});

const all = () => [...data.recipes, ...store.custom], find = (n) => all().find((r) => String(r.number) === String(n));
const keep = () => { if (!save()) toast('Could not save. Your browser is blocking storage.'); };

// ---------- renderer
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping;
const env = makeEnv(renderer), camera = new THREE.PerspectiveCamera(30, 1, 1, 900);
const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.minDistance = 14; controls.maxDistance = 320; controls.maxPolarAngle = Math.PI / 2 - 0.03;
let follow = true, dirty = 3; const wake = (n = 3) => (dirty = Math.max(dirty, n));
const camBack = () => { follow = true; $('follow').hidden = true; wake(); }, turned = () => { follow = false; $('follow').hidden = !filmy(); };
controls.addEventListener('start', () => press || turned()); controls.addEventListener('change', () => wake()); // with nothing held down, 'start' is the scroll wheel
// A tap must not stop the camera following, and on a phone swiping up or down on the picture scrolls the page. So the view holds still until a drag is clearly meant to turn it.
canvas.style.touchAction = ''; let press = null; // OrbitControls sets this to none; style.css decides instead
const turning = () => { if (!press.go) { press.go = true; turned(); } }, hold = () => { if (!press || press.go || follow) return; camera.position.copy(press.pos); controls.target.copy(press.at); camera.lookAt(press.at); controls._sphericalDelta.set(0, 0, 0); };
canvas.addEventListener('pointerdown', (e) => { if (press) { press.n++; return turning(); } press = { n: 1, x: e.clientX, y: e.clientY, page: e.pointerType === 'touch' && stacked.matches, pos: camera.position.clone(), at: controls.target.clone() }; }, true);
canvas.addEventListener('pointermove', (e) => { if (!press || press.go) return; const x = Math.abs(e.clientX - press.x), y = Math.abs(e.clientY - press.y); if (press.page ? x > 8 && x > y : Math.hypot(x, y) > 4) turning(); });
for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { hold(); press = null; });
addEventListener('wheel', (e) => { if (e.target === canvas && stacked.matches && !e.ctrlKey) e.stopPropagation(); }, { capture: true, passive: true }); // there the wheel scrolls the page; pinching still zooms

const A = new Stage(env); let B = null; const made = {}, lazy = (k, C) => (made[k] ||= new C(env));
const stacked = matchMedia('(max-width: 900px), (max-height: 520px), (max-width: 1099px) and (orientation: portrait)'), touch = matchMedia('(pointer: coarse)').matches; // the same test is in style.css
let view = 'pints', learn = 'wrong', recipe, pair = null, T = 0, playing = !still, speed = 1, loop = null, backCss = '', wide = true;
const filmy = () => view === 'pints' || (view === 'learn' && learn === 'wrong');
const scene3d = () => ({ kitchen: () => lazy('board', Board), freezer: () => lazy('board', Board), week: () => lazy('board', Board), learn: () => ({ crystals: () => lazy('crystals', Crystals), macros: () => lazy('macros', Macros), machine: () => lazy('machine', Parts) })[learn]?.() })[view]?.();

function choose(r, go = true) { recipe = r; A.load(r); if (pair) B.load(pair.r || r, pair.fault); T = 0; if (go) playing = !still; history.replaceState(0, '', '#' + r.number); stagesBar(); wake(); }
function setPair(p) { pair = p; if (p) { B ||= new Stage(env); B.load(p.r || recipe, p.fault); } document.body.classList.toggle('pair', !!p); wake(); resize(); }
const twin = (t) => { const a = A.film, b = B.film; let i = a.stages.findLastIndex((s) => s.t <= t); i = Math.max(0, i); const a1 = a.stages[i + 1]?.t ?? a.dur, b1 = b.stages[i + 1]?.t ?? b.dur; return i === a.stages.length - 1 ? Math.min(b.dur, b.stages[i].t + (t - a.stages[i].t)) : b.stages[i].t + ((t - a.stages[i].t) / (a1 - a.stages[i].t)) * (b1 - b.stages[i].t); };

// ---------- drawing
function fitTo(cam, w, h) { const k = clamp(0.98 / (w / h), 1, 3.2) ** 0.9 * (cooking() && wide ? 1.5 : 1), t = new THREE.Vector3(cam[3], cam[4], cam[5]); controls.target.copy(t); camera.position.set(cam[0], cam[1], cam[2]).sub(t).multiplyScalar(k).add(t); camera.lookAt(t); }
const cooking = () => !$('cook').hidden;
function region() { const w = canvas.clientWidth, h = canvas.clientHeight; wide = !stacked.matches; return { w, h, uw: wide && !cooking() ? w - (pair ? 380 : 690) : w, uh: cooking() && wide ? h * 0.56 : wide ? h - 110 : h }; }
function draw() {
  const { w, h, uw, uh } = region(), s3 = scene3d(); renderer.setScissorTest(false);
  let bg;
  if (s3) { if (follow) fitTo(s3.cam, uw, uh); camera.aspect = w / h; if (wide) camera.setViewOffset(w, h, 30, 6, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.setViewport(0, 0, w, h); renderer.render(s3.scene, camera); bg = linCss([s3.scene.background.r, s3.scene.background.g, s3.scene.background.b]); labels(s3.labels, w, h); }
  else {
    const t = view === 'build' ? A.film.doneT + 0.85 : T, a = A.pose(t, { cutaway: true }); bg = linCss(a.bg);
    if (pair && filmy()) {
      const b = B.pose(twin(T)), half = Math.max(80, uw / 2), hh = wide ? h : h; camera.clearViewOffset(); if (follow) fitTo(a.cam, half, uh); camera.aspect = half / hh; if (wide) camera.setViewOffset(half, hh, 0, 24, half, hh); camera.updateProjectionMatrix(); renderer.setScissorTest(true);
      const bw = wide ? w - half : half; renderer.setClearColor(0x000000); renderer.setViewport(0, 0, half, hh); renderer.setScissor(0, 0, half - 2, hh); renderer.render(A.scene, camera);
      renderer.setScissor(half + 2, 0, bw, hh); if (wide) camera.setViewOffset(half, hh, 0, 24, bw, hh); camera.updateProjectionMatrix(); renderer.setViewport(half, 0, bw, hh); renderer.render(B.scene, camera); bg = linCss(b.bg); renderer.setScissorTest(false); tags(half);
    } else { if (follow) fitTo(a.cam, uw, uh); camera.aspect = w / h; if (cooking() && wide) camera.setViewOffset(w, h, 0, h * 0.2, w, h); else if (wide) camera.setViewOffset(w, h, 30, 12, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.setViewport(0, 0, w, h); renderer.render(A.scene, camera); $('labels').replaceChildren(); lab = null; }
    setNoise(playing ? a.noise : 0, a.load);
  }
  if (bg !== backCss) { document.documentElement.style.setProperty('--back', backCss = bg); tint.content = bg; }
}
const tint = document.querySelector('meta[name=theme-color]'); // colours the iPhone status bar to match
let lab = null; const pv = new THREE.Vector3();
function labels(list, w, h) {
  const fresh = lab !== list; if (fresh) { lab = list; $('labels').className = ''; $('labels').innerHTML = list.map((l, i) => l.act ? `<button data-act="${l.act}" data-k="${esc(l.k ?? '')}" data-i="${i}">${l.html}</button>` : `<span>${l.html}</span>`).join(''); }
  [...$('labels').children].forEach((e, i) => { const l = list[i]; if (!l) return; pv.copy(l.pos).project(camera); e.style.transform = `translate(${((pv.x + 1) / 2) * w}px, ${((1 - pv.y) / 2) * h}px) translate(-50%, -50%)`; e.classList.toggle('on', !!l.on); });
  if (view === 'learn') apart(); else if (fresh) shorten();
}
const boxes = (l) => l.map((e) => e.getBoundingClientRect()), clash = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > (stacked.matches ? 6 : 10) && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; // that much is only the blank edge of a label
function shorten() { // names that would cover each other are cut short, then left out: the list on the page has them all
  const box = $('labels'), end = box.getBoundingClientRect().bottom + 1;
  for (const c of ['', 'tight', 'bare']) { box.className = c; const b = boxes([...box.children]).filter((x) => x.width); if (b.every((x, i) => x.bottom <= end && !b.some((y, j) => j > i && clash(x, y)))) return; }
}
function apart() { const all = [...$('labels').children].sort((a, b) => b.classList.contains('on') - a.classList.contains('on')), b = boxes(all), kept = []; all.forEach((e, i) => { const hide = kept.some((k) => clash(b[k], b[i])); e.style.visibility = hide ? 'hidden' : ''; if (!hide) kept.push(i); }); } // the chosen part always keeps its name
function tags(half) { const key = `t${half}${recipe.number}${pair.fault || pair.r.number}`; if (lab === key) return; lab = key; $('labels').className = ''; $('labels').innerHTML = [pair.fault ? 'Made properly' : recipe.name, pair.label].map((s, i) => `<span class="tag" style="transform:translate(${half * i + half / 2}px, 88px) translate(-50%,-50%);max-width:${half - 16}px">${esc(s)}</span>`).join(''); }
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h) renderer.setSize(w, h, false); lab = null; wake(); }
new ResizeObserver(resize).observe(canvas);

// build mode: things tumbling into the pint as you add them
const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 16); bits.frustumCulled = false; bits.visible = false; A.scene.add(bits); let bitT = 9; const bm = new THREE.Matrix4();
function tumble(id) { bits.material.color.set(info({ id }).col); bitT = 0; bits.visible = !still; }
function tumbling(dt) { bitT += dt; for (let i = 0; i < 16; i++) { const t = bitT - i * 0.03, y = 25 - 55 * t * t, on = t > 0 && y > 4 ? 1 : 1e-5; bm.makeScale(on, on, on).setPosition(Math.sin(i * 2.4) * 2.4, y, 28 + Math.cos(i * 2.4) * 2.4); bits.setMatrixAt(i, bm); } bits.instanceMatrix.needsUpdate = true; if (bitT > 1.4) bits.visible = false; }

// ---------- shared bits of interface
const dot = (r) => { const c = r.mix_in.map((i) => (info(i).cols || [])[2] || info(i).col); return `<span class="dot" style="background:${linCss(mixColour(r.base))}">${c.length ? [0, 1, 2].map((n) => `<i style="background:${c[n % c.length]}"></i>`).join('') : ''}</span>`; };
const btn = (act, text, k = '', cls = '') => `<button class="b ${cls}" data-act="${act}" data-k="${esc(k)}">${text}</button>`;
const options = (sel, blank) => (blank ? `<option value="">${blank}</option>` : '') + all().map((r) => `<option value="${r.number}" ${String(r.number) === String(sel) ? 'selected' : ''}>${esc(r.name)}</option>`).join('');
const toTop = () => stacked.matches && scrollTo(0, 0), picSeen = () => { const b = canvas.getBoundingClientRect(); return b.bottom - 52 > b.height / 2; };
const showPic = () => { if (stacked.matches && !cooking() && !picSeen()) scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); }; // after a tap that changes the picture
let toastT; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); }
const day0 = (d = new Date()) => { d = new Date(d); d.setHours(0, 0, 0, 0); return +d; };
const when = (ms) => new Date(ms).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
const need = (r) => [...r.base, ...r.mix_in].filter((i) => !i.optional && !store.pantry.includes(i.id)).map((i) => i.name).filter((v, i, a) => a.indexOf(v) === i);
const short = (n) => n.replace('MyProtein ', '').replace(' (unsweetened)', '');

// ---------- Pints
const hasId = (r, ids) => [...r.base, ...r.mix_in].some((i) => ids.includes(i.id));
const FILTER = { all: ['all pints', () => 1], fresh: ['the new ones', (r) => r.added], can: ['what I can make', (r) => !need(r).length], cocoa: ['chocolate', (r) => hasId(r, ['cocoa', 'darkchoc'])], fruit: ['fruit', (r) => hasId(r, ['raspberries', 'berries', 'strawberries', 'blueberries', 'mango', 'banana', 'lemonjuice', 'orangezest'])], pb: ['peanut butter', (r) => hasId(r, ['pb'])], mix: ['with mix-ins', (r) => r.mix_in.length], noopt: ['no optional extras', (r) => ![...r.base, ...r.mix_in].some((i) => i.optional)], mine: ['my own pints', (r) => r.custom], rated: ['ones I rated 4 or 5', (r) => store.log.some((l) => l.recipe == r.number && l.stars >= 4)] };
let fil = 'all', sort = 'number';
const listed = () => all().filter(FILTER[fil][1]).sort((a, b) => (sort === 'number' ? 0 : sort === 'kcal' ? a.kcal - b.kcal : b[sort] - a[sort]));
function pintsLeft() {
  const rs = listed();
  $('menu').innerHTML = `<div class="menu-head"><h2>${rs.length} pint${rs.length === 1 ? '' : 's'}</h2><label>Show <select data-change="filter">${Object.entries(FILTER).map(([k, [n]]) => `<option value="${k}" ${k === fil ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <label>Sort <select data-change="sort">${[['number', 'by number'], ['protein_g', 'most protein'], ['kcal', 'fewest calories']].map(([k, n]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${btn('random', 'Random pint')}</div>
  <ol class="list">${rs.map((r) => `<li><button data-act="pick" data-k="${r.number}" aria-current="${r === recipe}">${dot(r)}<span>${esc(r.name)}</span></button></li>`).join('') || '<li class="fine">Nothing matches. Tick more things in My kitchen, or show all pints.</li>'}</ol>`;
}
const macros = (r) => `<div class="macros"><div><b>${r.kcal}</b><span>kcal</span></div><div><b>${r.protein_g} g</b><span>protein</span></div>${r.carbs_g != null ? `<div><b>${r.carbs_g} g</b><span>carbs</span></div><div><b>${r.fat_g} g</b><span>fat</span></div>` : ''}</div>`;
const rows = (list, p) => `<ul class="ing">${list.map((i) => `<li data-row="${p}"><span>${esc(i.name)}${i.optional ? ' <small>optional</small>' : ''}</span><b>${esc(amountText(i))}</b></li>`).join('')}</ul>`;
function tips(r) {
  const out = [], mixG = r.mix_in.filter((i) => i.unit === 'g').reduce((s, i) => s + i.amount, 0), ml = Math.round(r.base.reduce((s, i) => s + volume(i), 0) / 5) * 5;
  if (r.notes) out.push(r.notes); if (ml > TUB_ML) out.push(`About ${ml - TUB_ML} ml too much for the tub. Leave that in the jug.`);
  if (/frozen yogh?urt if/i.test(r.notes || '')) out.push('Your NC300 has no Frozen Yogurt programme, so this uses Light Ice Cream.');
  if (mixG > 30) out.push(`Ninja's manual suggests about 30 g of mix-ins. This uses ${Math.round(mixG)} g, so check the lid still closes.`);
  out.push(r.mix_in.length ? 'The manual says not to Re-spin before Mix-in, so go straight from one to the other.' : 'Add 15 to 30 ml of milk before the Re-spin.');
  return `<div class="notes">${out.map((t) => `<p>${esc(t)}</p>`).join('')}<p class="fine">Base fills roughly ${ml} ml of the ${TUB_ML} ml tub.</p></div>`;
}
function pintsRight() {
  const r = recipe;
  if (pair) { const o = pair.r, line = (k, u) => `<tr><td>${r[k] ?? '–'}${r[k] != null ? u : ''}</td><td>${o[k] ?? '–'}${o[k] != null ? u : ''}</td></tr>`, ids = [...new Set([...r.base, ...r.mix_in, ...o.base, ...o.mix_in].map((i) => i.id))], amt = (x, id) => [...x.base, ...x.mix_in].filter((i) => i.id === id).map(amountText).join(' + ') || '–', nm = (id) => [...r.base, ...r.mix_in, ...o.base, ...o.mix_in].find((i) => i.id === id).name;
    $('recipe').innerHTML = `<h1 class="mid">Side by side</h1><div class="two"><label>Left<select data-change="left">${options(r.number)}</select></label><label>Right<select data-change="right">${options(o.number)}</select></label></div>
    <div class="macros two"><div><b>${r.kcal}</b><span>kcal</span></div><div><b>${o.kcal}</b><span>kcal</span></div><div><b>${r.protein_g} g</b><span>protein</span></div><div><b>${o.protein_g} g</b><span>protein</span></div></div>
    <table class="cmp"><tbody>${ids.map((id) => `<tr><th colspan="2">${esc(short(nm(id)))}</th></tr><tr><td>${amt(r, id)}</td><td>${amt(o, id)}</td></tr>`).join('')}</tbody></table>${btn('unpair', 'Back to one pint')}`; return; }
  const eaten = store.log.filter((l) => l.recipe == r.number && l.stars), avg = eaten.length ? eaten.reduce((s, l) => s + l.stars, 0) / eaten.length : 0;
  $('recipe').innerHTML = `<h1>${esc(r.name)}</h1>${macros(r)}<p class="fine">Whole pint, approximate.${r.custom ? (r.unknown?.length ? ` No nutrition data for ${esc(r.unknown.join(', '))}, so the real total is higher.` : ' Worked out from the ingredients.') : r.carbs_g != null ? '' : r.added ? ' Worked out from the ingredients.' : ' Your guide has no carbs or fat for this one.'}${avg ? ` You rate it ${avg.toFixed(1)} out of 5.` : ''}</p>
  <div class="acts">${btn('cook', 'Cook along', '', 'main')}${btn('compare', 'Compare')}${btn('freeze', 'Put in freezer')}${r.custom ? btn('edit', 'Edit') + btn('forget', 'Delete') : ''}</div>
  <h3>Base</h3>${rows(r.base, 'base')}${r.mix_in.length ? `<h3>Mix-in</h3>${rows(r.mix_in, 'mix')}` : ''}${tips(r)}`;
  bindRows();
}
function bindRows() { const li = [...$('recipe').querySelectorAll('.ing li')]; A.film.adds.filter((a) => a.row).forEach((a, i) => (a.li = li[i])); }

// ---------- Build
let draft = { name: '', base: [make('milk', 350), make('whey'), make('syrup'), make('xanthan')], mix_in: [] }, paste = false, pasted = null, editing = null;
const DRAFT = 'creami3d-draft', keepDraft = () => { try { localStorage.setItem(DRAFT, JSON.stringify({ draft, editing })); } catch {} };
try { const d = JSON.parse(localStorage.getItem(DRAFT)), ok = (l) => Array.isArray(l) && l.every((i) => i && typeof i.id === 'string' && typeof i.name === 'string' && i.amount > 0); if (d && ok(d.draft?.base) && ok(d.draft.mix_in)) { draft = { name: String(d.draft.name || ''), base: d.draft.base, mix_in: d.draft.mix_in }; editing = find(d.editing)?.custom ? d.editing : null; } } catch {}
const MIXABLE = (id) => info({ id }).look === 'pieces' || id === 'pb' || id.startsWith('x-');
function buildLeft() {
  const groups = [...new Set(Object.values(CAT).map((c) => c[6]))];
  $('menu').innerHTML = `<div class="menu-head"><h2>${editing ? `Editing ${esc(find(editing)?.name || 'your pint')}` : 'Build a pint'}</h2><div class="seg"><button data-act="paste" data-k="" aria-pressed="${!paste}">Ingredients</button><button data-act="paste" data-k="1" aria-pressed="${paste}">Paste a recipe</button></div></div>
  ${paste ? `<div class="scroll"><label class="fine" for="ptext">Any recipe, one ingredient per line or separated by commas. Start mix-ins with “Mix-in:”.</label><textarea id="ptext" rows="11" placeholder="Strawberry cheesecake&#10;200 g semi-skimmed milk&#10;150 g greek yoghurt&#10;1 scoop vanilla whey&#10;¼ tsp xanthan gum&#10;Mix-in: 80 g strawberries"></textarea><div class="acts">${btn('read', 'Use this recipe', '', 'main')}</div>${pasted ? `<div class="notes">${pasted.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}</div>`
  : `<div class="scroll"><p class="fine">${touch ? 'Tap one to add it to the pint.' : 'Drag one onto the pint, or click it.'}</p>${groups.map((g) => `<h3>${g}</h3><div class="chips">${Object.entries(CAT).filter(([, c]) => c[6] === g).map(([id, c]) => `<button class="chip" data-act="add" data-k="${id}"><i style="background:${info({ id }).col}"></i>${esc(short(c[0]).replace('Sugar-Free ', '').replace('All-Natural ', '').replace('Vanilla Impact ', 'Vanilla ').replace('0% ', '').replace(' or skyr', ''))}</button>`).join('')}</div>`).join('')}</div>`}`;
}
function buildSums() { // on their own so that changing an amount never redraws the button you're about to tap
  const r = asRecipe(draft, 'draft'), ml = Math.round(draft.base.reduce((s, i) => s + volume(i), 0)), over = ml > TUB_ML, xg = draft.base.filter((i) => i.id === 'xanthan').reduce((s, i) => s + i.amount, 0);
  const warn = []; if (over) warn.push(`Past MAX FILL by about ${ml - TUB_ML} ml.`); if (xg > 1) warn.push('Over 1 g of xanthan goes gummy.'); if (draft.base.length && !xg) warn.push('No xanthan, so expect it icier.'); if (r.unknown.length) warn.push(`No nutrition data for ${r.unknown.join(', ')}.`);
  $('sum').innerHTML = `${macros(r)}<div class="fill ${over ? 'over' : ''}"><i style="width:${Math.min(100, (ml / TUB_ML) * 100)}%"></i></div><p class="fine"><span class="${over ? 'too' : ''}">About ${ml} of ${TUB_ML} ml.</span> Calories and protein are estimates.</p>`;
  $('warn').innerHTML = warn.length ? `<div class="notes warn">${warn.map((w) => `<p>${esc(w)}</p>`).join('')}</div>` : '';
}
const shown = (i) => +(+i.amount).toFixed(2);
function buildRight() {
  const row = (i, w, n) => `<li><span>${esc(short(i.name))}</span><div class="step"><button data-act="less" data-k="${w}:${n}" aria-label="Less ${esc(i.name)}">−</button><input data-change="amt" data-k="${w}:${n}" value="${shown(i)}" inputmode="decimal" aria-label="${esc(i.name)} amount"><em>${i.unit}</em><button data-act="more" data-k="${w}:${n}" aria-label="More ${esc(i.name)}">+</button>${MIXABLE(i.id) ? `<button class="swap" data-act="swap" data-k="${w}:${n}">${w === 'base' ? 'To mix-in' : 'To base'}</button>` : ''}<button class="swap" data-act="drop" data-k="${w}:${n}">Remove</button></div></li>`;
  $('recipe').innerHTML = `<input id="dname" data-change="name" value="${esc(draft.name)}" placeholder="Name your pint" aria-label="Pint name" maxlength="60"><div id="sum"></div><div class="acts">${btn('animate', editing ? 'Save changes' : 'Watch it being made', '', 'main')}${btn('clear', 'Clear')}</div>
  <h3>Base</h3><ul class="ing edit">${draft.base.map((i, n) => row(i, 'base', n)).join('') || '<li class="fine">Empty. Start with a milk or yoghurt.</li>'}</ul>${draft.mix_in.length ? `<h3>Mix-in</h3><ul class="ing edit">${draft.mix_in.map((i, n) => row(i, 'mix_in', n)).join('')}</ul>` : ''}<div id="warn"></div>`; buildSums();
}
function redraft(id, rows = true) { A.load(asRecipe(draft, 'draft')); if (id) tumble(id); if (rows) buildRight(); else buildSums(); keepDraft(); wake(4); }
function setAmount(k, n, id) { const [l, at] = slot(k); l[at].amount = +n.toFixed(2); const box = document.querySelector(`[data-change=amt][data-k="${k}"]`); if (box) box.value = shown(l[at]); redraft(id, false); }
function addTo(id) { const w = CAT[id][6] === 'Treats' ? 'mix_in' : 'base', old = draft[w].find((i) => i.id === id); if (old) old.amount = +(old.amount + CAT[id][5]).toFixed(2); else draft[w].push(make(id)); redraft(id); if (stacked.matches && !picSeen()) toast(`${short(CAT[id][0])}: ${amountText(draft[w].find((i) => i.id === id))}`); }
const slot = (k) => { const [w, n] = k.split(':'); return [draft[w], +n, w]; };

// ---------- My kitchen
function kitchenLeft() {
  const groups = [...new Set(Object.values(CAT).map((c) => c[6]))];
  $('menu').innerHTML = `<div class="menu-head"><h2>What’s in your kitchen?</h2></div><div class="scroll">${groups.map((g) => `<h3>${g}</h3>${Object.entries(CAT).filter(([, c]) => c[6] === g).map(([id, c]) => `<label class="tick"><input type="checkbox" data-change="have" data-k="${id}" ${store.pantry.includes(id) ? 'checked' : ''}><span>${esc(short(c[0]))}</span></label>`).join('')}`).join('')}</div>`;
}
function kitchenRight() {
  const rs = all(), can = rs.filter((r) => !need(r).length), near = rs.filter((r) => need(r).length === 1);
  $('recipe').innerHTML = `<h1 class="mid">You can make ${can.length} pint${can.length === 1 ? '' : 's'}</h1><ol class="list">${can.map((r) => `<li><button data-act="open" data-k="${r.number}">${dot(r)}<span>${esc(r.name)}</span></button></li>`).join('')}</ol>
  ${near.length ? `<h3>One thing away</h3><ol class="list">${near.map((r) => `<li><button data-act="open" data-k="${r.number}">${dot(r)}<span>${esc(r.name)}<small>needs ${esc(short(need(r)[0]).toLowerCase())}</small></span></button></li>`).join('')}</ol>` : ''}`;
  lazy('board', Board).set(can.slice(0, 30).map((r) => ({ recipe: r, label: esc(r.name), act: 'open', k: r.number })), can.length > 12 ? 6 : 4, '#9ccbe8'); lab = null; follow = true; wake();
}

// ---------- Learn
const WRONG = [['icy', 'Skipped the xanthan', /icy/i], ['powdery', 'Stopped after one spin', /powdery/i], ['gummy', 'Guessed the xanthan and used 2 g', /gummy/i], ['soupy', 'Re-spun it four times', /soupy/i], ['rock', 'Overfilled it and froze it on a slope', /rock/i]];
let wrong = 'icy', crystalH = 24;
function learnLeft() {
  $('menu').innerHTML = `<div class="menu-head"><h2>Learn</h2></div><ol class="list plain">${[['wrong', 'What went wrong?'], ['crystals', 'Ice crystals up close'], ['macros', 'Macros as blocks'], ['machine', 'Inside the machine']].map(([k, n]) => `<li><button data-act="learn" data-k="${k}" aria-current="${k === learn}"><span>${n}</span></button></li>`).join('')}</ol>`;
}
function learnRight() {
  const el = $('recipe');
  if (learn === 'wrong') { const w = WRONG.find((x) => x[0] === wrong), t = data.troubleshooting.find((x) => w[2].test(x.Problem));
    el.innerHTML = `<h1 class="mid">What went wrong?</h1><p class="fine">Pick a mistake and compare it with the same pint made properly.</p><ol class="list plain">${WRONG.map(([k, n]) => `<li><button data-act="wrong" data-k="${k}" aria-current="${k === wrong}"><span>${n}</span></button></li>`).join('')}</ol><h2>${esc(t.Problem)}</h2><div class="notes"><p><b>Why:</b> ${esc(t['Likely cause'])}.</p><p><b>Fix:</b> ${esc(t.Fix)}</p></div><label class="pickr">Pint <select data-change="left">${options(recipe.number)}</select></label><div class="acts">${btn('learn', 'Ice crystals', 'crystals')}${btn('learn', 'Macros', 'macros')}${btn('learn', 'The machine', 'machine')}</div>`; }
  if (learn === 'crystals') el.innerHTML = `<h1 class="mid">Why xanthan matters</h1><label class="slide"><span id="hrs">${crystalH} hours in the freezer</span><input type="range" min="0" max="24" step="0.5" value="${crystalH}" data-input="hours"></label><div class="notes"><p>Water freezes into lots of tiny crystals first. Then the small ones melt and refreeze onto the big ones, so a few crystals keep growing. Big crystals are what you feel as icy.</p><p>Xanthan (the orange strands) thickens the water between them. It can’t move about as easily, so the crystals stay small and the pint feels smooth.</p><p>Your tongue starts to notice crystals at roughly 0.05 mm. That’s also why 0.5 to 0.7 g is enough: over 1 g goes gummy.</p><p class="fine">An illustration of the idea, not a measurement.</p></div>`;
  if (learn === 'macros') { const r = recipe, kn = r.carbs_g != null; el.innerHTML = `<h1 class="mid">${esc(r.name)}</h1>${macros(r)}<p class="fine">One block is one gram.</p><div class="key">${[['protein', r.protein_g], ...(kn ? [['carbs', r.carbs_g], ['fat', r.fat_g]] : [])].map(([k, n]) => `<p><i style="background:${MACRO[k]}"></i>${n} g ${k}</p>`).join('')}</div>${kn ? '' : '<p class="notes">Only protein is stacked, because carbs and fat aren’t recorded for this pint. Recipes 1 to 10 have all three.</p>'}<label class="pickr">Pint <select data-change="macro">${options(r.number)}</select></label><div class="acts">${btn('restack', 'Stack again')}</div>`; }
  if (learn === 'machine') { const m = lazy('machine', Parts), p = PARTS.find((x) => x.id === m.sel); el.innerHTML = `<h1 class="mid">${esc(p.name)}</h1><div class="notes"><p>${esc(p.text)}</p></div><ol class="list plain">${PARTS.map((x) => `<li><button data-act="part" data-k="${x.id}" aria-current="${x === p}"><span>${x.name}</span></button></li>`).join('')}</ol><div class="acts">${btn('explode', m.goal ? 'Put it together' : 'Take it apart')}</div>`; }
}
function openLearn(k) {
  learn = k; $('labels').replaceChildren(); lab = null; camBack(); if (k !== 'wrong') setPair(null);
  if (k === 'wrong') { setPair({ fault: wrong, label: WRONG.find((x) => x[0] === wrong)[1] }); T = A.film.doneT + 0.9; playing = false; }
  if (k === 'macros') lazy('macros', Macros).set(recipe, backdrop(recipe)); if (k === 'machine') { const m = lazy('machine', Parts); m.e = 0; m.goal = 1; }
  document.body.classList.toggle('film', filmy()); learnLeft(); learnRight(); stagesBar(); resize();
}

// ---------- Freezer, ratings and protein
const READY = 24 * 36e5, stars = (l) => `<div class="stars" role="group" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button data-act="rate" data-k="${l.id}:${n}" aria-label="${n} out of 5" aria-pressed="${l.stars >= n}">★</button>`).join('')}</div>`;
let form = {}; // what's been picked in the forms below, so a refresh doesn't undo it
const left = (f) => { const ms = f.at + READY - Date.now(); return ms <= 0 ? 'Ready' : ms > 36e5 ? `Ready in ${Math.ceil(ms / 36e5)} h` : `Ready in ${Math.ceil(ms / 6e4)} min`; };
function freezerLeft() {
  const fs = store.freezer.filter((f) => find(f.recipe)).sort((a, b) => a.at - b.at), local = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  $('menu').innerHTML = `<div class="menu-head"><h2>${fs.length ? `${fs.length} in the freezer` : 'Freezer’s empty'}</h2></div><div class="scroll">${fs.map((f) => { const r = find(f.recipe), ok = f.at + READY <= Date.now(); return `<div class="card">${dot(r)}<div><b>${esc(r.name)}</b><p>${ok ? 'Ready to spin' : `${left(f)}, ${when(f.at + READY)}`}</p><div class="acts">${btn('spinit', ok ? 'Spin it' : 'Steps', f.id, ok ? 'main' : '')}${btn('ate', 'Eaten', f.id)}${btn('bin', 'Remove', f.id)}</div></div></div>`; }).join('')}
  <h3>Add a pint</h3><div class="form"><label>Pint<select id="fr" data-change="fr">${options(form.r ?? recipe.number)}</select></label><label>Went in at<input id="fa" data-change="fa" type="datetime-local" value="${form.at || local}" max="${local}"></label>${btn('addfrozen', 'Add to freezer')}</div></div>`;
  lazy('board', Board).set(fs.slice(0, 20).map((f) => ({ recipe: find(f.recipe), frozen: true, label: `<i>${esc(find(f.recipe).name)}</i><small>${left(f)}</small>`, act: 'spinit', k: f.id })), 4, '#a9d3ee'); lab = null; follow = true; wake();
}
function freezerRight() {
  const L = [...store.log].sort((a, b) => b.at - a.at), days = Array.from({ length: 7 }, (_, i) => { const d = new Date(day0()); d.setDate(d.getDate() - i); const e = new Date(d); e.setDate(e.getDate() + 1); return { d, l: L.filter((x) => x.at >= +d && x.at < +e) }; }), sum = days.reduce((s, x) => s + x.l.reduce((a, b) => a + b.protein, 0), 0);
  $('recipe').innerHTML = `<h1 class="mid">${sum} g protein</h1><p class="fine">From pints in the last 7 days.</p><ul class="ing">${days.map(({ d, l }, i) => `<li><span>${i ? d.toLocaleDateString('en-GB', { weekday: 'long' }) : 'Today'}</span><b class="dots">${l.map((x) => (find(x.recipe) ? dot(find(x.recipe)) : '')).join('')}${l.reduce((a, b) => a + b.protein, 0)} g</b></li>`).join('')}</ul>
  <h3>Ate one?</h3><div class="form"><label>Pint<select id="er" data-change="er">${options(form.e ?? recipe.number)}</select></label>${btn('logit', 'Log it')}</div>
  ${L.length ? `<h3>Your ratings</h3>${L.slice(0, 40).map((l) => `<div class="card"><div><b>${esc(l.name)}</b><p>${new Date(l.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${l.protein} g protein</p>${stars(l)}${btn('unlog', 'Remove', l.id)}</div></div>`).join('')}` : '<p class="fine">Pints you eat show up here to rate.</p>'}<div id="sync">${syncBox()}</div>`;
}
// ---------- syncing between devices
let setup = false, wrongKey = '';
const syncedWhen = () => { const m = Math.floor((Date.now() - sync.at) / 6e4); return !sync.at ? 'Connecting' : m < 1 ? 'Synced just now' : m < 60 ? `Synced ${m} min ago` : `Synced ${when(sync.at)}`; };
const syncSays = () => (sync.state === 'error' || sync.state === 'offline' ? sync.say : sync.state === 'busy' && !sync.at ? 'Connecting' : syncedWhen());
function syncBox() {
  if (sync.on) return `<h3>Sync</h3><p id="syncsay" role="status">${esc(syncSays())}</p><div class="acts">${btn('syncnow', 'Sync now')}${btn('copykey', 'Copy key')}${btn('syncoff', 'Turn off')}</div><p class="fine">Your freezer, ratings and own pints match on every device with this key. To add one, tap Copy key here, then paste it into Set up sync there.</p>`;
  if (!setup) return `<h3>Sync</h3><p>Keep your freezer, ratings and own pints the same on your iPhone and iPad.</p><div class="acts">${btn('syncsetup', 'Set up sync')}</div><p class="fine">For now they’re saved on this device only.</p>`;
  return `<h3>Set up sync</h3><ol class="steps"><li>Already set up on another device? Tap Copy key there and skip to step 3.</li><li>Make a key on GitHub. Under Repository access, choose Only select repositories, then creami-sync. Generate it and copy it. <a class="b" href="${esc(KEY_LINK)}" target="_blank" rel="noopener">Make a key</a></li><li><form id="keyform"><label for="skey">Paste the key here</label><input id="skey" name="password" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"><button class="b main">Connect</button></form></li></ol>${wrongKey ? `<div class="notes warn" role="alert"><p>${esc(wrongKey)}</p>${/can’t see|not save/.test(wrongKey) ? `<p><a href="${KEYS_LINK}" target="_blank" rel="noopener">Edit my keys on GitHub</a></p>` : ''}</div>` : ''}<p class="fine">The key can only open creami-sync, your private store. No creami-sync yet? <a href="${esc(REPO_LINK)}" target="_blank" rel="noopener">Create it</a>.</p>${btn('synccancel', 'Cancel')}`;
}
const showSync = () => { const b = $('sync'); if (b) b.innerHTML = syncBox(); };
const typing = () => /^(SELECT|INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox';
let stale = false;
function redraw() { // another device changed something: refresh what's on screen without losing your place
  if (typing() || cook || pair) return (stale = true); stale = false; if (recipe.custom) recipe = find(recipe.number) || recipe;
  const spots = ['#menu .scroll', '#menu .list', '#recipe'].map((q) => [q, document.querySelector(q)?.scrollTop || 0]), page = scrollY, top = () => $('recipe').getBoundingClientRect().top, was = top();
  ({ freezer: () => { freezerLeft(); freezerRight(); }, pints: () => { pintsLeft(); pintsRight(); }, kitchen: kitchenRight, week: () => { weekLeft(); weekRight(); } })[view]?.();
  for (const [q, y] of spots) { const e = document.querySelector(q); if (e) e.scrollTop = y; } scrollTo(0, page); if (stacked.matches && view === 'freezer' && was < innerHeight / 2) scrollBy(0, top() - was); // pints added above mustn't push down what you're reading
}
onSync((changed) => { if (changed || stale) redraw(); const e = $('syncsay'); if (e) e.textContent = syncSays(); });
document.addEventListener('focusout', () => setTimeout(() => stale && redraw(), 60));
document.addEventListener('submit', async (e) => { if (e.target.id !== 'keyform') return; e.preventDefault(); const f = e.target, b = f.querySelector('button'); b.disabled = true; b.textContent = 'Connecting'; const typed = $('skey').value, bad = await connect(typed); wrongKey = bad; if (bad) { showSync(); if ($('skey')) $('skey').value = typed; return; } setup = false; document.activeElement?.blur?.(); freezerLeft(); freezerRight(); toast('Connected. This device now syncs'); });
const rateIt = () => { toast('Logged. Give it a rating'); $('recipe').querySelector('.stars')?.closest('.card').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); };
function logPint(n, from) { const r = find(n); if (!r) return; const l = { id: from ? 'e' + from : uid(), recipe: r.number, name: r.name, at: Date.now(), protein: r.protein_g, kcal: r.kcal, stars: 0 }; if (store.log.some((x) => x.id === l.id)) return; store.log.push(l); keep(); return l; }

// ---------- Week
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const guideWeek = () => data.plans.week_23_29_nov_2026.map((d) => d.recipe); store.week ||= guideWeek();
function weekLeft() { $('menu').innerHTML = `<div class="menu-head"><h2>Your week</h2><div class="acts">${btn('guideweek', 'Guide’s week')}${btn('shuffle', 'Shuffle')}</div></div><div class="scroll">${DAYS.map((d, i) => `<label class="day"><span>${d}</span><select data-change="day" data-k="${i}">${options(store.week[i], 'No pint')}</select></label>`).join('')}<p class="fine">Freeze each pint the evening before, so Monday’s goes in on Sunday.</p></div>`; }
function shopping() { const m = new Map(); for (const n of store.week) { const r = find(n); if (r) for (const i of [...r.base, ...r.mix_in]) { const k = i.id + i.unit, o = m.get(k) || { ...i, amount: 0, optional: true }; o.amount += i.amount; o.optional &&= i.optional; m.set(k, o); } } return [...m.values()].sort((a, b) => store.pantry.includes(a.id) - store.pantry.includes(b.id)); }
function weekRight() {
  const rs = store.week.map(find).filter(Boolean), s = shopping(), li = (i) => `<li><span>${esc(short(i.name))}${i.optional ? ' <small>optional</small>' : ''}</span><b>${esc(amountText({ ...i, amount: i.unit === 'g' && i.amount >= 1000 ? Math.round(i.amount) : i.amount }))}</b></li>`, buy = s.filter((i) => !store.pantry.includes(i.id)), have = s.filter((i) => store.pantry.includes(i.id));
  $('recipe').innerHTML = `<h1 class="mid">Shopping list</h1>${!rs.length ? '<p class="notes">Pick a pint for any day and what to buy shows up here.</p>' : `<p class="fine">${rs.length} pint${rs.length === 1 ? '' : 's'}, ${rs.reduce((a, r) => a + r.kcal, 0).toLocaleString('en-GB')} kcal and ${rs.reduce((a, r) => a + r.protein_g, 0)} g protein over the week.</p>${buy.length ? `<h3>Buy</h3><ul class="ing">${buy.map(li).join('')}</ul>` : '<p class="notes">You have everything already.</p>'}${have.length ? `<h3>Already have, check you’ve got enough</h3><ul class="ing">${have.map(li).join('')}</ul>` : ''}<div class="acts">${btn('copylist', 'Copy list')}</div><p class="fine">Allow a splash of extra milk for re-spins. Change what you have in My kitchen.</p>`}`;
  lazy('board', Board).set(store.week.map((n, i) => ({ r: find(n), i })).filter((x) => x.r).map(({ r, i }) => ({ recipe: r, label: `${DAYS[i].slice(0, 3)}<small>${esc(r.name)}</small>`, act: 'open', k: r.number })), 4, '#f3bd4f'); lab = null; follow = true; wake();
}

// ---------- cook-along
let cook = null, voice = true, timer = null, lock = null;
function cookSteps(r) {
  const s = [], opt = (i) => (i.optional ? 'Optional. ' : ''), many = (i, w) => `${shown(i)} ${w}${i.amount > 1 ? 's' : ''}`;
  const odd = (i) => (i.unit === 'pinch' ? `${amountText(i)} of ${short(i.name).toLowerCase()}` : /^(lemon|orange)$/.test(i.unit) ? `Zest of ${many(i, i.unit)}` : i.unit === 'biscuit' ? many(i, { oreo: 'Oreo', biscoff: 'Biscoff biscuit' }[i.id] || short(i.name).toLowerCase()) : ''), big = (i) => { const t = odd(i) || `${amountText(i)} ${short(i.name).toLowerCase()}`; return t[0].toUpperCase() + t.slice(1); };
  const say = (i) => odd(i) || `${amountText(i).replace(' g', ' grams').replace(' ml', ' millilitres').replace('tsp', 'teaspoon')} of ${short(i.name)}`, secs = r.blend_s || 45;
  r.base.forEach((i, n) => s.push({ big: big(i), sub: opt(i) + (n ? 'Press tare, then add it to the jug.' : 'Put the jug on the scale, press tare, then add it.'), say: say(i), seg: 'add' + n }));
  s.push({ big: 'Blend it smooth', sub: `${r.blend_s ? `The full ${secs}` : '30 to 60'} seconds, until there are no clumps of xanthan.`, time: secs, seg: 'blend' }, { big: 'Pour into the pint', sub: 'Stop at the MAX FILL line.', seg: 'pour' }, { big: 'Freeze for 24 hours', sub: 'Lid on, on a level shelf.', seg: 'freeze', frz: true },
    { big: 'Load the machine', sub: 'Tub in the outer bowl, paddle in the lid, lid on clockwise. Slide it on with the handle centred, then twist right until it clicks.', seg: 'load' }, { big: 'Press Light Ice Cream', sub: 'It stops by itself after a minute or two. Crumbly is normal.', seg: 'spin' });
  if (r.mix_in.length) { s.push({ big: 'Dig a hole', sub: '4 cm wide, right down to the bottom.', seg: 'dig' }); r.mix_in.forEach((i, n) => s.push({ big: big(i), sub: opt(i) + (i.id === 'pb' ? 'Microwave it for 10 seconds so it runs, then drizzle it into the hole.' : 'Break up anything big, then drop it into the hole.'), say: `${say(i)}, into the hole`, time: i.id === 'pb' ? 10 : 0, seg: 'mix' + n })); s.push({ big: 'Press Mix-in', sub: 'Lid and bowl back on first. Don’t Re-spin before this.', seg: 'fold' }); }
  else s.push({ big: 'Splash of milk', sub: 'If it’s powdery, add 15 to 30 ml. If it’s already creamy, skip to eating it.', seg: 'splash' }, { big: 'Press Re-spin', sub: 'Lid and bowl back on first. Two re-spins at most.', seg: 'fold' });
  s.push({ big: 'Eat it', sub: 'Smooth the top flat before you refreeze any leftovers.', seg: 'eat', done: true }); return s;
}
function speak(t) { if (!voice || !('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = 0.98; speechSynthesis.speak(u); }
function startCook(from = 0, fid = null, back = null) { setPair(null); cook = { s: cookSteps(recipe), n: 0, fid }; if (back != null) cook.n = clamp(back, 0, cook.s.length - 1); if (from) cook.n = cook.s.findIndex((x) => x.seg === from); document.body.classList.add('cooking'); $('cook').hidden = false; stayAwake(); cookShow(back == null); }
const stayAwake = () => navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
function stopCook() { cook = null; loop = null; clearTimer(); window.speechSynthesis?.cancel(); lock?.release(); lock = null; $('cook').hidden = true; document.body.classList.remove('cooking'); resize(); }
function clearTimer() { clearInterval(timer?.i); timer = null; }
function cookShow(talk = true) {
  const s = cook.s[cook.n]; loop = A.film.segs[s.seg]; T = loop[0] + 0.01; playing = !still; if (still) T = (loop[0] + loop[1]) / 2; camBack();
  $('cook').innerHTML = `<div class="ckhead"><span>Step ${cook.n + 1} of ${cook.s.length}, ${esc(recipe.name)}</span><span>${btn('voice', voice ? 'Voice on' : 'Voice off')}${btn('endcook', 'Close')}</span></div><h2>${esc(s.big)}</h2><p>${esc(s.sub)}</p><div class="ckbar">${btn('ckprev', 'Back')}${s.time ? btn('timer', timer ? '' : `Start ${s.time} second timer`, s.time) : ''}${s.frz && !cook.fid ? btn('ckfreeze', 'It’s in the freezer', '', 'main') : s.done ? btn('ckdone', 'Log it and rate it', '', 'main') : btn('cknext', 'Next', '', 'main')}</div>`;
  if (talk) sayStep(); resize();
}
const sayStep = () => { const s = cook.s[cook.n]; speak(`${s.say || s.big}. ${s.sub}`); };
function cookGo(d) { clearTimer(); cook.n = clamp(cook.n + d, 0, cook.s.length - 1); cookShow(); }
function startTimer(sec, b) { clearTimer(); unlock(); const end = Date.now() + sec * 1000; const tick = () => { const l = Math.ceil((end - Date.now()) / 1000); if (!b.isConnected) return clearTimer(); b.textContent = l > 0 ? `${l} seconds left` : 'Time’s up'; if (l <= 0) { clearTimer(); beep(); speak('Time’s up'); } }; timer = { i: setInterval(tick, 200) }; tick(); }
let bell; const unlock = () => { try { bell ||= new AudioContext(); bell.resume(); } catch {} }; // phones only allow sound that was set up by a tap
function beep() { try { const a = (unlock(), bell); [0, 0.25, 0.5].forEach((d) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.2, a.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + d + 0.2); o.connect(g).connect(a.destination); o.start(a.currentTime + d); o.stop(a.currentTime + d + 0.2); }); } catch {} }

// ---------- transport
function stagesBar() { $('stages').innerHTML = ''; const f = A.film; f.stages.forEach((s, i) => { const b = document.createElement('button'); b.textContent = s.label; b.style.setProperty('--w', (f.stages[i + 1]?.t ?? f.dur) - s.t); b.onclick = () => { T = s.id === 'eat' ? f.doneT + 1.2 : s.t + 0.01; wake(); }; s.b = b; $('stages').append(b); }); said = stageOn = null; }
let said, stageOn;
function ui() {
  const f = A.film, s = f.says.findLast((x) => x.t <= T)?.s || ''; if (s !== said) $('say').textContent = said = s; $('scrub').value = (T / f.dur) * 1000; $('scrub').style.setProperty('--at', T / f.dur);
  const st = f.stages.findLast((x) => x.t <= T); if (st !== stageOn) { stageOn = st; f.stages.forEach((x) => x.b?.classList.toggle('on', x === st)); }
  for (const a of f.adds) if (a.li?.isConnected) { a.li.style.setProperty('--p', clamp((T - a.on) / (a.off - a.on), 0, 1)); a.li.classList.toggle('now', T >= a.t && T < a.t + a.d); }
  $('play').textContent = playing ? 'Pause' : T >= f.dur ? 'Replay' : 'Play';
}
let audio, gain, tone; function setNoise(n, l) { if (!audio) return; gain.gain.setTargetAtTime(n * 0.11, audio.currentTime, 0.05); tone.frequency.setTargetAtTime(150 - l * 45, audio.currentTime, 0.1); }
async function sound() {
  if (audio) { await audio.close(); audio = null; } else { audio = new AudioContext(); gain = audio.createGain(); gain.gain.value = 0; gain.connect(audio.destination); const b = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = audio.createBufferSource(); n.buffer = b; n.loop = true; const f = audio.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6; n.connect(f).connect(gain); n.start(); tone = audio.createOscillator(); tone.type = 'sawtooth'; tone.frequency.value = 150; const tg = audio.createGain(); tg.gain.value = 0.45; tone.connect(tg).connect(gain); tone.start(); }
  $('sound').textContent = audio ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', !!audio);
}

// ---------- moving between sections
function go(v) {
  if (view === 'build' && v !== 'build') A.load(recipe); if (v !== 'pints') { setPair(null); setNoise(0, 0); }
  view = v; form = {}; camBack(); bits.visible = false; $('labels').replaceChildren(); lab = null; document.querySelectorAll('#nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.k === v)); { const n = $('nav'), b = n.querySelector('[aria-current=true]'); n.scrollLeft = b.offsetLeft + b.offsetWidth + 10 - n.clientWidth; }
  ({ pints: () => { setPair(null); pintsLeft(); pintsRight(); }, build: () => { buildLeft(); redraft(); }, kitchen: () => { kitchenLeft(); kitchenRight(); }, learn: () => openLearn(learn), freezer: () => { freezerLeft(); freezerRight(); }, week: () => { weekLeft(); weekRight(); } })[v]();
  document.body.classList.toggle('film', filmy()); document.body.dataset.view = v; $('menu').scrollTop = $('recipe').scrollTop = 0; toTop(); stagesBar(); resize();
}
const openPint = (r, play) => { recipe = r; go('pints'); choose(r, play); pintsLeft(); pintsRight(); };
const ACT = {
  view: (k) => go(k), pick: (k) => { choose(find(k)); camBack(); if (pair) setPair(null); document.querySelectorAll('.list [aria-current]').forEach((b) => b.setAttribute('aria-current', b.dataset.k == k)); pintsRight(); $('recipe').scrollTop = 0; }, open: (k) => openPint(find(k)),
  random: () => { const l = listed().filter((r) => r !== recipe); if (!l.length) return; const r = l[Math.floor(Math.random() * l.length)]; ACT.pick(r.number); if (!stacked.matches) document.querySelector('.list [aria-current=true]')?.scrollIntoView({ block: 'nearest' }); },
  compare: () => { const l = all().filter((r) => r !== recipe), o = l[Math.floor(Math.random() * l.length)]; setPair({ r: o, label: o.name }); camBack(); pintsRight(); }, unpair: () => { setPair(null); pintsRight(); },
  freeze: () => { store.freezer.push({ id: uid(), recipe: recipe.number, at: Date.now() }); keep(); toast(`In the freezer. Ready ${when(Date.now() + READY)}`); },
  edit: () => { draft = structuredClone({ name: recipe.name, base: recipe.base, mix_in: recipe.mix_in }); editing = recipe.number; paste = false; go('build'); }, // only Edit saves over a pint; anything else you build is a new one
  forget: () => { if (!confirm(`Delete ${recipe.name}? This can’t be undone.`)) return; const n = recipe.number; if (editing === n) editing = null; store.custom = store.custom.filter((r) => r.number !== n); store.freezer = store.freezer.filter((f) => f.recipe !== n); store.week = store.week.map((x) => (x === n ? '' : x)); keep(); openPint(data.recipes[0]); },
  paste: (k) => { paste = !!k; pasted = null; buildLeft(); }, add: (k) => { if (!dragged) addTo(k); }, clear: () => { draft = { name: '', base: [], mix_in: [] }; editing = null; buildLeft(); redraft(); },
  read: () => { const p = parseRecipe($('ptext').value), text = $('ptext').value; if (!p.base.length && !p.mix_in.length) { pasted = ['Couldn’t find any ingredients. Try one per line, like “200 g milk”.']; } else { draft = { name: p.name, base: p.base, mix_in: p.mix_in }; editing = null; pasted = [`Read ${p.base.length + p.mix_in.length} ingredients.`, ...p.swaps.map((s) => s[0].toUpperCase() + s.slice(1) + '.'), ...(p.ignored.length ? [`Skipped: ${p.ignored.join('; ')}`] : [])]; redraft(p.base[0]?.id); } buildLeft(); $('ptext').value = text; },
  more: (k) => { const [l, n] = slot(k), i = l[n]; setAmount(k, i.amount + (CAT[i.id]?.[5] || 5), i.id); }, less: (k) => { const [l, n] = slot(k), i = l[n], st = CAT[i.id]?.[5] || 5; setAmount(k, Math.min(i.amount, Math.max(st, i.amount - st))); },
  drop: (k) => { const [l, n] = slot(k); l.splice(n, 1); redraft(); }, swap: (k) => { const [l, n, w] = slot(k), [i] = l.splice(n, 1); draft[w === 'base' ? 'mix_in' : 'base'].push(i); redraft(); },
  animate: () => { if (!draft.base.length) return toast('Add something to the base first'); const r = asRecipe(structuredClone(draft), editing || 'c' + uid()), at = store.custom.findIndex((x) => x.number === r.number); if (at >= 0) store.custom[at] = r; else store.custom.push(r); editing = null; keepDraft(); keep(); openPint(r, true); toast(`Saved ${r.name} to your pints`); },
  learn: (k) => { openLearn(k); toTop(); }, wrong: (k) => { wrong = k; setPair({ fault: k, label: WRONG.find((x) => x[0] === k)[1] }); lab = null; learnRight(); }, part: (k) => { lazy('machine', Parts).sel = k; learnRight(); wake(); }, explode: () => { const m = lazy('machine', Parts); m.goal = m.goal ? 0 : 1; learnRight(); wake(); }, restack: () => { lazy('macros', Macros).t = 0; wake(); },
  addfrozen: () => { const at = +new Date($('fa').value); if (!at) return toast('Pick when it went in'); store.freezer.push({ id: uid(), recipe: find($('fr').value).number, at }); form = {}; keep(); freezerLeft(); }, bin: (k) => { store.freezer = store.freezer.filter((f) => f.id !== k); keep(); freezerLeft(); },
  spinit: (k) => { const f = store.freezer.find((x) => x.id === k); openPint(find(f.recipe)); startCook('load', k); }, ate: (k) => { const f = store.freezer.find((x) => x.id === k); logPint(f.recipe, k); store.freezer = store.freezer.filter((x) => x.id !== k); keep(); freezerLeft(); freezerRight(); rateIt(); },
  logit: () => { logPint($('er').value); freezerRight(); }, unlog: (k) => { const l = store.log.find((x) => x.id === k); if (!l || !confirm(`Remove ${l.name} and its rating?`)) return; store.log = store.log.filter((x) => x !== l); keep(); freezerRight(); }, rate: (k) => { const [id, n] = k.split(':'), l = store.log.find((x) => x.id === id); l.stars = l.stars === +n ? 0 : +n; l.rated = Date.now(); keep(); freezerRight(); refocus('rate', k); },
  guideweek: () => { store.week = guideWeek(); keep(); weekLeft(); weekRight(); }, shuffle: () => { const l = all().map((r) => [Math.random(), r.number]).sort((a, b) => a[0] - b[0]); store.week = DAYS.map((_, i) => l[i][1]); keep(); weekLeft(); weekRight(); },
  copylist: () => { if (!shopping().length) return toast('Pick a pint for a day first'); navigator.clipboard.writeText(shopping().map((i) => `${short(i.name)}: ${amountText(i)}${store.pantry.includes(i.id) ? ' (have)' : ''}`).join('\n')).then(() => toast('Copied'), () => toast('Your browser blocked copying')); },
  cook: () => startCook(), voice: (_, b) => { voice = !voice; b.textContent = voice ? 'Voice on' : 'Voice off'; if (voice) sayStep(); else window.speechSynthesis?.cancel(); }, endcook: stopCook, ckprev: () => cookGo(-1), cknext: () => cookGo(1), timer: (k, b) => startTimer(+k, b),
  ckfreeze: () => { ACT.freeze(); stopCook(); go('freezer'); }, ckdone: () => { const fid = cook.fid; stopCook(); logPint(recipe.number, fid); if (fid) { store.freezer = store.freezer.filter((f) => f.id !== fid); keep(); } go('freezer'); rateIt(); },
  play: () => { if (!playing && T >= A.film.dur) T = 0; playing = !playing; wake(); }, speed: () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $('speed').textContent = speed + '×'; }, sound, follow: camBack,
};
Object.assign(ACT, { syncsetup: () => { setup = true; wrongKey = ''; showSync(); }, synccancel: () => { setup = false; showSync(); }, syncnow: () => syncNow(), syncoff: () => { if (!confirm('Turn off sync on this device? Everything stays on it, but changes stop travelling to your other devices.')) return; disconnect(); showSync(); },
  copykey: () => { navigator.clipboard.writeText(sync.key).then(() => toast('Key copied. Paste it on your other device'), () => toast('Your browser blocked copying')); } });
ACT.noinstall = () => { $('install').hidden = true; store.tipped = true; keep(); };
const refocus = (a, k) => document.querySelector(`[data-act="${a}"][data-k="${k}"]`)?.focus();
const CHANGE = {
  filter: (v) => { fil = v; pintsLeft(); }, sort: (v) => { sort = v; pintsLeft(); }, left: (v) => { choose(find(v), false); if (view === 'learn') { T = A.film.doneT + 0.9; learnRight(); } else pintsRight(); lab = null; }, right: (v) => { setPair({ r: find(v), label: find(v).name }); pintsRight(); }, macro: (v) => { choose(find(v), false); lazy('macros', Macros).set(recipe, backdrop(recipe)); learnRight(); },
  name: (v) => { draft.name = v; keepDraft(); }, amt: (v, e) => { const [l, n] = slot(e.dataset.k), x = +parseFloat(v.replace(',', '.')).toFixed(2); setAmount(e.dataset.k, x > 0 ? Math.min(x, 2000) : l[n].amount); }, fr: (v) => (form.r = v), fa: (v) => (form.at = v), er: (v) => (form.e = v), have: (_, e) => { const k = e.dataset.k; store.pantry = e.checked ? [...store.pantry, k] : store.pantry.filter((x) => x !== k); keep(); kitchenRight(); }, day: (v, e) => { store.week[+e.dataset.k] = v ? find(v).number : ''; keep(); weekRight(); },
};
const ONCE = new Set(['ate', 'bin', 'unlog', 'logit', 'freeze', 'addfrozen', 'ckfreeze', 'ckdone', 'animate']); let lastAct = '', lastAt = 0; // the next card slides under your finger, so a double tap mustn't take that one too
const twice = (a) => { const t = performance.now(), d = ONCE.has(a) && a === lastAct && t - lastAt < 500; lastAct = a; lastAt = t; return d; };
const SHOWS = new Set(['pick', 'random', 'compare', 'unpair', 'wrong', 'part', 'explode', 'restack', 'left', 'right', 'macro']); // these change the picture, so bring it back into view
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { if (twice(b.dataset.act)) return; ACT[b.dataset.act](b.dataset.k, b); if (SHOWS.has(b.dataset.act)) showPic(); wake(); } });
document.addEventListener('change', (e) => { const c = e.target.dataset.change; if (c) { CHANGE[c](e.target.value, e.target); if (SHOWS.has(c)) showPic(); wake(); } });
document.addEventListener('input', (e) => { if (e.target.dataset.input === 'hours') { crystalH = +e.target.value; $('hrs').textContent = `${crystalH} hours in the freezer`; lazy('crystals', Crystals).set(crystalH); wake(); } });
$('scrub').oninput = (e) => { playing = false; T = (e.target.value / 1000) * A.film.dur; wake(); };
addEventListener('keydown', (e) => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !(e.code === 'Space' && e.target.id === 'scrub')) return; if (cook) { if (e.key === 'ArrowRight') cook.n < cook.s.length - 1 && cookGo(1); if (e.key === 'ArrowLeft') cookGo(-1); if (e.key === 'Escape') stopCook(); return; } if (e.code === 'Space' && e.target.tagName !== 'BUTTON' && filmy()) { e.preventDefault(); ACT.play(); } });
// drag an ingredient onto the pint
let drag = null, dragged = false, ghost = null;
document.addEventListener('pointerdown', (e) => { dragged = false; const c = e.target.closest('.chip'); if (c && e.pointerType !== 'touch') { drag = { c, x: e.clientX, y: e.clientY }; e.preventDefault(); } });
document.addEventListener('pointermove', (e) => { if (!drag) return; if (!ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) { ghost = drag.c.cloneNode(true); ghost.classList.add('ghost'); ghost.removeAttribute('data-act'); document.body.append(ghost); } if (ghost) ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -60%)`; });
const dropIt = (e) => { if (!drag) return; const { c } = drag; drag = null; if (!ghost) return; ghost.remove(); ghost = null; dragged = true; setTimeout(() => (dragged = false), 0); if (e.type === 'pointerup' && !document.elementFromPoint(e.clientX, e.clientY)?.closest('#menu, #nav')) addTo(c.dataset.k); };
document.addEventListener('pointerup', dropIt); document.addEventListener('pointercancel', dropIt);
// click a part of the machine
let downAt; canvas.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY])); canvas.addEventListener('pointerup', (e) => { if (view !== 'learn' || learn !== 'machine' || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; const b = canvas.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); const k = lazy('machine', Parts).pick(r); if (k) ACT.part(k); });
setInterval(() => { if (view === 'freezer' && !cook && !/SELECT|INPUT/.test(document.activeElement.tagName)) freezerLeft(); }, 60000);

// ---------- as an app on a phone or tablet
const PLACE = 'creami3d-place', markPlace = (auto) => { try { localStorage.setItem(PLACE, JSON.stringify({ auto, at: Date.now(), view, learn, y: scrollY, cook: cook && { r: recipe.number, n: cook.n, fid: cook.fid } })); } catch {} };
let leaving = false; const restart = () => { markPlace(true); leaving = true; location.reload(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!leaving) markPlace(false); setNoise(0, 0); return; } localStorage.removeItem(PLACE); if (cook) stayAwake(); audio?.resume?.(); });
canvas.addEventListener('webglcontextrestored', restart); // iOS can drop the 3D view while the app is in the background, so start again where you were
matchMedia('(orientation: portrait)').addEventListener('change', camBack);
keepPlace({ stacked, busy: () => !!cook });
// A new version downloads in the background (see sw.js). Switch to it when that can't interrupt anything: before you've touched the app, or once you've left it.
if (location.protocol === 'https:' && navigator.serviceWorker) {
  const sw = navigator.serviceWorker; let reg, used = false, swap = false; for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => (used = true), true);
  const offer = () => { if (!reg?.waiting || !sw.controller || cook || setup || typing() || (used && !document.hidden)) return; swap = true; reg.waiting.postMessage('go'); };
  sw.addEventListener('controllerchange', () => { if (swap) restart(); });
  sw.register('sw.js', { updateViaCache: 'none' }).then((r) => { reg = r; offer(); r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') offer(); }); }); }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden) return offer(); used = false; reg?.update().catch(() => {}); });
}
navigator.storage?.persist?.().catch?.(() => {});
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (apple && !standalone && !store.tipped) $('install').hidden = false;

syncNow();

// ---------- go
choose(find(location.hash.slice(1)) || data.recipes.find((r) => r.mix_in.length) || data.recipes[0]); go('pints');
try { // back to where you were, if the app had to restart itself or was closed in the middle of cooking
  const p = JSON.parse(localStorage.getItem(PLACE)); localStorage.removeItem(PLACE);
  if (p && Date.now() - p.at < 18e5) { if (p.cook && find(p.cook.r)) { openPint(find(p.cook.r)); startCook(0, store.freezer.some((f) => f.id === p.cook.fid) ? p.cook.fid : null, p.cook.n); } else if (p.auto && ['pints', 'build', 'kitchen', 'learn', 'freezer', 'week'].includes(p.view)) { if (['wrong', 'crystals', 'macros', 'machine'].includes(p.learn)) learn = p.learn; go(p.view); if (stacked.matches) scrollTo(0, p.y || 0); } }
} catch {}
let prev = performance.now(), slow = 0, sharp = renderer.getPixelRatio();
function adapt(ms) { slow = ms > 40 && ms < 200 ? slow + 1 : Math.max(0, slow - 2); if (slow > 45 && sharp > 0.8) { slow = 0; sharp = Math.max(0.8, sharp * 0.8); renderer.setPixelRatio(sharp); resize(); } } // sustained lag: trade sharpness for smoothness. Low Power Mode holds everything at 33 ms, which isn't lag
function frame(dt) {
  const run = playing && filmy(), s3 = scene3d();
  if (run) { adapt(dt * 1000); T += dt * speed; const end = loop ? loop[1] - 0.02 : A.film.dur; if (T >= end) { if (loop) T = loop[0] + 0.01; else { T = end; playing = false; } } }
  if (s3?.frame?.(dt)) wake(); if (bits.visible) { tumbling(dt); wake(); }
  controls.update(); hold(); if (run || dirty > 0) { dirty--; draw(); if (filmy()) ui(); }
}
renderer.setAnimationLoop((now) => { const dt = Math.min(0.1, (now - prev) / 1000); prev = now; frame(dt); });
window.creami = { A, camera, get B() { return B; }, act: ACT, change: CHANGE, store, renderer, get T() { return T; }, get film() { return A.film; }, seek(t) { playing = false; T = clamp(t, 0, A.film.dur); draw(); ui(); }, choose: (n) => { choose(find(n), false); playing = false; }, step: (dt = 0.016) => { wake(); frame(dt); }, get view() { return view; }, get cook() { return cook; } };
