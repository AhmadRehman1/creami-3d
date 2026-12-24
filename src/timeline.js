// Every moving value is a track that can be read at any time T, so the whole film can be scrubbed.
import { info, volume, mixColour, toLin, backdrop } from './ingredients.js';

const ease = { io: (x) => x * x * (3 - 2 * x), lin: (x) => x, step: () => 1, in: (x) => x * x, out: (x) => x * (2 - x) };
class Tracks {
  constructor(init) { this.k = {}; for (const p in init) this.k[p] = [{ a: -1, b: -1, u: init[p], v: init[p], e: 'step' }]; }
  to(p, v, t, d = 0, e = 'io') { const s = this.k[p]; s.push({ a: t, b: t + d, u: s[s.length - 1].v, v, e }); }
  get(p, T) {
    const s = this.k[p]; let i = s.length - 1; while (i > 0 && s[i].a > T) i--;
    const g = s[i]; if (T >= g.b) return g.v;
    const x = ease[g.e]((T - g.a) / (g.b - g.a));
    return Array.isArray(g.v) ? g.v.map((v, n) => g.u[n] + (v - g.u[n]) * x) : typeof g.v === 'number' ? g.u + (g.v - g.u) * x : g.v;
  }
}

export const AREA = Math.PI * 4.61 * 4.61, JUG_AREA = Math.PI * 5.15 * 5.15, TUB_ML = 473, BRIM_ML = 530, FILL = 0.03 + TUB_ML / AREA; // FILL is the height of the MAX FILL line
// Liquid stays level while the jug tips. In the jug's own frame its surface is y = off - x * tan(tilt); find the off that holds `ml`.
const DISC = Array.from({ length: 48 }, (_, i) => { const x = 5.15 * ((i + 0.5) / 24 - 1); return [x, 2 * Math.sqrt(5.15 ** 2 - x * x) * (5.15 / 24)]; }), held = (off, k) => DISC.reduce((v, [x, w]) => v + w * Math.min(17, Math.max(0, off - x * k)), 0);
export function jugPlane(ml, tilt) { const k = Math.tan(tilt); let lo = -6 * k, hi = 17 + 6 * k; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; held(m, k) < ml ? (lo = m) : (hi = m); } return lo; }
const tipFor = (ml) => { let lo = 0, hi = 1.52; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2, k = Math.tan(m); held(17 - 5.15 * k, k) > ml ? (lo = m) : (hi = m); } return lo; }; // how far to tip before it reaches the lip
export const TUB_LID = 8.52;
export const PLACE = { scale: [68, 0, 4], jug: [68, 13, 4], tub: [47, 0, 9], bowl: [17, 0, 14], lid: [32, 1.97, 1], freezer: [104, 4.6, 1], window: [80, 21.5, -14], wall: -15.2, hero: [0, 0, 28], cone: [11.5, 0, 28.5], low: 5.5, high: 8.25, axis: 5.9, rim: 11.2, rest: 1.55 };
const SHOT = {
  weigh: [82, 38, 94, 69, 21.5, 4], blend: [76, 49, 58, 68.5, 19, 4], pour: [62, 30, 92, 54, 16, 7], freeze: [101, 27, 88, 97.5, 15.5, 0],
  load: [36, 34, 66, 17, 9, 13], wide: [30, 31, 88, 0, 20, 4], close: [18, 25, 50, 0, 16.5, 5.2],
  mix: [30, 38, 46, 17, 10, 14], hero: [8, 23.5, 61, 0, 5.2, 26.5], scoop: [12, 27, 80, 4.5, 11, 27], cone: [18, 26.5, 77, 10.5, 14, 28.5],
};
export const amountText = (i) => { const n = +(+i.amount).toFixed(2); return i.unit === 'pinch' ? (n > 1 ? `${n} pinches` : 'a pinch') : ['g', 'ml', 'tsp'].includes(i.unit) ? `${n} ${i.unit}` : `${n} ${i.unit}${n > 1 ? 's' : ''}`; };

// What each mistake does to the finished pint.
export const FAULTS = { icy: { icy: 0.62, powdery: 0.2 }, powdery: { powdery: 1 }, gummy: { gummy: 1 }, soupy: { soupy: 1 }, rock: { slant: 1, icy: 0.35 } };

export function build(r, fault) {
  const F = FAULTS[fault] || {}, worst = Math.max(0, ...Object.values(F));
  const final = mixColour(r.base), bg = toLin(backdrop(r)), total = r.base.reduce((s, i) => s + volume(i), 0), tubMl = Math.min(total, BRIM_ML), over = Math.max(0, total - TUB_ML);
  const tr = new Tracks({
    tub: PLACE.tub, inBowl: 0, tubLid: 0, bowl: PLACE.bowl, twist: 0, outer: 0, outerRot: 0, plat: PLACE.low,
    jml: 0, ml: 0, liq: toLin('#fbf6e8'), mound: 0, moundCol: toLin('#f1dfb4'), blend: 0, jugLid: 0, pour: 0, tip: 0, warn: 0, frost: 0, frozen: 0, cut: 0, paddle: 0, spin: 0,
    powdery: 0, swirl: 0, icy: 0, gummy: 0, soupy: 0, slant: 0, hole: 0, dig: 0, pool: 0, poolCol: toLin('#b67a35'), mixed: 0, wedge: 0, door: 0, hours: 0, cold: 0, spoon: 0, turn: 0,
    scoop: 0, scoopAt: [0.35, 24, 0.25], ball: 0, placed: 0, dent: 0, drizzle: 0, melt: 0,
    prog: '', leds: 0, power: 0, install: 0, noise: 0, bg, cam: SHOT.weigh,
  });
  const stages = [], adds = [], says = [], segs = {};
  let t = 0, ml = 0, jml = 0;
  const stage = (id, label) => { stages.push({ id, label, t }); segs[id] = [t, t]; };
  const end = (id) => { segs[id][1] = t; };
  const say = (s, at = t) => says.push({ t: at, s });

  // ---- weigh, into the blender jug
  stage('weigh', 'Weigh'); t = 0.5; say('Blender on the scale. Tare after every ingredient');
  const liquids = []; let mound = 0;
  r.base.forEach((ing, n) => {
    const k = info(ing), d = k.look === 'pieces' ? 2.8 : volume(ing) > 90 ? 2.9 : volume(ing) > 8 ? 2.3 : 1.7;
    adds.push({ ing, k, t, d, on: t + d * 0.28, off: t + d * 0.78, phase: 'base', row: 'base' });
    say(`${ing.name}: ${amountText(ing)}`);
    jml += volume(ing); if (k.look !== 'pieces' || liquids.length) tr.to('jml', jml, t + d * 0.28, d * 0.5, 'lin'); // fruit in a dry jug just piles up
    if (k.powder) { mound += Math.min(1.5, 0.12 + volume(ing) * 0.05); tr.to('mound', mound, t + d * 0.3, d * 0.5, 'lin'); tr.to('moundCol', toLin(k.col), t + d * 0.28, d * 0.3); }
    else if (k.look !== 'pieces') { liquids.push(ing); tr.to('liq', mixColour(liquids), t + d * 0.28, liquids.length === 1 ? 0 : d * 0.5); }
    segs['add' + n] = [t, t + d]; t += d;
  }); end('weigh');
  // ---- blend
  stage('blend', 'Blend'); say('Lid on, blend for 30 to 60 seconds');
  tr.to('cam', SHOT.blend, t, 1); tr.to('jugLid', 1, t, 0.7); tr.to('noise', 0.55, t + 0.9, 0.2);
  const blendT = t + 0.9; tr.to('jml', total, blendT, 0.8);
  tr.to('blend', 1, blendT, 4); tr.to('mound', 0, blendT, 1); say('Colour pulls through the vortex', blendT + 1);
  tr.to('noise', 0, t + 5.1, 0.2); tr.to('jugLid', 0, t + 5.4, 0.6); t += 6; end('blend');
  // ---- pour
  stage('pour', 'Pour'); say('Pour it into the pint'); tr.to('cam', SHOT.pour, t, 1.3); tr.to('pour', 1, t + 0.2, 1.1);
  const pourOn = t + 1.5, pourOff = t + 4.3; tr.to('tip', tipFor(total), t + 0.2, 1.25); for (let k = 1; k <= 8; k++) tr.to('tip', tipFor(total - (tubMl * k) / 8), pourOn + (k - 1) * 0.35, 0.35, 'lin');
  tr.to('jml', total - tubMl, pourOn, pourOff - pourOn, 'lin'); tr.to('ml', tubMl, pourOn + 0.15, pourOff - pourOn, 'lin'); ml = tubMl;
  if (over > 0) { const hit = pourOn + 0.15 + (pourOff - pourOn) * (TUB_ML / tubMl); tr.to('warn', 1, hit, 0.25); say(`Stop! About ${Math.round(over)} ml over the MAX FILL line`, hit); }
  else say('Under the MAX FILL line', pourOff);
  tr.to('tip', 0, pourOff + 0.1, 1); tr.to('pour', 0, pourOff + 0.1, 1.2); if (over > 0) t += 1.2; t += 5.5; end('pour');
  // ---- freeze
  stage('freeze', 'Freeze'); say(F.slant ? 'Frozen on a slope: the top sets wonky' : 'Lid on, frozen flat for 24 hours');
  tr.to('tubLid', 1, t, 0.8); tr.to('cam', SHOT.freeze, t + 0.8, 1.7); tr.to('door', 1, t + 0.6, 0.8);
  tr.to('tub', [62, 6, 23], t + 0.85, 0.42, 'in'); tr.to('tub', [104, 9, 23], t + 1.27, 0.83, 'out'); tr.to('tub', PLACE.freezer, t + 2.1, 0.7); tr.to('door', 0, t + 2.8, 0.7);
  tr.to('cold', 1, t + 2.6, 1); tr.to('bg', toLin('#f2b58d'), t + 1.2, 1.4); tr.to('slant', F.slant || 0, t + 3.4, 1);
  const h0 = t + 3.5; tr.to('hours', 24, h0, 6, 'lin'); tr.to('frozen', 1, h0, 4, 'lin'); tr.to('frost', 1, h0, 5.6, 'lin');
  tr.to('bg', toLin('#3f5690'), h0 + 0.2, 1.1); tr.to('bg', toLin('#e9a98f'), h0 + 2.7, 0.6); tr.to('bg', toLin('#a9d3ee'), h0 + 3.4, 0.7); tr.to('bg', toLin('#f2b58d'), h0 + 5.3, 0.7);
  say('Night: frost creeps in from the edges', h0 + 0.8); say('Next day: solid all the way through', h0 + 3.6);
  tr.to('door', 1, h0 + 6.1, 0.6); t = h0 + 6.6; end('freeze');
  // ---- load
  stage('load', 'Load'); say('Tub into the outer bowl');
  tr.to('tub', [104, 9, 24], t, 0.6); tr.to('cam', SHOT.load, t + 0.2, 1.7); tr.to('bg', bg, t, 1.5); tr.to('cold', 0, t, 1); tr.to('frost', 0.25, t + 0.5, 2.5);
  tr.to('tub', [30.5, 0, 16], t + 0.6, 1.4); tr.to('door', 0, t + 1.1, 0.7);
  tr.to('tubLid', 0, t + 2, 0.7); tr.to('inBowl', 1, t + 2.6, 1); t += 3.7;
  const goIn = (note) => {
    say(note || 'Paddle and lid on, then lock clockwise');
    tr.to('outerRot', 0, t, 0); tr.to('outer', 1, t, 0.9); tr.to('outerRot', 1, t + 0.9, 0.4); t += 1.35;
    say('Handle centred under the panel'); tr.to('cam', SHOT.wide, t, 1.6);
    tr.to('bowl', [0, 6.4, 26], t, 0.8); tr.to('bowl', [0, PLACE.low, PLACE.axis], t + 0.8, 0.8);
    tr.to('power', 1, t + 1.4, 0, 'step'); tr.to('install', 1, t + 1.4, 0, 'step'); t += 1.7;
    say('Twist right: the platform lifts and clicks'); tr.to('twist', 1, t, 0.9);
    tr.to('bowl', [0, PLACE.high, PLACE.axis], t, 0.9); tr.to('plat', PLACE.high, t, 0.9);
    tr.to('install', 0, t + 0.9, 0, 'step'); t += 1.1;
  };
  const goOut = () => {
    tr.to('twist', 0, t, 0.8); tr.to('bowl', [0, PLACE.low, PLACE.axis], t, 0.8); tr.to('plat', PLACE.low, t, 0.8); t += 0.8;
    tr.to('power', 0, t, 0, 'step');
    tr.to('bowl', [0, 6.4, 26], t, 0.7); tr.to('bowl', PLACE.bowl, t + 0.7, 0.7); t += 1.4;
    tr.to('outerRot', 0, t, 0.3); tr.to('outer', 0, t + 0.3, 0.8); t += 1.1;
  };
  let spun = 0;
  const run = (prog, d, extra) => {
    tr.to('prog', prog, t, 0, 'step'); tr.to('cam', SHOT.close, t + 0.5, 1.3); tr.to('wedge', 1, t + 0.5, 0.9);
    for (let n = 1; n <= 4; n++) tr.to('leds', n, t + (d * n) / 4 - d / 8, 0, 'step');
    tr.to('noise', 1, t, 0.3);
    const a = t + 1.1, b = t + d * 0.62;
    spun += d * 22; tr.to('spin', spun, t, d, 'lin');
    tr.to('paddle', 1, a, b - a, 'lin'); extra(a, b, t + d);
    tr.to('paddle', 0, b, t + d - b - 0.2, 'lin'); t += d;
    tr.to('noise', 0, t - 0.2, 0.3); tr.to('leds', 0, t + 0.5, 0, 'step'); tr.to('prog', '', t + 0.5, 0, 'step');
    tr.to('wedge', 0, t, 0.8); tr.to('cam', SHOT.wide, t + 0.1, 1); t += 0.9;
  };
  goIn(); end('load');
  // ---- first spin
  stage('spin', 'Spin'); say('Light Ice Cream: the blade shaves down through the frozen block');
  run('LIGHT ICE CREAM', 7, (a, b) => { const hit = a + ((b - a) * Math.max(0, 8.7 - ml / AREA)) / 9; tr.to('cut', 1, hit, b - hit, 'lin'); tr.to('powdery', 1, hit, 0.6); tr.to('frost', 0, a, 2); tr.to('ml', ml = Math.min(BRIM_ML, ml * 1.03), hit, b - hit); tr.to('icy', F.icy || 0, hit, b - hit); /* nothing changes until the blade touches */ say('Crumbly on the first spin, which is normal', b); }); end('spin');
  const finish = (a, b, e) => {
    tr.to('powdery', F.powdery || 0, a, b - a); tr.to('swirl', Math.max(0, 1 - worst * 1.2), a + 0.6, e - a - 0.6);
    for (const p of ['gummy', 'soupy']) tr.to(p, F[p] || 0, a, b - a); if (F.slant) tr.to('slant', 0.45, a, b - a);
  };

  let mixT = Infinity, mixEnd = Infinity;
  if (r.mix_in.length) {
    stage('mixin', 'Mix-in'); say('Lower the bowl and take the lid off'); tr.to('cam', SHOT.mix, t + 0.8, 1.4); goOut();
    segs.dig = [t, t + 1.7]; say('Dig a 4 cm hole down to the bottom'); tr.to('dig', 1, t, 0.5); tr.to('hole', 1, t + 0.4, 0.9); tr.to('dig', 0, t + 1.3, 0.5); t += 1.7;
    r.mix_in.forEach((ing, n) => {
      const k = info(ing), d = 2.4;
      adds.push({ ing, k, t, d, on: t + d * 0.25, off: t + d * 0.8, phase: 'mix', row: 'mix' });
      if (k.liquid) { tr.to('poolCol', toLin(k.col), t, 0, 'step'); tr.to('pool', 0.5 + volume(ing) * 0.12, t + d * 0.3, d * 0.5, 'lin'); }
      say(`${ing.name}: ${amountText(ing)}, into the hole`); segs['mix' + n] = [t, t + d]; t += d;
    });
    const f0 = t; goIn('Lid back on, no Re-spin first'); say('Mix-in folds it through');
    mixT = t + 1.1; mixEnd = t + 5;
    run('MIX-IN', 5.6, (a, b, e) => { tr.to('hole', 0, a, 1.4); tr.to('pool', 0, a, 1.2); tr.to('mixed', 1, a, e - a); finish(a, b, e); tr.to('ml', Math.max(ml, Math.min(505, ml + r.mix_in.reduce((s, i) => s + volume(i), 0))), a, 1.4); }); segs.fold = [f0, t]; end('mixin');
  } else {
    stage('respin', 'Re-spin'); say('Lower the bowl for a splash of milk'); tr.to('cam', SHOT.mix, t + 0.8, 1.4); goOut();
    const milk = { id: 'milk', name: 'Semi-skimmed milk', amount: 15, unit: 'ml' };
    segs.splash = [t, t + 2.3]; adds.push({ ing: milk, k: info(milk), t, d: 2.2, on: t + 0.6, off: t + 1.7, phase: 'splash' });
    say('Add 15 to 30 ml of milk'); t += 2.3;
    const f0 = t; goIn('Lid back on'); say('Re-spin turns the powder creamy');
    run('RE-SPIN', 5.6, finish); segs.fold = [f0, t]; end('respin');
  }
  // ---- eat
  stage('eat', 'Scoop'); say('Lower, unlock, lift the tub out'); tr.to('cam', SHOT.load, t, 1.4); goOut();
  tr.to('tub', PLACE.hero, t, 0, 'step'); tr.to('cam', SHOT.hero, t, 1.5); tr.to('inBowl', 0, t, 1.3); t += 1.3;
  const doneT = t; tr.to('spoon', 1, t, 0.8); say(`${r.name}, done`); tr.to('turn', 0.7, t, 3.4); t += 3; tr.to('spoon', 0, t, 0.6);
  // scoop, melt, drizzle
  tr.to('cam', SHOT.scoop, t, 1.4); say('One proper scoop'); tr.to('scoop', 1, t + 0.4, 0.3); const top = ml / AREA;
  tr.to('scoopAt', [0.35, top + 1.4, 0.25], t + 0.5, 0.8); tr.to('scoopAt', [0.35, Math.max(top - 1.2, 4), 0.25], t + 1.3, 0.8); tr.to('dent', 1, t + 1.4, 0.8); tr.to('ml', ml - 75, t + 1.4, 0.8); tr.to('ball', 1, t + 1.4, 0.8);
  tr.to('scoopAt', [0.35, 19.3, 0.25], t + 2.3, 0.8); const cone = [PLACE.cone[0], 16.65, PLACE.cone[2] - PLACE.hero[2]];
  tr.to('scoopAt', [cone[0], 19.8, cone[2]], t + 3.1, 0.8); tr.to('scoopAt', cone, t + 3.9, 0.6); tr.to('placed', 1, t + 4.5, 0, 'step');
  tr.to('scoopAt', [cone[0], 22.2, cone[2]], t + 4.7, 0.4); tr.to('scoopAt', [cone[0] + 6, 29, cone[2]], t + 5.1, 0.5); tr.to('scoop', 0, t + 5.3, 0.3); tr.to('cam', SHOT.cone, t + 4.4, 1.5); t += 5.6;
  const hasPb = [...r.base, ...r.mix_in].some((i) => i.id === 'pb'), topping = hasPb ? 'pb' : 'syrup';
  say(hasPb ? 'Warm peanut butter drizzle (an extra 5 g is about 31 kcal)' : 'Golden Syrup drizzle (basically no calories)');
  const drizzleT = [t + 0.3, t + 3.1]; tr.to('drizzle', 1, t + 0.4, 2.7, 'lin'); t += 3.3;
  say('Eat it before it melts'); tr.to('melt', 1, t - 1.2, 10, 'lin'); t += 9; end('eat');
  return { r, tr, stages, adds, says, segs, dur: t, doneT, final, blendT, mixT, mixEnd, pour: [pourOn, pourOff], startMl: total, over, topping, drizzleT };
}
