// One complete kitchen: give it a film and a time and it poses everything. Two of these run side by side.
import * as THREE from 'three';
import { PLACE, AREA, JUG_AREA, TUB_LID, jugPlane, build } from './timeline.js';
import { info, volume, toLin } from './ingredients.js';
import { Pint, Pieces, streaksFor, rng, foodMaterial, TUB_R, JUG_R } from './contents.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import * as M from './machine.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const TIPPED = new THREE.Vector3(-0.565, 0, 0.825).normalize(), V = (a) => new THREE.Vector3(...a), m4 = new THREE.Matrix4(), hash = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };

export function makeEnv(renderer) { // a soft room plus tall light panels, so metal and plastic pick up clean upright highlights
  const room = new RoomEnvironment(); for (const [x, y, z, w, h, k] of [[-9, 3, 8, 2.4, 13, 9], [10.5, 3, 4, 1.6, 13, 7], [2, 2, 12.5, 3, 5, 2.2], [-11, 2, -6, 2, 12, 5]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); p.material.color.setScalar(k); p.position.set(x, y, z); p.lookAt(0, y, 0); room.add(p); }
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(room, 0.025).texture; gen.dispose(); return t;
}
// Soft darkening where something rests on the counter.
let blot; const TINT = '#1c1311';
export function contact(w, d, k = 0.5) {
  if (!blot) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.shadowColor = '#000'; x.shadowBlur = 26; x.shadowOffsetX = 400; x.fillStyle = '#000'; for (let i = 0; i < 2; i++) { x.beginPath(); x.roundRect(-400 + 30, 30, 68, 68, 26); x.fill(); } blot = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.88, d * 1.88), new THREE.MeshBasicMaterial({ map: blot, color: TINT, transparent: true, opacity: k, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.renderOrder = 1; m.name = 'contact shadow'; return m;
}
export function studio(env, wall) { // seamless backdrop, soft sun, and a wall behind the counter if asked for
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#86d0bb'); scene.environment = env; scene.environmentIntensity = 0.75;
  const sun = new THREE.DirectionalLight('#fff3e2', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1280); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.2;
  const fill = new THREE.DirectionalLight('#eef2f7', 0.95); fill.target = sun.target; scene.add(fill); // cool light from low on the right keeps the dark side readable
  Object.assign(sun.shadow.camera, { left: -78, right: 48, top: 52, bottom: -52, near: 1, far: 220 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShadowMaterial({ opacity: 0.2, color: '#1c1311' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.name = 'counter';
  scene.add(sun, sun.target, floor);
  if (wall != null) { floor.position.z = 600 + wall; const w = new THREE.Mesh(floor.geometry, new THREE.ShadowMaterial({ opacity: 0.13, color: TINT })); w.position.set(0, 600, wall); w.receiveShadow = true; w.name = 'wall'; scene.add(w); }
  scene.userData.aim = (x, z = 4) => { sun.position.set(x - 34, 70, z + 44); fill.position.set(x + 46, 16, z - 34); sun.target.position.set(x, 4, z); }; scene.userData.aim(0); return scene;
}

const ridge = (x, y, z) => Math.sin(y * 17 + Math.sin(Math.atan2(z, x) * 2 + 1) * 1.4 * Math.sqrt(Math.max(0, 1 - y * y)) + x * 3) * 0.022 + Math.sin(x * 23 + z * 19 + y * 7) * 0.003;
function dripShape(len, fat, id) { // out of the ice cream, over the rim, down the cone
  const cone = (y) => 0.35 + 0.258 * (y - 3) + 0.09, end = 15.1 - 0.969 * len, pts = [[2.9, 15.7], [3.25, 15.42], [3.6, 15.26], [3.74, 15], [3.6, 14.7]]; for (let k = 1; k <= 5; k++) { const y = 14.7 + ((end - 14.7) * k) / 5; if (y < 14.6) pts.push([cone(y), y, 0.2 * Math.sin(k * 1.9 + id * 2.3)]); }
  const c = new THREE.CatmullRomCurve3(pts.map(([r, y, x = 0]) => new THREE.Vector3(x, y, r)), false, 'centripetal'), g = new THREE.TubeGeometry(c, 48, 1, 10), P = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= 48; i++) { c.getPointAt(i / 48, q); const w = (0.17 + 0.1 * (i / 48) + 0.03 * Math.sin(i * 0.35 + id)) * fat; for (let k = 0; k <= 10; k++) { const n = i * 11 + k; v.fromBufferAttribute(P, n).sub(q); P.setXYZ(n, q.x + v.x * w, q.y + v.y * w * 0.75, q.z + v.z * w * 0.75); } } g.computeVertexNormals(); return { c, g };
}

const seedOf = (r) => [...String(r.number)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
export function pintState(film, T, wedge = 1) { // what the food in the tub looks like at time T
  const g = (p) => film.tr.get(p, T);
  return { level: g('ml') / AREA, mound: 0, vortex: 0, time: T, powdery: g('powdery'), swirl: g('swirl'), icy: g('icy'), gummy: g('gummy'), soupy: g('soupy'), slant: g('slant') * g('frozen'), dent: g('dent'), hole: g('hole'), pool: g('pool'), poolCol: g('poolCol'), mixed: g('mixed'), wedge: g('wedge') * wedge, frozen: g('frozen'), cut: g('cut'), blend: 1, liquid: film.final, final: film.final, powder: film.final, streaks: film.streaks, seed: seedOf(film.r) };
}

// A small finished (or frozen) pint for shelves and the weekly plan.
let tubProto;
export function miniPint(r, frozen) {
  const film = build(r), g = new THREE.Group(); film.streaks = streaksFor(r); tubProto ||= M.makeTub();
  const T = frozen ? film.segs.load[0] : film.doneT, s = pintState(film, T), p = new Pint(TUB_R, true); p.update(s); const tub = tubProto.g.clone(); g.add(p.mesh, tub);
  const junk = [p.geo, p.mat];
  if (frozen) { const l = tubProto.lid.clone(); l.position.y = TUB_LID; g.add(l); const f = tub.children.find((c) => c.name === 'frost'); f.visible = true; f.material = f.material.clone(); f.material.uniforms.amount.value = 0.3; junk.push(f.material); }
  else { let lift = 0; film.adds.forEach((a, i) => { if (a.phase !== 'mix' || a.k.look !== 'pieces') return; a.lift = lift; lift += 1.4; const q = new Pieces(a, film, i + 5); q.update(T, s, p); g.add(q.mesh); junk.push(q); }); }
  g.userData.dispose = () => junk.forEach((j) => j.dispose()); return g;
}

export class Stage {
  constructor(env) {
    const s = this.scene = studio(env, PLACE.wall);
    Object.assign(this, { machine: M.makeMachine(), bowl: M.makeBowl(), outerLid: M.makeOuterLid(), paddle: M.makePaddle(), tub: M.makeTub(), scale: M.makeScale(), blender: M.makeBlender(), freezer: M.makeFreezer(), win: M.makeWindow(), spoon: M.makeSpoon(), scoop: M.makeScoop(), cone: M.makeCone() });
    this.scale.g.position.set(PLACE.scale[0], 0, PLACE.scale[2]); this.blender.g.position.set(PLACE.scale[0], 3, PLACE.scale[2]);
    this.freezer.g.position.set(PLACE.freezer[0], 0, PLACE.freezer[2] - 1); this.win.g.position.set(...PLACE.window); this.cone.position.set(...PLACE.cone);
    this.food = new THREE.Group(); this.pint = new Pint(); this.food.add(this.pint.mesh);
    this.jugPint = new Pint(JUG_R); this.blender.jug.add(this.jugPint.mesh);
    s.add(this.machine.g, this.bowl, this.outerLid, this.paddle, this.tub.g, this.tub.lid, this.scale.g, this.blender.g, this.blender.jug, this.blender.lid, this.freezer.g, this.win.g, this.spoon, this.scoop, this.cone, this.food);
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.7, 1, 20), new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 0.6 })); this.stream.castShadow = true; this.bead = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), this.stream.material); this.stream.add(this.bead);
    { // the liquid curling over the lip, in units of the stream's width
      const c = new THREE.CatmullRomCurve3([[1.7, 0.5], [1.25, 0.5], [0.8, 0.36], [0.26, -0.2], [0.02, -1.1], [0, -2.1]].map(([x, y]) => new THREE.Vector3(x, y, 0))), g = new THREE.TubeGeometry(c, 30, 1, 18), P = g.attributes.position, q = new THREE.Vector3();
      for (let i = 0; i <= 30; i++) { c.getPointAt(i / 30, q); const k = smoothstep(i / 30, 0, 0.75), u = 0.34 + 0.66 * k, v = 0.95 + 0.05 * k; for (let j = 0; j <= 18; j++) { const n = i * 19 + j; P.setXYZ(n, q.x + (P.getX(n) - q.x) * u, q.y + (P.getY(n) - q.y) * u, P.getZ(n) * v); } }
      g.computeVertexNormals(); this.bend = new THREE.Mesh(g, this.stream.material); this.bend.castShadow = true; s.add(this.bend); }
    const inst = (r, n, m) => { const x = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 6, 5), m, n); x.frustumCulled = false; s.add(x); return x; };
    this.dust = inst(1, 130, new THREE.MeshStandardMaterial({ roughness: 1 })); this.snow = inst(0.13, 90, new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.add(this.stream);
    // the scooped ball, its drizzle and its drips
    this.ball = new THREE.Group(); this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(3.7, 112, 72), foodMaterial()); this.ballMesh.castShadow = this.ballMesh.receiveShadow = true; this.ball.add(this.ballMesh); s.add(this.ball);
    this.ball0 = this.ballMesh.geometry.attributes.position.array.slice(); this.ballMesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.ball0.length), 3)); this.ballMesh.geometry.setAttribute('crumb', new THREE.BufferAttribute(new Float32Array(this.ball0.length / 3), 1));
    const pts = []; for (let i = 0; i <= 200; i++) { const u = i / 200, a = u * 17, q = 0.12 + 1.0 * u + 0.09 * Math.sin(a * 2.3), d = new THREE.Vector3(Math.sin(q) * Math.sin(a), Math.cos(q), Math.sin(q) * Math.cos(a)); pts.push(d.multiplyScalar(3.7 * (1 + ridge(d.x, d.y, d.z)) + 0.07)); } // follows the ball's own ripples
    this.path = new THREE.CatmullRomCurve3(pts); this.drizzle = new THREE.Mesh(new THREE.TubeGeometry(this.path, 420, 0.2, 8), new THREE.MeshPhysicalMaterial({ roughness: 0.15, clearcoat: 1 })); this.drizzle.castShadow = true; this.ball.add(this.drizzle); this.ends = [0, 1].map(() => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), this.drizzle.material); this.drizzle.add(e); return e; });
    this.drips = []; this.dripMat = new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 0.8 });
    for (let i = 0; i < 9; i++) { const g = new THREE.Group(), d = dripShape(i ? 1.5 + hash(i + 4) * 5.5 : 9.1, 0.85 + 0.3 * hash(i + 2), i); g.rotation.y = (i * Math.PI * 2) / 9 + 0.25 * hash(i); // the longest one runs down to the holder and pools there
      g.position.set(PLACE.cone[0], 0, PLACE.cone[2]); const run = new THREE.Mesh(d.g, this.dripMat), tip = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 12), this.dripMat); run.castShadow = tip.castShadow = true; g.add(run, tip); s.add(g); this.drips.push({ g, run, tip, c: d.c, wait: hash(i + 8) * 0.45 }); }
    this.puddle = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 12), this.dripMat); this.puddle.position.set(PLACE.cone[0], 5.93, PLACE.cone[2]); this.puddle.receiveShadow = true; s.add(this.puddle);
    this.jars = {}; this.pieces = [];
    const under = (w, d, x, z, k) => { const c = contact(w, d, k); c.position.x = x; c.position.z = z; s.add(c); return c; }; under(16.5, 27, 0, 0, 0.45); under(15, 17.5, PLACE.scale[0], PLACE.scale[2] + 1.5, 0.5); under(23, 19, PLACE.freezer[0], PLACE.freezer[2] - 1, 0.6);
    this.shade = { cone: under(8, 8, PLACE.cone[0], PLACE.cone[2], 0.55), tub: under(9.4, 9.4, 0, 0, 0), bowl: under(12.4, 12.4, 0, 0, 0), lid: under(14.4, 14.4, 0, 0, 0) };
  }
  jar(id, k) { return (this.jars[id] ||= (() => { const j = M.makeContainer(k); j.g.visible = false; this.scene.add(j.g); return j; })()); }
  load(r, fault) {
    this.film = build(r, fault); this.recipe = r; const f = this.film; f.streaks = streaksFor(r); f.blendCols = r.base.filter((i) => info(i).tint > 1.7 && i.id !== 'whey').map((i) => toLin(info(i).col));
    this.pieces.forEach((p) => { p.mesh.removeFromParent(); p.dispose(); }); this.pieces = []; let lift = 0;
    const seed = [...String(r.number)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 99991;
    f.adds.forEach((a, i) => { if (a.k.look !== 'pieces') return; const mix = a.phase === 'mix'; if (mix) { a.lift = lift; lift += 1.4; } const p = new Pieces(a, f, seed + i, mix ? TUB_R : JUG_R); this.pieces.push(p); (mix ? this.food : this.blender.jug).add(p.mesh); });
    this.paintBall(r); const d = info({ id: f.topping }).col; this.drizzle.material.color.set(d); this.dripMat.color.setRGB(...f.final); return f;
  }
  paintBall(r) {
    const f = this.film, P = this.ballMesh.geometry.attributes.position, C = this.ballMesh.geometry.attributes.color, o = this.ball0, st = f.streaks;
    for (let i = 0; i < P.count; i++) {
      const x = o[i * 3] / 3.7, y = o[i * 3 + 1] / 3.7, z = o[i * 3 + 2] / 3.7, a = Math.atan2(z, x);
      const rg = ridge(x, y, z), skirt = y < -0.35 ? (0.1 + 0.06 * Math.sin(a * 9) + 0.04 * Math.sin(a * 17)) * smoothstep(-y, 0.35, 0.6) : 0, k = 1 + rg + skirt;
      P.setXYZ(i, o[i * 3] * k, o[i * 3 + 1] * lerp(1, 0.85, smoothstep(-y, 0.35, 0.75)) * (1 + rg), o[i * 3 + 2] * k);
      const v = 1 + rg * 2.4; C.setXYZ(i, ...f.final.map((b) => b * v));
    }
    this.ballMesh.material.userData.set({ mixed: 1, streaks: st, blend: 1, seed: seedOf(r) }); P.needsUpdate = C.needsUpdate = true; this.ballMesh.geometry.computeVertexNormals();
    if (this.bits) { this.bits.removeFromParent(); this.bits.dispose(); this.bits = null; }
    const mix = r.mix_in.filter((i) => info(i).look === 'pieces'); if (mix.length) { const a = this.film.adds.find((x) => x.phase === 'mix' && x.k.look === 'pieces'), p = new Pieces(a, this.film, 5), n = Math.min(p.p.length, 11), ran = rng(21), q = new THREE.Quaternion();
      for (let i = 0; i < p.p.length; i++) { const th = ran() * 6.28, ph = 0.35 + ran() * 1.35, pos = new THREE.Vector3(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)).multiplyScalar(3.62); p.mesh.setMatrixAt(i, m4.compose(pos, q.setFromEuler(new THREE.Euler(ran() * 6, ran() * 6, 0)), new THREE.Vector3().setScalar(i < n ? p.rad * 0.75 : 1e-5))); }
      p.mesh.instanceMatrix.needsUpdate = true; this.bits = { mesh: p.mesh, removeFromParent: () => p.mesh.removeFromParent(), dispose: () => p.dispose() }; this.ball.add(p.mesh); }
  }
  pose(T, opt = {}) {
    const film = this.film, g = (p) => film.tr.get(p, T), { machine, bowl, outerLid, paddle, tub, food, blender, freezer, spoon, stream, dust, snow } = this, bowlP = V(g('bowl')), inB = g('inBowl');
    const bg = g('bg'); this.scene.background.setRGB(...bg);
    machine.panel({ power: g('power'), prog: g('prog'), leds: g('leds'), install: g('install') }); machine.platform.position.y = g('plat');
    const buzz = g('noise') * Math.sin(T * 90) * 0.02, busy = g('prog') !== ''; machine.g.position.x = busy ? buzz : 0;
    bowl.position.copy(bowlP); if (busy) bowl.position.x += buzz; bowl.rotation.y = g('twist') * Math.PI / 2;

    const from = V(g('tub')), seat = bowlP.clone().add(new THREE.Vector3(0, 0.05, 0)), tubP = from.clone().lerp(seat, smoothstep(inB, 0.28, 0.72)); tubP.y = inB < 0.5 ? lerp(from.y, 12.4, smoothstep(inB, 0, 0.3)) : lerp(12.4, seat.y, smoothstep(inB, 0.7, 1)); // up, across, then down inside the bowl
    tub.g.position.copy(tubP); food.position.copy(tubP); tub.g.rotation.y = 0.35 + g('turn'); food.rotation.y = g('turn'); tub.frost.material.uniforms.amount.value = g('frost') * 0.85; tub.frost.visible = g('frost') > 0.01;
    const w = g('warn'); tub.warn(w * (T < film.pour[1] + 2.5 ? 0.65 + 0.35 * Math.sin(T * 14) : 0.8));
    const tl = g('tubLid'); tub.lid.position.set(tubP.x, tubP.y + TUB_LID + (1 - tl) * 16, tubP.z); tub.lid.visible = tl > 0.02; tub.lid.scale.setScalar(Math.min(1, tl * 4));

    const o = g('outer'), on = bowlP.clone().add(new THREE.Vector3(0, PLACE.rim, 0)), lp = V(PLACE.lid).lerp(on, clamp((o - 0.1) / 0.75, 0, 1)); lp.y = lerp(PLACE.lid[1], on.y, o) + Math.sin(Math.PI * o) * 10.5;
    outerLid.position.copy(lp); outerLid.rotation.y = g('twist') * Math.PI / 2 + (1 - g('outerRot')) * 0.42;
    paddle.position.set(lp.x, lerp(lp.y - PLACE.rest, tubP.y + 0.42, g('paddle')), lp.z); paddle.rotation.y = -g('spin');
    const locked = g('twist') > 0.98 && o > 0.99; machine.shaft.visible = locked; if (locked) { const h = 21 - paddle.position.y; machine.shaft.scale.y = h; machine.shaft.position.y = paddle.position.y + h / 2; }

    // food in the tub
    const s = pintState(film, T, opt.cutaway === false ? 0 : 1); this.pint.update(s);
    // blender: jug lifts off its base and tips over the pint, liquid staying level
    const pr = g('pour'), tip = g('tip'), blending = g('noise') * (T < film.pour[0] ? 1 : 0), jug = blender.jug, lip = new THREE.Vector3(-6.3, 17.05, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), tip);
    jug.position.copy(V(PLACE.jug)).lerp(new THREE.Vector3(PLACE.tub[0] + 1, 21, PLACE.tub[2]).sub(lip), pr); jug.position.y += Math.sin(Math.PI * pr) * 4.6; jug.rotation.z = tip; if (blending) jug.position.x += Math.sin(T * 80) * 0.03;
    blender.blades.rotation.y = blending ? T * 40 : 0; const jl = g('jugLid'); blender.lid.visible = jl > 0.02; blender.lid.position.set(jug.position.x, jug.position.y + 17 + (1 - jl) * 14, jug.position.z); blender.lid.scale.setScalar(Math.min(1, jl * 4));
    const jlv = g('jml') / JUG_AREA, js = { level: jlv, tilt: tip > 0.01 ? tip : 0, off: tip > 0.01 ? jugPlane(g('jml'), tip) : 0, mound: g('mound'), vortex: blending * 7 * Math.min(1, jlv / 3), time: T, powdery: 0, swirl: 0, icy: 0, gummy: 0, soupy: 0, slant: 0, dent: 0, hole: 0, pool: 0, poolCol: film.final, mixed: 0, wedge: 0, frozen: 0, cut: 0, blend: g('blend'), liquid: g('liq'), final: film.final, powder: g('moundCol'), streaks: [], blendCols: film.blendCols };
    this.jugPint.update(js); for (const p of this.pieces) p.phase === 'base' ? p.update(T, js, this.jugPint) : p.update(T, s, this.pint);

    // spoon: digs the hole, later stands in the finished pint
    const dig = g('dig'), eat = g('spoon'); spoon.visible = (dig || eat) > 0.01;
    if (dig) { spoon.position.set(tubP.x + Math.sin(T * 9) * 0.9, tubP.y + lerp(20, 3, dig), tubP.z); spoon.rotation.set(-Math.PI / 2, 0, 0); }
    else { const a = g('turn') + 1.1; spoon.position.set(tubP.x + Math.sin(a) * 1.7, tubP.y + lerp(22, s.level - 0.6, eat), tubP.z + Math.cos(a) * 1.7); spoon.rotation.set(-Math.PI / 2 + 0.32, a, 0, 'YXZ'); }

    // pouring
    let read = '0 g'; for (const j in this.jars) this.jars[j].g.visible = false; stream.visible = dust.visible = this.bend.visible = false;
    const flowing = (col, x, z, top, surf, width, a, b, turn = 0) => { const y1 = lerp(top, surf, smoothstep(T, a - 0.1, a + 0.15)), y0 = lerp(top, surf, smoothstep(T, b - 0.1, b + 0.12)); const curl = T < b - 0.08 && top - y1 > width * 2.1, head = curl ? y0 - width * 2 : y0, len = Math.max(0.01, head - y1); this.bend.visible = curl; this.bend.position.set(x, top, z); this.bend.scale.setScalar(width); this.bend.rotation.y = turn;
      stream.visible = head - y1 > 0.05; stream.material.color.set(col); stream.scale.set(width, len, width); stream.position.set(x, (head + y1) / 2, z); this.bead.visible = !curl; this.bead.position.y = 0.5; this.bead.scale.set(1, (width * 0.9) / len, 1); };
    const add = film.adds.find((a) => T >= a.t && T < a.t + a.d);
    if (add) {
      const { k, ing } = add, x = (T - add.t) / add.d, flow = clamp((T - add.on) / (add.off - add.on), 0, 1), base = add.phase === 'base', at = base ? jug.position : tubP, top = at.y + (base ? 21 : k.look === 'spoon' ? 11.5 : add.phase === 'splash' ? 12.3 : 14), cx = at.x, surf = at.y + (base ? jlv : s.hole > 0.5 ? 0.6 : s.level) - 0.1;
      if (k.look !== 'pieces') {
        const j = this.jar(k.look + ing.id, k), inn = smoothstep(x, 0, 0.24), out = smoothstep(x, 0.8, 1), tilt = inn * (1 - out); j.g.visible = true;
        const away = 1 - inn + out, near = add.phase === 'splash'; j.g.position.set(cx + 0.6 + away * (near ? 20 : 30), top + away * 12, at.z); j.g.scale.setScalar(near ? 0.7 : 1); j.g.rotation.y = near ? 1.1 : 0; j.body.rotation.z = tilt * (near ? 1.75 : k.look === 'bottle' ? 1.95 : k.look === 'spoon' ? 0.9 : 1.75); j.empty(k.look === 'spoon' || k.look === 'scoop' ? flow : Math.min(1, flow * 1.1));
        if (T > add.on - 0.1 && T < add.off + 0.12) {
          if (k.powder) { dust.visible = true; dust.material.color.set(k.col); const n = Math.min(130, 24 + volume(ing) * 5);
            for (let i = 0; i < 130; i++) { const ph = (T * 2.6 + hash(i)) % 1, h = lerp(top, surf, ph * ph), sp = 0.35 + ph * 1.1, a = hash(i + 50) * 6.28, z = i < n ? 0.09 + hash(i + 9) * 0.13 : 0; m4.makeScale(z, z, z).setPosition(cx + 0.2 + Math.cos(a) * sp * hash(i + 3), h, at.z + Math.sin(a) * sp * hash(i + 3)); dust.setMatrixAt(i, m4); } dust.instanceMatrix.needsUpdate = true;
          } else { const w = ing.id === 'yoghurt' ? 0.95 : k.look === 'bottle' && ing.amount > 40 ? 0.6 : 0.28, z = k.slim ? 0.72 : 1, [lx, ly] = near ? [0.18, -1] : k.look === 'bottle' ? [0.6 + 0.54 * z, -1.35 * z] : k.look === 'spoon' ? [0.43, -0.25] : [0.64, -0.2], off = lx - 0.95 * w;
            near ? flowing(k.col, cx + 0.6 + off * Math.cos(1.1), at.z - off * Math.sin(1.1), top + ly, Math.max(surf, at.y + 0.1), w, add.on, add.off, 1.1) : flowing(k.col, cx + off, at.z, top + ly, Math.max(surf, at.y + 0.1), w, add.on, add.off); }
        }
      }
      if (base) read = ing.unit === 'pinch' ? 'pinch' : `${(ing.amount * flow).toFixed(ing.amount < 5 ? 1 : 0)} ${ing.unit.slice(0, 6)}`;
    }
    if (T > film.pour[0] - 0.2 && T < film.pour[1] + 0.2) { flowing('#fff', PLACE.tub[0] + 0.32, PLACE.tub[2], 21, tubP.y + s.level - 0.1, 0.75, film.pour[0], film.pour[1]); stream.material.color.setRGB(...film.final); }
    this.scale.show(read);
    freezer.show(g('hours')); this.win.show(g('hours')); freezer.door.rotation.y = g('door') * 1.85; freezer.light.intensity = 60 + 240 * g('cold'); freezer.frost.material.uniforms.amount.value = g('frost') * (g('cold') > 0.5 ? 0.72 : 0.4);
    const cold = g('cold'); snow.visible = cold > 0.02;
    if (snow.visible) { for (let i = 0; i < 90; i++) { const y = 22 - ((T * (1.6 + hash(i)) + hash(i + 7) * 17) % 17); m4.makeScale(cold, cold, cold).setPosition(PLACE.freezer[0] + (hash(i + 1) - 0.5) * 19 + Math.sin(T + i) * 0.4, y, PLACE.freezer[2] + (hash(i + 2) - 0.5) * 14); snow.setMatrixAt(i, m4); } snow.instanceMatrix.needsUpdate = true; }

    // the scoop, the cone, the melt
    const ball = g('ball'), placed = g('placed'), melt = g('melt'), sc = g('scoop'), sp = V(g('scoopAt')), late = T > film.doneT + 2; this.cone.visible = late; this.scoop.visible = sc > 0.01; this.scoop.scale.setScalar(Math.max(0.01, sc));
    this.scoop.position.set(tubP.x + sp.x, tubP.y + sp.y + 0.2, tubP.z + sp.z); const dip = 8.65 - sp.y, up = placed ? 0 : Math.atan2((dip + Math.hypot(dip, 2)) / 2, 4.4); this.scoop.rotation.set(0, -0.6, up); this.ball.quaternion.setFromAxisAngle(TIPPED, up); if (this.bits) this.bits.mesh.visible = !!placed; // the handle lifts clear of the tub's rim and the cone
    this.ball.visible = ball > 0.02; if (placed) this.ball.position.set(PLACE.cone[0], 16.85 - melt * 0.45, PLACE.cone[2]); else this.ball.position.copy(this.scoop.position);
    this.ball.scale.set((0.35 + 0.65 * ball) * (1 + 0.1 * melt), (0.35 + 0.65 * ball) * (1 - 0.24 * melt), (0.35 + 0.65 * ball) * (1 + 0.1 * melt)); this.ballMesh.material.roughness = lerp(0.6, 0.16, melt); this.ballMesh.material.clearcoat = melt;
    const dz = g('drizzle'); this.drizzle.visible = dz > 0.005; { const n = Math.floor(420 * dz); this.drizzle.geometry.setDrawRange(0, n * 48); this.path.getPointAt(0, this.ends[0].position); this.path.getPointAt(n / 420, this.ends[1].position); }
    if (dz > 0.005 && dz < 1) { const p = this.path.getPointAt(dz).multiply(this.ball.scale).add(this.ball.position), j = this.jar('drizzle' + film.topping, { ...info({ id: film.topping }), look: 'spoon' }); j.g.visible = true; j.g.position.set(p.x + 0.3, 23.4, p.z); j.g.scale.setScalar(1); j.empty(dz); j.body.rotation.z = 0.85; stream.visible = true; stream.material.color.set(info({ id: film.topping }).col); stream.scale.set(0.2, 23.25 - p.y, 0.2); stream.position.set(p.x, (23.25 + p.y) / 2, p.z); this.bead.visible = true; this.bead.position.y = 0.5; this.bead.scale.set(1.25, 0.18 / (23.25 - p.y), 1.1); }
    for (const d of this.drips) { const n = Math.floor(48 * smoothstep(clamp((melt - d.wait) / 0.55, 0, 1), 0, 1)); d.g.visible = n > 3; d.run.geometry.setDrawRange(0, n * 60); d.c.getPointAt(n / 48, d.tip.position); const w = Math.min(1, n / 14); d.tip.scale.set(w, 1.35 * w, 0.75 * w); }
    const pd = smoothstep(melt, 0.7, 1); this.puddle.visible = pd > 0.01; this.puddle.scale.set(1.1 + 0.95 * pd, 0.16 * pd, 1.1 + 0.95 * pd);
    for (const [k, p, on] of [['tub', tubP, 1 - inB], ['bowl', bowlP, 1], ['lid', lp, 1 - o]]) { const c = this.shade[k]; c.position.x = p.x; c.position.z = p.z; c.material.opacity = 0.5 * on * Math.max(0, 1 - Math.max(0, p.y - (k === 'lid' ? 1 : 0)) / 5); c.visible = c.material.opacity > 0.01; } this.shade.cone.visible = late;
    this.scene.userData.aim(g('cam')[3] * 0.98);
    return { cam: g('cam'), bg, noise: g('noise'), load: g('paddle') };
  }
}
