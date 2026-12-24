// The stand-alone 3D views: shelves of pints, ice crystals, macro blocks and the machine in pieces.
import * as THREE from 'three';
import { studio, miniPint } from './stage.js';
import { PLACE } from './timeline.js';
import { slab } from './shapes.js';
import { rng } from './contents.js';
import * as M from './machine.js';

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), { smoothstep, lerp, clamp } = THREE.MathUtils;

export class Board { // rows of finished pints on steps
  constructor(env) { this.scene = studio(env); this.g = new THREE.Group(); this.scene.add(this.g); this.labels = []; this.items = []; }
  set(items, cols, colour) {
    this.items.forEach((p) => p.userData.dispose()); this.g.clear(); this.items = []; this.labels = []; this.scene.background.set(colour);
    const rows = Math.max(1, Math.ceil(items.length / cols)), W = 13.5, D = 12.5, H = 12; this.cols = Math.min(cols, Math.max(items.length, 3)); this.rows = rows;
    const mat = new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.6 });
    for (let r = 0; r < rows; r++) { const h = 2 + r * H, b = M.mesh(slab(this.cols * W + 3, -D / 2, D / 2, 1.2, 1.2, h, 0.45), mat, 0, 0, -r * D, this.g); }
    items.forEach((it, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, items.length - r * cols), x = ((i % cols) - (inRow - 1) / 2) * W, p = miniPint(it.recipe, it.frozen); p.position.set(x, 2 + r * H, -r * D - 0.5); p.rotation.y = 0.35; this.g.add(p); this.items.push(p); this.labels.push({ pos: new THREE.Vector3(x, 2 + r * H - 1.2, -r * D + 6.6), html: it.label, act: it.act, k: it.k }); });
    this.scene.userData.aim(0, -rows * D * 0.4);
    const span = Math.max(this.cols * W + 6, rows * 15 + 12), d = span * 2.15; this.cam = [span * 0.12, rows * H * 0.55 + d * 0.3, -rows * D * 0.4 + d * 0.9, 0, rows * H * 0.5 + 3, -rows * D * 0.4];
  }
}

export class Crystals {
  constructor(env) {
    this.scene = studio(env); this.scene.background.set('#a9d3ee'); const r = rng(5); this.sets = []; this.labels = [];
    const ice = new THREE.MeshPhysicalMaterial({ color: '#eaf6ff', roughness: 0.12, clearcoat: 1, flatShading: true, transparent: true, opacity: 0.93 });
    for (const gum of [false, true]) {
      const g = new THREE.Group(); g.position.set(gum ? 14 : -14, 16.55, 0); g.rotation.x = -0.12; this.scene.add(g);
      const dish = M.mesh(new THREE.CylinderGeometry(12.4, 12.4, 1.2, 96), new THREE.MeshStandardMaterial({ color: '#23507f', roughness: 0.6 }), 0, 0, -1.6, g); dish.rotation.x = Math.PI / 2; M.mesh(new THREE.TorusGeometry(12.6, 0.7, 20, 96), M.MAT.steel, 0, 0, -0.9, g); M.mesh(new THREE.CylinderGeometry(1, 1.4, 4.4, 30), M.MAT.steel, 0, -14.1, -1, g); M.mesh(new THREE.CylinderGeometry(5, 5.4, 0.9, 48), M.MAT.steel, 0, -16.2, 0, g).rotation.x = 0.12;
      const pts = []; for (let i = 0; i < 9000 && pts.length < 230; i++) { const a = r() * 6.283, d = 11.3 * Math.sqrt(r()), x = Math.cos(a) * d, y = Math.sin(a) * d; if (pts.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > 1.5)) pts.push({ x, y, rot: [r() * 6, r() * 6, r() * 6], s: 0.8 + r() * 0.4, h: 0.5 + r() * 0.6, big: false }); }
      if (!gum) for (const p of pts) if (Math.hypot(p.x, p.y) < 10.2 && pts.every((q) => !q.big || (q.x - p.x) ** 2 + (q.y - p.y) ** 2 > 16)) p.big = true; // these swallow their neighbours
      const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1.4, 6), ice, pts.length); m.castShadow = true; m.frustumCulled = false; g.add(m); this.sets.push({ gum, pts, m });
      if (gum) { const mat = new THREE.MeshPhysicalMaterial({ color: '#f3a93c', roughness: 0.3, clearcoat: 0.6 }); for (let i = 0; i < 17; i++) { const y = -11 + i * 1.38, w = Math.sqrt(Math.max(1, 12.3 ** 2 - y * y)), c = []; for (let k = 0; k <= 14; k++) { const e = Math.sqrt(Math.sin((Math.PI * k) / 14)) || 0; c.push(new THREE.Vector3(-w + (2 * w * k) / 14, y + e * Math.sin(k * 1.3 + i * 2.1) * 0.75, -0.6 + e * (0.8 + 0.7 * Math.cos(k * 1.7 + i)))); } M.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 90, 0.11, 6), mat, 0, 0, 0, g).castShadow = false; } }
      this.labels.push({ pos: new THREE.Vector3(gum ? 14 : -14, 32.2, 0), html: gum ? 'With xanthan' : 'Without xanthan' });
    }
    this.cam = [6, 23.5, 104, 0, 17.5, 0]; this.set(24);
  }
  set(hours) {
    const t = clamp(hours / 24, 0, 1);
    for (const { gum, pts, m } of this.sets) { pts.forEach((p, i) => { const start = 0.34 * p.s * smoothstep(t, 0, 0.12); const s = gum ? start * (1 + 0.35 * t) : p.big ? Math.min(start + 1.45 * p.s * smoothstep(t, 0.1, 1), (11.7 - Math.hypot(p.x, p.y)) / 1.2) : start * (1 - smoothstep(t, 0.15 + p.h * 0.3, 0.5 + p.h * 0.45)); m.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.y, 0), q4.setFromEuler(e4.set(...p.rot)), new THREE.Vector3(s, s * (p.big ? 0.8 : 1), s).max(new THREE.Vector3(1e-4, 1e-4, 1e-4)))); }); m.instanceMatrix.needsUpdate = true; }
  }
}

export const MACRO = { protein: '#e4572e', carbs: '#fff4d6', fat: '#4d7cc9' };
export class Macros { // one block is one gram, stacked in the tub
  constructor(env) { this.scene = studio(env); this.tub = M.makeTub(); this.scene.add(this.tub.g); this.labels = []; this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.34, 1.34, 1.34), new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.5 }), 200); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.scene.add(this.m); this.cam = [12, 22, 42, 0, 5, 0]; this.t = 9; }
  set(r, colour) {
    this.scene.background.set(colour); this.t = 0; const c = new THREE.Color(), cells = []; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(z) < 4) cells.push([x, z]);
    this.blocks = [['protein', r.protein_g], ['carbs', r.carbs_g], ['fat', r.fat_g]].flatMap(([k, n]) => Array(Math.round(n || 0)).fill(k)).slice(0, 200);
    this.blocks.forEach((k, i) => this.m.setColorAt(i, c.set(MACRO[k]))); if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; this.cells = cells; this.frame(0);
  }
  frame(dt) {
    this.t += dt; const n = this.blocks.length;
    for (let i = 0; i < 200; i++) { const on = i < n, t = this.t - i * 0.035, [x, z] = this.cells[(i * 8) % 21], y = 0.85 + Math.floor(i / 21) * 1.45; m4.makeScale(on && t > 0 ? 1 : 1e-5, on && t > 0 ? 1 : 1e-5, on && t > 0 ? 1 : 1e-5).setPosition(x * 1.45, Math.max(y, y + 16 - 45 * t * t), z * 1.45); this.m.setMatrixAt(i, m4); }
    this.m.instanceMatrix.needsUpdate = true; return this.t < n * 0.035 + 1;
  }
}

export const PARTS = [
  { id: 'head', name: 'Motor and panel', off: [0, 9, 0], at: [4.5, 33, 10.8], text: 'Drives the paddle and holds the seven programmes plus Re-spin. Four lights show progress. A blinking Install light means the bowl isn’t locked in; a steady one means the paddle isn’t fitted right.' },
  { id: 'lid', name: 'Outer bowl lid', off: [0, 14.5, 26], at: [6, 20, 5.9], text: 'Holds the paddle and seals the bowl. Hold the latch on top to push the paddle in or let it out. Turn clockwise to lock. Leave it out of the bowl until the paddle is in.' },
  { id: 'paddle', name: 'Paddle', off: [0, 9.5, 26], at: [4, 18, 5.9], text: 'The blade. It spins while moving down through the frozen block, shaving it into tiny flakes, then comes back up. It should feel slightly loose once clipped in.' },
  { id: 'tub', name: 'Pint tub', off: [0, 5.5, 26], at: [-5, 13, 5.9], text: 'Holds 473 ml. Fill it below the MAX FILL line and freeze it level for 24 hours, because the blade needs a flat top to start on.' },
  { id: 'bowl', name: 'Outer bowl', off: [0, -7.5, 26], at: [10, 14, 5.9], text: 'Carries the tub. Put it on with the handle centred under the panel, then twist right until it clicks. That is what lifts the pint up to the motor.' },
  { id: 'base', name: 'Base and release button', off: [0, 0, 0], at: [-6, 4, 11], text: 'The platform rises when you twist the handle. To get the bowl out, hold the release button on the left and twist the handle back to the centre.' },
];
export class Parts {
  constructor(env) {
    this.scene = studio(env); this.scene.background.set('#86d0bb'); const m = M.makeMachine(), bowl = M.makeBowl(), lid = M.makeOuterLid(), paddle = M.makePaddle(), tub = M.makeTub(); m.shaft.visible = false; m.panel({ power: 1, prog: '', leds: 0, install: 0 }); m.platform.position.y = PLACE.high;
    const wrap = (...o) => { const g = new THREE.Group(); g.add(...o); this.scene.add(g); return g; }; const at = (o, y) => { o.position.set(0, y, PLACE.axis); return o; }; bowl.rotation.y = lid.rotation.y = Math.PI / 2; const col = new THREE.Group(); col.add(m.base, m.tower, m.platform);
    this.g = { head: wrap(m.head), lid: wrap(at(lid, PLACE.high + PLACE.rim)), paddle: wrap(at(paddle, PLACE.high + PLACE.rim - PLACE.rest)), tub: wrap(at(tub.g, PLACE.high + 0.05)), bowl: wrap(at(bowl, 8.25)), base: wrap(col) };
    this.e = 0; this.goal = 1; this.sel = 'paddle'; this.labels = PARTS.map((p) => ({ pos: new THREE.Vector3(), html: p.name, act: 'part', k: p.id, part: p })); this.cam = [58, 43, 124, 0, 23, 11]; this.frame(0);
  }
  frame(dt) { const d = this.goal - this.e; this.e = Math.abs(d) < 0.002 ? this.goal : this.e + d * Math.min(1, dt * 4); const k = smoothstep(this.e, 0, 1); for (const l of this.labels) { const p = l.part; this.g[p.id].position.set(...p.off.map((v) => v * k)); l.pos.set(...p.at).add(this.g[p.id].position); l.on = p.id === this.sel; } return this.e !== this.goal; }
  pick(ray) { const hits = ray.intersectObjects(Object.values(this.g), true); for (const h of hits) { let o = h.object; while (o.parent && !Object.values(this.g).includes(o)) o = o.parent; return Object.keys(this.g).find((k) => this.g[k] === o); } }
}
