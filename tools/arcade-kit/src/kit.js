// Arklon Arcade kit: one small shared shell for every game.
// Renderer that fits any screen, menus, settings, saves, sound, input, model helpers.
import * as T from './three-lite.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as FX from './fx.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const ICON = { pause: 'M8 5v14M16 5v14', gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', turnl: 'M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-2', turnr: 'M15 5l5 5-5 5M20 10H10a6 6 0 000 12h2' };
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

// ---------- saves ----------
const mem = {};
const store = {
  get(k, d) { try { const v = localStorage.getItem('arklon.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('arklon.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { delete mem[k]; try { localStorage.removeItem('arklon.' + k); } catch (e) {} }
};
const SET = Object.assign({ music: .5, sfx: .8, quality: 'auto', shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, buzz: true, lefty: false, saver: false, symbols: false }, store.get('settings', {}));
const saveSet = () => store.set('settings', SET);

// ---------- sound: everything is synthesised, so it costs no download ----------
let ac, master, mus, noiseBuf;
function audio() {
  if (ac) return ac;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); mus = ac.createGain();
    const comp = ac.createDynamicsCompressor(); master.connect(comp); mus.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    vols();
  } catch (e) {} return ac;
}
function vols() { if (ac) { master.gain.value = SET.sfx * .5; mus.gain.value = SET.music * .28; } }
function note(f, t, len, type = 'sine', vol = .5, out, slide = 0, att = .008) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out || master); o.start(t); o.stop(t + len + .02);
}
function hiss(t, len, freq, vol, out, q = 1, type = 'bandpass') {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out || master); s.start(t, Math.random()); s.stop(t + len + .02);
}
const SFX = {
  tap: t => note(660, t, .07, 'triangle', .3), pick: t => { note(520, t, .08, 'triangle', .4); note(780, t + .05, .1, 'triangle', .4); },
  coin: t => { note(988, t, .08, 'square', .14); note(1319, t + .07, .22, 'square', .14); }, good: t => [523, 659, 784].forEach((f, i) => note(f, t + i * .07, .22, 'triangle', .4)),
  win: t => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, t + i * .11, .34, 'triangle', .45)), lose: t => [440, 392, 330, 262].forEach((f, i) => note(f, t + i * .16, .34, 'triangle', .4)),
  bad: t => { note(196, t, .2, 'sawtooth', .18, 0, .7); note(147, t + .09, .22, 'sawtooth', .18, 0, .7); }, jump: t => note(300, t, .16, 'square', .14, 0, 2.1), big: t => { note(260, t, .3, 'square', .14, 0, 3.4); hiss(t, .25, 1800, .16); },
  thud: t => { note(120, t, .18, 'sine', .8, 0, .4); hiss(t, .1, 400, .3); }, boom: t => { note(90, t, .5, 'sine', 1, 0, .3); hiss(t, .5, 300, .8, 0, .6, 'lowpass'); }, pop: (t, p = 1) => { note(420 * p, t, .09, 'sine', .6, 0, 2.2); },
  whoosh: t => hiss(t, .3, 1100, .35), splash: t => { hiss(t, .4, 900, .5); note(500, t, .2, 'sine', .15, 0, .4); }, step: t => hiss(t, .05, 700, .2), bell: t => { note(1320, t, .9, 'sine', .3); note(2640, t, .5, 'sine', .1); },
  sizzle: t => hiss(t, .5, 4200, .18), purr: t => { for (let i = 0; i < 5; i++) note(150, t + i * .06, .05, 'triangle', .3); }, chirp: t => { note(900, t, .07, 'sine', .3, 0, 1.6); note(1200, t + .09, .09, 'sine', .3, 0, 1.4); }, horn: t => { note(233, t, .35, 'sawtooth', .16); note(294, t, .35, 'sawtooth', .12); }
};
const lastS = {};
function sfx(n, p) { if (!SET.sfx || !audio() || !SFX[n]) return; const t = ac.currentTime; if (t - (lastS[n] || -1) < .035) return; lastS[n] = t; SFX[n](t + .001, p); }
// A song is {bpm, root (midi), scale, chords:[degrees], lead:[degree|null x16], feel, inst}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], penta: [0, 2, 4, 7, 9], mixo: [0, 2, 4, 5, 7, 9, 10] };
let song, step = 0, nextT = 0;
const deg = (d, o = 0) => { const s = SCALES[song.scale || 'major'], n = s.length; return hz(song.root + o * 12 + s[((d % n) + n) % n] + 12 * Math.floor(d / n)); };
function musicTick() {
  if (!song || !ac || ac.state !== 'running' || !SET.music) return; const sp = 60 / song.bpm / 4; if (nextT < ac.currentTime - .3) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .16) {
    const s = step % 16, bar = Math.floor(step / 16), ch = song.chords[bar % song.chords.length], I = K.intensity, sw = s % 2 ? sp * (song.swing || 0) : 0, t = nextT + sw;
    if (s === 0) [0, 2, 4].forEach(k => note(deg(ch + k), t, sp * 15, song.pad || 'sine', .13, mus, 0, .12));
    if ((song.bass || [0, 6, 8, 14]).includes(s)) note(deg(ch, -1), t, sp * 3, 'triangle', .6, mus);
    if (song.arp && s % song.arp === 0) note(deg(ch + [0, 2, 4, 2, 7, 4, 2, 4][(s / song.arp) % 8], 1), t, sp * 2.4, song.inst || 'triangle', .15, mus);
    if (I > .25 && song.lead) { const l = song.lead[(bar % 2) * 16 + s] ?? song.lead[s % song.lead.length]; if (l != null) note(deg(l, 1), t, sp * 3, song.inst || 'triangle', .3, mus); }
    if (song.drums !== 0 && I > .4) { if (s % 8 === 0) note(110, t, .12, 'sine', .7, mus, .4); if (s % 8 === 4) hiss(t, .09, 1800, .22, mus); if (I > .7 && s % 2 === 0) hiss(t, .03, 7000, .12, mus); }
    if (song.onStep) song.onStep(s, t, bar); nextT += sp; step++;
  }
}
setInterval(musicTick, 60);

// ---------- materials, geometry, models ----------
const mats = new Map(), geos = new Map();
let toon = false, grad3;
function mat(c, o = {}) {
  const key = c + JSON.stringify(o) + toon; if (mats.has(key)) return mats.get(key);
  let m; const base = { color: c, transparent: o.o != null && o.o < 1, opacity: o.o ?? 1, side: o.back ? T.BackSide : o.two ? T.DoubleSide : T.FrontSide, depthWrite: o.dw ?? !(o.o < 1), vertexColors: !!o.vc };
  if (o.basic) m = new T.MeshBasicMaterial(base);
  else if (toon || o.toon) { if (!grad3) { grad3 = new T.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1); grad3.minFilter = grad3.magFilter = T.NearestFilter; grad3.needsUpdate = true; } m = new T.MeshToonMaterial({ ...base, gradientMap: grad3 }); }
  else m = new T.MeshStandardMaterial({ ...base, roughness: o.rough ?? .72, metalness: o.metal ?? 0, flatShading: !!o.flat });
  if (!o.basic) FX.surface(m, o.tx, o);
  if (o.e && m.emissive) { m.emissive.set(o.e === true ? c : o.e); m.emissiveIntensity = o.ei ?? .9; }
  m.userData.o = o; mats.set(key, m); return m;
}
const seg = () => K.lite ? .62 : 1;
const GEO = {
  box: (w, h, d, r = .06) => r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new T.BoxGeometry(w, h, d),
  ball: (r, w = 24, h = 16) => new T.SphereGeometry(r, Math.round(w * seg()), Math.round(h * seg())), dome: (r, a = .5) => new T.SphereGeometry(r, 24, 12, 0, TAU, 0, Math.PI * a),
  cyl: (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n), cone: (r, h, n = 18) => new T.ConeGeometry(r, h, n), cap: (r, h) => new T.CapsuleGeometry(r, h, 5, Math.round(16 * seg())),
  ring: (r, t, a = TAU, n = 28) => new T.TorusGeometry(r, t, 8, n, a), disc: (r, n = 32) => new T.CircleGeometry(r, n), plane: (w, h, a = 1, b = 1) => new T.PlaneGeometry(w, h, a, b), ico: (r, d = 0) => new T.IcosahedronGeometry(r, d),
  lathe: (pts, n = 24) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n),
  star: (r, d, n = 5, k = .5) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + Math.PI / 2, q = i % 2 ? r * k : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new T.ExtrudeGeometry(s, { depth: d, bevelSize: r * .06, bevelThickness: d * .2, bevelSegments: 1 }).center(); },
  shape: (pts, d, b = 0) => { const s = new T.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 8 }); }
};
function geo(k, a) { const key = k + JSON.stringify(a) + seg(); if (!geos.has(key)) { const g = GEO[k](...a); g.userData.shared = true; geos.set(key, g); } return geos.get(key); }
// K.m('ball',[1],'#f00',{p:[x,y,z],r:[rx,ry,rz],s:1|[..], ...material options}, parent)
function m(kind, args, color, o = {}, parent) {
  const { p, r, s, name, noshadow, ...mo } = o; if (!(color && color.isMaterial)) { const x = FX.guess(kind, color, mo); if (x) mo.tx = x; else delete mo.tx; } const mesh = new T.Mesh(typeof kind === 'string' ? geo(kind, args) : kind, color && color.isMaterial ? color : mat(color, mo)); place(mesh, o);
  mesh.castShadow = !noshadow && !(mo.o < 1) && !mo.basic; mesh.receiveShadow = !mo.basic && !noshadow; if (name) mesh.name = name; if (parent) parent.add(mesh); return mesh;
}
function place(x, { p, r, s } = {}) { if (p) x.position.set(...p); if (r) x.rotation.set(...r); if (s != null) Array.isArray(s) ? x.scale.set(...s) : x.scale.setScalar(s); return x; }
const g = (o = {}, parent) => { const x = place(new T.Group(), o); if (parent) parent.add(x); return x; };
// Bake a still group into one mesh per surface type. Hundreds of parts become a handful of draw calls.
function bake(root) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), sets = new Map();
  root.traverse(x => { if (!x.isMesh || x.isInstancedMesh || x.isSkinnedMesh || x.material.map) return; const o = x.material.userData.o || {}, k = JSON.stringify({ ...o, vc: 0 }) + x.castShadow; if (!sets.has(k)) sets.set(k, { o, shadow: x.castShadow, l: [] }); sets.get(k).l.push(x); });
  const out = new T.Group(); place(out); out.position.copy(root.position); out.quaternion.copy(root.quaternion); out.scale.copy(root.scale);
  sets.forEach(({ o, shadow, l }) => {
    let nv = 0, ni = 0; l.forEach(x => { nv += x.geometry.attributes.position.count; ni += x.geometry.index ? x.geometry.index.count : x.geometry.attributes.position.count; });
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0; const a = new T.Vector3(), nm = new T.Matrix3(), mx = new T.Matrix4();
    l.forEach(x => { mx.multiplyMatrices(inv, x.matrixWorld); nm.getNormalMatrix(mx); const ge = x.geometry, p = ge.attributes.position, n = ge.attributes.normal, vc = ge.attributes.color, hot = o.e && !o.basic ? 1.3 : 1, c = x.material.color, flip = mx.determinant() < 0;
      for (let j = 0; j < p.count; j++) { a.fromBufferAttribute(p, j).applyMatrix4(mx).toArray(P, (v + j) * 3); a.fromBufferAttribute(n, j).applyMatrix3(nm).normalize().toArray(N, (v + j) * 3); const q = (v + j) * 3; C[q] = c.r * hot; C[q + 1] = c.g * hot; C[q + 2] = c.b * hot; if (vc) { C[q] *= vc.getX(j); C[q + 1] *= vc.getY(j); C[q + 2] *= vc.getZ(j); } }
      const cnt = ge.index ? ge.index.count : p.count; for (let j = 0; j < cnt; j += 3) { const q = k => (ge.index ? ge.index.array[j + k] : j + k) + v; I[i++] = q(0); I[i++] = q(flip ? 2 : 1); I[i++] = q(flip ? 1 : 2); } v += p.count; });
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(P, 3)); ge.setAttribute('normal', new T.BufferAttribute(N, 3)); ge.setAttribute('color', new T.BufferAttribute(C, 3)); ge.setIndex(new T.BufferAttribute(I, 1));
    const { e, ...rest } = o, mm = mat('#ffffff', { ...rest, vc: true, ...(e && !o.basic ? { basic: true } : {}) }); const me = new T.Mesh(ge, mm); me.castShadow = shadow; me.receiveShadow = !o.basic; me.userData.own = true; out.add(me);
  });
  if (root.parent) { root.parent.add(out); root.parent.remove(root); } return out;
}
// Ink outline: a slightly fatter dark copy turned inside out.
function ink(baked, w = .035, c = '#1d1620') { (baked.isMesh ? [baked] : [...baked.children]).forEach(x => { if (!x.isMesh) return; const ge = new T.BufferGeometry(), p = x.geometry.attributes.position, n = x.geometry.attributes.normal, P = new Float32Array(p.count * 3); for (let i = 0; i < p.count * 3; i++) P[i] = p.array[i] + n.array[i] * w; ge.setAttribute('position', new T.BufferAttribute(P, 3)); ge.setAttribute('normal', n); ge.setIndex(x.geometry.index); const o = new T.Mesh(ge, mat(c, { basic: 1, back: 1 })); (baked.isMesh ? x : baked).add(o); if (baked.isMesh) return; }); return baked; }
// Draw one baked model many times. mats is a list of {p,r,s} or Matrix4.
function many(baked, list, shadow = true) { const o = new T.Group(), d = new T.Object3D(); (baked.isMesh ? [baked] : baked.children.filter(c => c.isMesh)).forEach(c => { const im = new T.InstancedMesh(c.geometry, c.material, list.length); list.forEach((q, i) => { if (q.isMatrix4) im.setMatrixAt(i, q); else { d.position.set(...(q.p || [0, 0, 0])); d.rotation.set(...(q.r || [0, 0, 0])); Array.isArray(q.s) ? d.scale.set(...q.s) : d.scale.setScalar(q.s ?? 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } }); im.castShadow = shadow && c.castShadow; im.receiveShadow = c.receiveShadow; im.computeBoundingSphere(); o.add(im); }); return o; }
function drop(x) { if (!x) return; if (x.parent) x.parent.remove(x); x.traverse(y => { if (y.geometry && !y.geometry.userData.shared) y.geometry.dispose(); if (y.userData.ownMat) { y.material.map && y.material.map.dispose(); y.material.dispose(); } }); }
// Eyes that blink and a small mouth; every character shares it.
function face(parent, { r = .1, gap = .3, y = 0, z = .5, look = 0, white = '#fff', dark = '#1b1410', mouth = true, my = -.2, mr = .09, lids } = {}) {
  const f = g({ p: [0, y, z] }, parent), eyes = [-1, 1].map(s => { const e = g({ p: [s * gap / 2, 0, 0] }, f); m('ball', [r, 14, 10], white, { s: [1, 1.1, .5], rough: .3, noshadow: 1 }, e); m('ball', [r * .56, 12, 8], dark, { p: [look * r * .3 - s * r * .12, 0, r * .36], s: [1, 1.1, .5], rough: .2, noshadow: 1 }, e); m('ball', [r * .18, 8, 6], '#ffffff', { p: [r * .15 - s * r * .1, r * .25, r * .62], basic: 1, noshadow: 1 }, e); if (lids) m('dome', [r * 1.12, .42], lids, { s: [1, 1, .7], r: [.25, 0, 0], noshadow: 1 }, e); return e; });
  let mo; if (mouth) mo = m('ring', [mr, mr * .24, Math.PI, 12], dark, { p: [0, my, -.02], r: [0, 0, Math.PI], noshadow: 1 }, f);
  const seed = Math.random() * 9; f.userData.tick = t => { const b = (t + seed) % 3.7; const k = b < .13 ? .12 : 1; eyes.forEach(e => e.scale.y = k); }; f.userData.mouth = mo; blinkers.push(f); return f;
}
const blinkers = [];
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function label(text, { size = .5, color = '#fff', bg, font = 800, flat, pad = 14 } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = `${font} 56px "Exo 2",system-ui,sans-serif`; x.font = F; const lines = String(text).split('\n'); c.width = Math.ceil(Math.max(...lines.map(l => x.measureText(l).width)) + pad * 2); c.height = 66 * lines.length + pad; x.font = F; if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 18); x.fill(); }
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach((l, i) => x.fillText(l, c.width / 2, pad / 2 + 36 + i * 66)); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const w = c.width / 66 * size, h = c.height / 66 * size;
  const o = flat ? new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide })) : new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true })); if (!flat) o.scale.set(w, h, 1); o.userData.ownMat = true; return o;
}
function sky(top, bottom, mid, o) { const t = FX.paintSky(top, bottom, mid, { ...(cfg.skyFx || {}), ...(o || {}) }); if (scene.background && scene.background.dispose) scene.background.dispose(); scene.background = t; }
// Foliage, ground cover, rocks. Each returns a plain mesh, ready to bake or repeat with K.many.
const GE2 = new Map(), ge2 = (k, f) => { if (!GE2.has(k)) { const x = f(); x.userData.shared = true; GE2.set(k, x); } return GE2.get(k); };
const leaf = (r, color, o = {}, parent) => { const { n = 190, size = .3, seed = 1, sq = .86, ...r2 } = o, N2 = Math.round(n * (K.lite ? .5 : 1)); return m(ge2('l' + [N2, size, seed, sq], () => FX.leaves(1, N2, size, seed, sq)), 0, color, { vc: 1, two: 1, soft: 1, tx: 0, rim: .6, ...r2, s: [].concat(r2.s ?? 1).length === 3 ? r2.s.map(v => v * r) : r * (r2.s ?? 1) }, parent); };
const tuft = (color, o = {}, parent) => { const { h = .3, n = 7, spread = .12, seed = 1, w = .03, ...r2 } = o; return m(ge2('t' + [h, n, spread, seed, w], () => FX.tuft(h, n, spread, seed, w)), 0, color, { vc: 1, two: 1, soft: 1, tx: 0, rim: .3, sway: .1, noshadow: 1, ...r2 }, parent); };
const rock = (r, color, o = {}, parent) => { const { seed = 1, rough = .28, det = 2, ...r2 } = o; return m(ge2('r' + [seed, rough, det], () => FX.rock(1, seed, rough, det)), 0, color, { tx: 'stone', ...r2, s: [].concat(r2.s ?? 1).length === 3 ? r2.s.map(v => v * r) : r * (r2.s ?? 1) }, parent); };
// A tree with a flared trunk, real branches and a canopy of leaves. kind: round, tall, pine.
function tree(o = {}, parent) { const { h = 2.6, r = 1, color = '#4f9a3f', trunk = '#6b4426', seed = 1, kind = 'round', n = 130 } = o, t = g({ p: o.p, s: o.s, r: o.rot }, parent), R = rng(seed * 991 + 5), H = h - r * .8; const tr = { tx: 'wood', ts: 1.6, tb: 1.6 };
  m('lathe', [[[.34 * r * .6, 0], [.2 * r * .6, h * .07], [.15 * r * .7, h * .3], [.11 * r * .7, H]], 9], trunk, tr, t);
  if (kind === 'pine') { for (let i = 0; i < 4; i++) { const k = i / 4; leaf(r * (1 - k * .72), color, { p: [0, h * (.34 + k * .52), 0], s: [1, .75, 1], n: 110, size: .36, seed: seed + i, sq: .6 }, t); } return t; }
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + R(); m('cyl', [.04 * r, .075 * r, r * .9, 6], trunk, { p: [Math.cos(a) * r * .26, H - r * .1, Math.sin(a) * r * .26], r: [Math.sin(a) * .7, 0, -Math.cos(a) * .7], ...tr }, t); }
  const top = kind === 'tall' ? 1.5 : 1; leaf(r * .82, color, { p: [0, h + r * .15 * top, 0], s: [1, top, 1], n, seed }, t); const c = new T.Color(color); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + R() * .8, q = r * (.46 + R() * .14); leaf(q, '#' + c.clone().offsetHSL((R() - .5) * .03, 0, (R() - .5) * .07).getHexString(), { p: [Math.cos(a) * r * .68, h - r * (.1 + R() * .35), Math.sin(a) * r * .68], n: n * .55 | 0, size: .36, seed: seed + i + 3 }, t); } return t; }
const bush = (r, color, o = {}, parent) => { const t = g({ p: o.p, s: o.s, r: o.rot }, parent), s = o.seed || 1, R = rng(s * 77); [[0, .55, 0, .75], [-.62, .4, .1, .52], [.6, .42, -.05, .55], [.1, .36, .45, .45]].forEach(([x, y, z, q], i) => leaf(r * q, color, { p: [x * r, y * r, z * r], n: 90, size: .34, seed: s + i }, t)); return t; };
// Scatter ground cover over an area: at(x, z) returns a height, or null to leave a gap.
function scatter(make, n, [x0, x1, z0, z1], at = () => 0, o = {}) { const R = rng(o.seed || 7), list = []; if (K.lite) n = n * .4 | 0; for (let i = 0; i < n * 4 && list.length < n; i++) { const x = lerp(x0, x1, R()), z = lerp(z0, z1, R()), y = at(x, z); if (y == null) continue; list.push({ p: [x, y, z], r: [0, R() * TAU, 0], s: lerp(...(o.s || [.7, 1.3]), R()) }); } const x = make(), w = many(x, list, !!o.shadow); if (o.tint) w.children.forEach(c => { const a = new T.Color(o.tint[0]), b = new T.Color(o.tint[1]); list.forEach((_, i) => c.setColorAt(i, col.copy(a).lerp(b, R()))); }); w.traverse(c => { c.raycast = () => {}; }); (o.parent || scene).add(w); return w; }
// The brass token hidden once in every game.
function token(parent, p, s = 1) { const t = g({ p, s }, parent); m('cyl', [.22, .22, .06, 28], '#d9a441', { r: [Math.PI / 2, 0, 0], metal: .8, rough: .3 }, t); for (let i = 0; i < 3; i++) m('box', [.05, .1, .08, 0], '#4a3512', { p: [Math.sin(i * TAU / 3) * .2, Math.cos(i * TAU / 3) * .2, 0], r: [0, 0, -i * TAU / 3] }, t); t.userData.token = true; t.visible = !store.get('tokens', {})[cfg.id]; K.tok = t; return t; }
function takeToken() { if (!K.tok || !K.tok.visible) return; K.tok.visible = false; const k = store.get('tokens', {}); k[cfg.id] = 1; store.set('tokens', k); sfx('bell'); coins(25); toast('Somebody left the lights on for you.', 5); toast(`Brass token ${Object.keys(k).length} found. 25 coins.`, 5); }
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const load = u => new Promise((res, rej) => fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => loader.parse(b, '', res, rej)).catch(rej));

// ---------- particles: one instanced mesh, no per-frame garbage ----------
const PN = 260; let pm, pd = [], pi = 0;
function burst(p, { n = 12, color = '#fff', speed = 3, up = 2, life = .7, size = .09, grav = -7, spread = .1 } = {}) {
  if (!pm) return; if (K.lite) n = Math.ceil(n * .6); const cs = Array.isArray(color) ? color : [color];
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, q = pd[pi]; q.l = q.L = life * (.6 + Math.random() * .6); q.x = p.x + (Math.random() - .5) * spread; q.y = p.y + (Math.random() - .5) * spread; q.z = p.z + (Math.random() - .5) * spread; const v = speed * (.4 + Math.random() * .6); q.vx = Math.cos(a) * v; q.vy = e * v * .6 + up; q.vz = Math.sin(a) * v; q.s = size * (.6 + Math.random() * .8); q.g = grav; pm.setColorAt(pi, col.set(cs[i % cs.length])); pi = (pi + 1) % PN; }
  pm.instanceColor.needsUpdate = true;
}
const col = new T.Color(), dum = new T.Object3D(); let live = false;
function partTick(dt) { let any = false; for (let i = 0; i < PN; i++) { const q = pd[i]; if (q.l <= 0) { if (q.on) { q.on = 0; dum.scale.setScalar(0); dum.position.set(0, -999, 0); dum.updateMatrix(); pm.setMatrixAt(i, dum.matrix); any = true; } continue; } q.on = 1; any = true; q.l -= dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; dum.position.set(q.x, q.y, q.z); dum.rotation.set(q.l * 5, q.l * 7, 0); dum.scale.setScalar(q.s * clamp(q.l / q.L * 1.8)); dum.updateMatrix(); pm.setMatrixAt(i, dum.matrix); } if (any || live) pm.instanceMatrix.needsUpdate = true; live = any; pm.visible = any; }

// ---------- tweens ----------
const E = { out: k => 1 - (1 - k) ** 3, in: k => k * k * k, io: k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, lin: k => k, back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, bounce: k => { const n = 7.56, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + .75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + .9375 : n * (k -= 2.625 / d) * k + .984; } };
let tws = [];
function tween(dur, fn, ease = 'out', delay = 0) { return new Promise(res => { const w = { t: -delay, dur, fn, e: E[ease], res }; tws.push(w); if (!delay) fn(0); }); }
const to = (o, props, dur = .4, ease = 'out', delay = 0) => { let s0; return tween(dur, k => { if (!s0) { s0 = {}; for (const p in props) s0[p] = o[p]; } for (const p in props) o[p] = lerp(s0[p], props[p], k); }, ease, delay); };
const wait = s => tween(s, () => {}, 'lin');
function twTick(dt) { const l = tws; tws = []; for (const w of l) { if (w.dead) continue; w.t += dt; if (w.t < 0) { tws.push(w); continue; } const k = clamp(w.t / w.dur); w.fn(w.e(k)); if (k < 1) tws.push(w); else w.res(); } }

// ---------- shell ----------
let cfg, stage, canvas, renderer, scene, camera, sun, hemi, hud, state = 'title', opts = {}, time = 0, shake = 0, vw = 1, vh = 1, view, q = 2, slow = 0, frames = 0, uiShown = false;
const says = [], pops = [], keys = new Set(), subs = {};
const on = (n, f) => (subs[n] = subs[n] || []).push(f), emit = (n, a) => (subs[n] || []).forEach(f => f(a));
const V = (x, y, z) => new T.Vector3(x, y, z);
function toast(s, d = 2.2, big) { const e = el('div', 'to' + (big ? ' big' : '')); e.textContent = s; const b = $('#toast'); b.appendChild(e); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => e.remove(), d * 1000); }
const banner = (s, d = 1.5) => toast(s, d, true);
function say(at, text, d = 3, who) { const old = says.find(s => s.at === at); if (old) { old.e.remove(); says.splice(says.indexOf(old), 1); } const e = el('div', 'say'); if (who) { const b = el('b'); b.textContent = who; e.appendChild(b); } e.appendChild(document.createTextNode(text)); hud.appendChild(e); const s = { at, e, t: d, w: e.offsetWidth, h: e.offsetHeight }; says.push(s); while (says.length > 3) says.shift().e.remove(); posSay(s); return s; }
const v3 = new T.Vector3();
function screen(at, dy = 0) { if (at.isObject3D) { at.getWorldPosition(v3); v3.y += dy; } else v3.set(at.x, at.y + dy, at.z); v3.project(camera); return [(v3.x * .5 + .5) * vw, (-v3.y * .5 + .5) * vh]; }
function posSay(s) { const [x, y] = screen(s.at, s.at.userData ? s.at.userData.sayY || 1 : 0); s.e.style.transform = `translate(${clamp(x - s.w / 2, 8, vw - s.w - 8)}px,${clamp(y - s.h - 10, 66, vh - s.h - 70)}px)`; }
function pop(at, text, color = '#fff') { const e = el('div', 'pop'); e.textContent = text; e.style.color = color; hud.appendChild(e); const [x, y] = screen(at, .4); pops.push({ e, x, y, t: 0 }); if (pops.length > 14) pops.shift().e.remove(); }
function stat(id, val, frac) { const s = $('#st-' + id); if (!s) return; if (val != null) { const b = $('b', s); if (b && b.textContent !== String(val)) b.textContent = val; } if (frac != null) { let r = $('.bar', s); if (!r) { r = el('span', 'bar', '<i></i>'); s.appendChild(r); } r.firstChild.style.width = clamp(frac) * 100 + '%'; } }
function stats(list) { $('#stats').innerHTML = list.map(([id, l]) => `<div class="stat" id="st-${id}"><small>${l}</small><b></b></div>`).join(''); }
const buzz = n => { if (SET.buzz && navigator.vibrate) try { navigator.vibrate(n); } catch (e) {} };
function coins(n) { const c = Math.max(0, store.get('coins', 0) + n); store.set('coins', c); return c; }
// On-screen buttons act as keys, so every game has one set of controls.
function pad(left, right) {
  const p = $('#pad'); p.innerHTML = ''; p.classList.toggle('lefty', SET.lefty); [left, right].forEach(l => { const d = el('div'); (l || []).forEach(b => { const e = el('button', 'pb' + (b.main ? ' main' : '') + (b.touch === false ? '' : ' touch'), (b.icon ? svg(b.icon) : '') + (b.label ? `<span>${b.label}</span>` : '') + (b.hint ? `<small>${b.hint}</small>` : '')); e.setAttribute('aria-label', b.aria || b.label || b.icon); if (b.id) e.id = 'pb-' + b.id;
    const dn = ev => { ev.preventDefault(); e.classList.add('on'); try { e.setPointerCapture(ev.pointerId); } catch (x) {} if (b.key) press(b.key); if (b.fn) b.fn(); }, up = () => { e.classList.remove('on'); if (b.key) release(b.key); }; e.addEventListener('pointerdown', dn); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('lostpointercapture', up); d.appendChild(e); }); p.appendChild(d); });
}
function press(k) { if (!keys.has(k)) { keys.add(k); if (state === 'play') emit('key', k); } } function release(k) { if (keys.delete(k)) emit('keyup', k); }
function dock(items) { const d = $('#dock'), sl = d.scrollLeft; d.innerHTML = ''; (items || []).forEach(i => { const b = el('button', 'tl' + (i.on ? ' on' : ''), (i.img ? `<img alt="" src="${i.img}">` : '') + `<span>${i.label}</span>` + (i.sub ? `<small>${i.sub}</small>` : '')); if (i.title) b.title = i.title; b.disabled = !!i.off; b.onclick = () => { sfx('tap'); i.fn(); }; d.appendChild(b); }); d.scrollLeft = sl; }
function sheet(title, html, bind) { let s = $('.sheetp'); const same = s && s.dataset.t === title, sc = same ? s.scrollTop : 0; if (s) s.remove(); if (title == null) { K.sheetOpen = false; return; } s = el('div', 'sheetp', `<button class="close" aria-label="Close">&times;</button><h3>${title}</h3>${html}`); s.dataset.t = title; hud.appendChild(s); s.scrollTop = sc; K.sheetOpen = true; $('.close', s).onclick = () => { sheet(null); emit('sheetclose'); }; s.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { sfx('tap'); bind(b.dataset.a, b.dataset.v, b); }); return s; }
const item = (a, v, { img, name, sub = '', right = '', off, on } = {}) => `<button class="it${on ? ' on' : ''}" data-a="${a}" data-v="${v}" ${off ? 'disabled' : ''}>${img ? `<img alt="" src="${img}">` : '<span></span>'}<span><b>${name}</b><small>${sub}</small></span><span>${right}</span></button>`;

// Small pictures for buttons and shops, rendered from the real models.
const thumbs = new Map();
function thumb(key, make, { size = 112, dir = [.5, .45, 1], zoom = 1 } = {}) {
  if (thumbs.has(key)) return thumbs.get(key); const s = new T.Scene(), o = make(); s.add(o, new T.HemisphereLight('#ffffff', '#8890a0', 2.4)); const l = new T.DirectionalLight('#fff', 2.6); l.position.set(2, 4, 3); s.add(l); s.environment = scene.environment; o.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(o), c = b.getCenter(V(0, 0, 0)), r = b.getSize(V(0, 0, 0)).length() / 2 || 1, cam = new T.PerspectiveCamera(26, 1, .01, 200), d = r / Math.sin(13 * Math.PI / 180) * .9 / zoom; cam.position.copy(V(...dir).normalize().multiplyScalar(d).add(c)); cam.lookAt(c);
  const rt = new T.WebGLRenderTarget(size, size, { colorSpace: T.SRGBColorSpace, samples: 4 }), a = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled; renderer.setClearAlpha(0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(null); renderer.setClearAlpha(a); rt.dispose();
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d'), im = x.createImageData(size, size), G = 1 / 2.2; for (let y = 0; y < size; y++) for (let i = 0; i < size; i++) { const f = ((size - 1 - y) * size + i) * 4, t = (y * size + i) * 4; for (let k = 0; k < 3; k++) im.data[t + k] = 255 * Math.pow(Math.min(1, px[f + k] / 255 * 1.05), G); im.data[t + 3] = px[f + 3]; } x.putImageData(im, 0, 0);
  const u = cv.toDataURL('image/png'); thumbs.set(key, u); blinkers.length = Math.min(blinkers.length, blinkers.length); return u;
}

// Fog measured from the subject, so phones that sit further back see the same air.
let fogD; const fog = (c, a, b) => { fogD = [a, b]; scene.fog = new T.Fog(c, 1, 9); if (K.dist) { scene.fog.near = K.dist + a; scene.fog.far = K.dist + b; } };
// Camera: ask for the area that must stay visible; the kit finds the distance for any screen shape.
function setView(v) { view = v; fit(); }
function fit() {
  if (!view) return; const v = typeof view === 'function' ? view(vw < vh, vw / vh) : view; camera.fov = v.fov || 35; camera.aspect = vw / vh; const t = Math.tan(camera.fov * Math.PI / 360), padT = v.padT ?? 60, padB = v.padB ?? 20, usable = Math.max(.35, 1 - (padT + padB) / vh);
  const d = Math.max(v.h / 2 / t / usable, v.w / 2 / t / camera.aspect), c = V(...v.at); K.dist = d; if (fogD && scene.fog) { scene.fog.near = d + fogD[0]; scene.fog.far = d + fogD[1]; } K.base = { at: c, dir: V(...v.dir).normalize(), d }; const off = (padT - padB) / vh * d * t; const dir = K.base.dir, right = V(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right); K.base.at = c.clone().addScaledVector(up, off);
  FX.G.px.value = vh * renderer.getPixelRatio() / 2 / t; camera.position.copy(K.base.at).addScaledVector(dir, d); camera.lookAt(K.base.at); camera.near = v.near || Math.max(.05, d * .02); camera.far = v.far || d * 6 + 60; camera.updateProjectionMatrix(); K.orbit = K.orbit || { a: 0, b: 0 };
}
function resize() {
  const r = stage.getBoundingClientRect(); vw = Math.max(1, r.width); vh = Math.max(1, r.height); K.w = vw; K.h = vh; K.portrait = vh > vw; K.small = Math.min(vw, vh) < 520;
  const fx = K.fx = q > 0 && !K.noFx && cfg.post !== false; const dpr = Math.min(window.devicePixelRatio || 1, [1, 1.5, 2][q], Math.sqrt((fx ? [0, 1.5e6, 2.6e6][q] : 4e6) / (vw * vh))) * (K.scale || 1); if (post && !fx) post.free(); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix(); fit(); emit('resize'); says.forEach(posSay); dirty = 3;
}
function quality(auto) {
  const coarse = matchMedia('(pointer: coarse)').matches, weak = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 3; const w = SET.quality; if (!auto) { K.noFx = false; q = w === 'low' ? 0 : w === 'medium' ? 1 : w === 'high' ? 2 : weak ? 0 : coarse ? 1 : 2; K.scale = 1; } FX.G.lite = K.lite = q === 0; FX.G.hi = q > 1; K.q = q;
  renderer.shadowMap.enabled = q > 0; sun.castShadow = q > 0; const ms = q > 1 ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } scene.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; }); resize();
}
let dirty = 3, last = 0, acc = 0, avg = 16;
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000; if (SET.saver && raw < .030) return; last = now; const dt = Math.min(.05, raw || .016);
  if (state === 'pause' || state === 'menu') { if (dirty-- <= 0) return; }
  else {
    time += dt; if (state === 'play' && !K.hold) cfg.update && cfg.update(dt * (K.speed || 1), time); else if (cfg.idle) cfg.idle(dt, time); twTick(dt * (state === 'play' ? K.speed || 1 : 1)); partTick(dt); blinkers.forEach(f => f.userData.tick(time));
    for (let i = says.length; i--;) { const s = says[i]; s.t -= dt; if (s.t <= 0) { s.e.remove(); says.splice(i, 1); } else posSay(s); }
    for (let i = pops.length; i--;) { const s = pops[i]; s.t += dt; if (s.t > .9) { s.e.remove(); pops.splice(i, 1); } else { s.e.style.transform = `translate(${s.x}px,${s.y - s.t * 46}px) translateX(-50%)`; s.e.style.opacity = 1 - s.t; } }
    if (K.tok && K.tok.visible) K.tok.rotation.y = time * 1.5;
  }
  if (shake > .001 && SET.shake) { camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; shake *= .86; } else shake = 0;
  FX.G.time.value = time; draw();
  if (SET.quality === 'auto' && !SET.saver && state === 'play' && raw < .5) { avg = lerp(avg, raw * 1000, .04); if (++frames > 100) { frames = 0; if (avg > 25) { if ((K.scale || 1) > .8) { K.scale = .75; resize(); } else if (K.fx) { K.noFx = true; resize(); } else if (q > 0) { q--; K.scale = 1; quality(true); } avg = 16; } } }
}
let post; function draw() { if (K.fx) post.render(scene, camera, K.focus || K.dist || 10); else renderer.render(scene, camera); }
function raise(id) { document.querySelectorAll('.scr').forEach(s => { if (s.id === id) s.remove(); }); }
function scr(id, html, dim) { raise(id); const s = el('div', 'scr' + (dim ? ' dim' : ''), `<div class="in">${html}</div>`); s.id = id; stage.appendChild(s); return s; }
const S = { get: () => store.get('g.' + cfg.id, {}), put: o => store.set('g.' + cfg.id, { ...S.get(), ...o }) };
const starRow = (n, big) => `<div class="st${big ? ' bigst' : ''}" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</div>`;
function optHTML() {
  const sv = S.get(); return (cfg.options || []).filter(o => !o.when || o.when(opts)).map(o => { if (o.levels) { const st = sv.stars || {}, open = o.free ? o.levels : 1 + Object.keys(st).filter(k => st[k] > 0).reduce((a, k) => Math.max(a, +k), 0); return `<div class="opt"><span>${o.label}${o.names ? ': ' + o.names[(opts[o.id] || 1) - 1] : ''}</span><div class="lv">${Array.from({ length: o.levels }, (_, i) => `<button data-o="${o.id}" data-v="${i + 1}" class="${opts[o.id] === i + 1 ? 'on' : ''}" ${i + 1 > open ? 'disabled aria-label="Locked"' : ''}>${i + 1}${starRow(st[i + 1] || 0)}</button>`).join('')}</div></div>`; }
    const ch = typeof o.choices === 'function' ? o.choices(sv) : o.choices; return `<div class="opt"><span>${o.label}</span><div class="seg">${ch.map(([v, l, s, lock]) => `<button data-o="${o.id}" data-v="${v}" class="${String(opts[o.id]) === String(v) ? 'on' : ''}" ${lock ? 'disabled' : ''}>${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div></div>`; }).join('');
}
function title() {
  state = 'title'; uiShow(false); clearFx(); sheet(null); ['results', 'pausem', 'settings', 'howm'].forEach(raise); K.speed = 1; const sv = S.get(); if (cfg.onTitle) cfg.onTitle(opts);
  const s = scr('title', `<h1>${cfg.title}</h1>${cfg.tribute ? `<p class="trb">A tribute to ${cfg.tribute.short}</p>` : ''}<p>${cfg.blurb}</p><div class="row"><button class="btn go" id="go">${cfg.playLabel ? (f => typeof f === 'function' ? f : () => f)(cfg.playLabel)(sv) : 'Play'}</button><button class="btn" id="bh">How to play</button>${cfg.story ? '<button class="btn" id="bl">Story</button>' : ''}<button class="btn" id="bs">Settings</button><a class="btn" id="bk" href="${HOME}">Arcade</a></div><div id="opts">${optHTML()}</div>${sv.best != null && !cfg.noBest ? `<p>Best: <b>${sv.best}</b> ${cfg.scoreName || ''}</p>` : ''}`);
  s.onclick = e => { const b = e.target.closest('[data-o]'); if (b) { const o = cfg.options.find(x => x.id === b.dataset.o), v = o.levels ? +b.dataset.v : b.dataset.v; opts[o.id] = v; S.put({ opts }); sfx('tap'); if (cfg.onOption) cfg.onOption(o.id, v, opts); $('#opts', s).innerHTML = optHTML(); $(`[data-o="${o.id}"][data-v="${v}"]`, s)?.focus({ preventScroll: true }); } };
  $('#go', s).onclick = () => { unlock(); start(); }; $('#bh', s).onclick = () => how(); $('#bs', s).onclick = () => settings(); if (cfg.story) $('#bl', s).onclick = () => story(); $('#go', s).focus({ preventScroll: true });
}
const HOME = '../../../index.html';
function unlock() { audio(); if (ac && ac.state === 'suspended') ac.resume(); vols(); }
function clearFx() { says.splice(0).forEach(s => s.e.remove()); pops.splice(0).forEach(s => s.e.remove()); tws = []; }
function uiShow(v) { uiShown = v; hud.hidden = !v; if (!v) { $('#pad').innerHTML = ''; $('#dock').innerHTML = ''; } }
function start(o) { if (o) { Object.assign(opts, o); S.put({ opts }); } ['title', 'results', 'pausem'].forEach(raise); clearFx(); sheet(null); keys.clear(); K.hold = false; K.speed = 1; K.intensity = cfg.intensity ?? .5; step = 0; if (cfg.song) { song = cfg.song; } uiShow(true); state = 'play'; cfg.begin(opts); fit(); canvas.focus({ preventScroll: true }); if (!S.get().seen) { S.put({ seen: 1 }); how(true); } }
function how(first) { const prev = state; if (prev === 'play') state = 'menu'; dirty = 3; const fine = matchMedia('(pointer: fine)').matches; const s = scr('howm', `<h2>${first ? 'Before you start' : 'How to play'}</h2><div class="how">${cfg.how.map(h => h.length === 3 ? [h[0], fine ? h[1] : h[2]] : h).map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div><div class="row"><button class="btn go">${first ? 'Start' : 'Close'}</button></div>`, true); const b = $('.go', s); b.onclick = () => { raise('howm'); if (prev === 'play') { state = 'play'; canvas.focus({ preventScroll: true }); } }; b.focus(); }
// The Story page: the world, the cast, and the classic this game honours.
function story() { const t = cfg.tribute, L = cfg.story, li = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`; const s = scr('howm', `<h2>${cfg.title}</h2><p>${L.world}</p><h3>Who you will meet</h3><dl>${L.cast.map(([n, d]) => `<div><dt>${n}</dt><dd>${d}</dd></div>`).join('')}</dl>${t ? `<h3>Where it comes from</h3><p>${t.about}</p><div class="two"><div><b>What we kept</b>${li(t.kept)}</div><div><b>What is ours</b>${li(t.ours)}</div></div><p class="fine-p">${cfg.title} is an original game with its own world, characters, art and code. It is not connected to or endorsed by the makers of the games named here.</p>` : ''}<div class="row"><button class="btn go">Close</button></div>`, true); s.classList.add('lore'); const b = $('.go', s); b.onclick = () => raise('howm'); s.scrollTop = 0; b.focus({ preventScroll: true }); }
function pause() { if (state !== 'play') return; state = 'pause'; dirty = 3; keys.clear(); if (ac) ac.suspend(); const s = scr('pausem', `<h2>Paused</h2><div class="row" style="flex-direction:column;align-items:stretch;max-width:300px"><button class="btn go" data-x="r">Resume</button><button class="btn" data-x="h">How to play</button><button class="btn" data-x="s">Settings</button>${cfg.noRestart ? '' : '<button class="btn" data-x="n">Start over</button>'}<button class="btn" data-x="t">Quit to title</button><a class="btn" href="${HOME}">Back to the arcade</a></div>`, true); s.onclick = e => { const x = e.target.dataset.x; if (x === 'r') resume(); if (x === 'h') how(); if (x === 's') settings(); if (x === 'n') { unlock(); start(); } if (x === 't') { unlock(); cfg.quit && cfg.quit(); title(); } }; $('.go', s).focus(); }
function resume() { raise('pausem'); unlock(); state = 'play'; last = performance.now(); canvas.focus({ preventScroll: true }); }
function settings() {
  const chk = (k, l) => `<label>${l}<input type="checkbox" data-k="${k}" ${SET[k] ? 'checked' : ''}></label>`; const s = scr('settings', `<h2>Settings</h2><p>These apply to every game in the arcade.</p><div class="set"><label>Music<input type="range" min="0" max="1" step=".05" data-k="music" value="${SET.music}"></label><label>Sounds<input type="range" min="0" max="1" step=".05" data-k="sfx" value="${SET.sfx}"></label><label>Graphics<select data-k="quality">${['auto', 'low', 'medium', 'high'].map(v => `<option value="${v}" ${SET.quality === v ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></label>${chk('saver', 'Battery saver (30 frames a second)')}${chk('shake', 'Screen shake')}${chk('buzz', 'Vibration')}${chk('lefty', 'Swap button sides')}${chk('symbols', 'Symbols as well as colors')}</div><div class="row"><button class="btn go">Done</button><button class="btn" id="rst">Reset this game</button></div>`, true);
  s.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { const k = i.dataset.k; SET[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; saveSet(); unlock(); if (k === 'quality') quality(); if (k === 'sfx') sfx('tap'); if (k === 'lefty') $('#pad').classList.toggle('lefty', SET.lefty); emit('settings', k); dirty = 3; });
  $('.go', s).onclick = () => { raise('settings'); if (state === 'pause' && ac) ac.suspend(); }; let sure = 0; $('#rst', s).onclick = e => { if (!sure) { sure = 1; e.target.textContent = 'Erase this game’s progress?'; return; } store.del('g.' + cfg.id); opts = defaults(); raise('settings'); cfg.onReset && cfg.onReset(); title(); }; $('.go', s).focus();
}
// K.finish({win, title, text, stars, score, rows:[[label,value]], coins, level, next})
function finish(r) {
  if (state !== 'play') return; state = 'done'; keys.clear(); sheet(null); const sv = S.get(); let best = false; if (r.score != null && (sv.best == null || (cfg.lowBest ? r.score < sv.best : r.score > sv.best))) { best = sv.best != null; S.put({ best: r.score }); }
  if (r.level && r.stars) { const st = { ...(sv.stars || {}) }; st[r.level] = Math.max(st[r.level] || 0, r.stars); S.put({ stars: st }); } if (r.coins) coins(r.coins); sfx(r.win === false ? 'lose' : 'win'); K.intensity = .2;
  setTimeout(() => { if (state !== 'done') return; $('#pad').innerHTML = ''; $('#dock').innerHTML = ''; const s = scr('results', `<h2></h2>${r.stars != null ? starRow(r.stars, 1) : ''}<p></p><div class="res">${(r.rows || []).map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}${best ? '<div><span>New best</span><b></b></div>' : ''}${r.coins ? `<div><span>Arcade coins</span><b>+${r.coins}</b></div>` : ''}</div><div class="row">${r.next ? `<button class="btn go" data-x="n">${r.nextLabel || 'Next'}</button>` : ''}<button class="btn${r.next ? '' : ' go'}" data-x="a">${r.againLabel || 'Play again'}</button><button class="btn" data-x="t">Title</button><a class="btn" href="${HOME}">Arcade</a></div>`, true); $('h2', s).textContent = r.title; $('p', s).textContent = r.text || ''; s.onclick = e => { const x = e.target.dataset.x; if (x === 'n') { unlock(); r.next(); } if (x === 'a') { unlock(); start(); } if (x === 't') title(); }; $('.go', s).focus(); }, (r.delay ?? .7) * 1000);
}
const defaults = () => { const o = {}; (cfg.options || []).forEach(x => o[x.id] = x.def ?? (x.levels ? 1 : (typeof x.choices === 'function' ? x.choices({}) : x.choices)[0][0])); return o; };
const ray = new T.Raycaster(), nd = new T.Vector2();
const cast = e => { nd.set(e.x / vw * 2 - 1, -(e.y / vh) * 2 + 1); ray.setFromCamera(nd, camera); return ray; };
function pick(e, list) { const h = cast(e).intersectObjects(list.filter(o => o.visible), true)[0]; if (!h) return null; let o = h.object; while (o && !list.includes(o)) o = o.parent; return { o, p: h.point, i: h.instanceId }; }
const pl = new T.Plane(), pt = new T.Vector3(); function onPlane(e, n = [0, 1, 0], d = 0) { pl.set(V(...n), -d); return cast(e).ray.intersectPlane(pl, pt) ? pt.clone() : null; }

async function game(c) {
  cfg = c; document.title = c.title + ' · Arklon Arcade'; document.documentElement.style.setProperty('--c', c.accent || '#ffb454'); if (c.ink) document.documentElement.style.setProperty('--ink', c.ink); toon = !!c.toon;
  document.body.innerHTML = ''; stage = el('div'); stage.id = 'stage'; document.body.appendChild(stage); document.documentElement.classList.toggle('fine', matchMedia('(pointer: fine)').matches && !('ontouchstart' in window)); canvas = el('canvas', 'gl'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', c.title); stage.appendChild(canvas);
  hud = el('div', '', `<div id="stats"></div><div id="sys"><button class="ib" id="fs" aria-label="Full screen">${svg('full')}</button><button class="ib" id="pz" aria-label="Pause">${svg('pause')}</button></div><div id="toast" role="status"></div><div id="dock"></div><div id="pad"></div>`); hud.id = 'hud'; hud.hidden = true; stage.appendChild(hud); const ld = el('div', '', 'Opening…'); ld.id = 'load'; stage.appendChild(ld);
  try { renderer = new T.WebGLRenderer({ canvas, antialias: SET.quality === 'low' || SET.quality === 'auto' && (navigator.deviceMemory || 8) <= 3, powerPreference: 'high-performance' }); } catch (e) { ld.innerHTML = '<div style="padding:24px;text-align:center">This game needs 3D graphics, and this browser has them turned off.<br><a class="btn" style="margin-top:16px" href="' + HOME + '">Back to the arcade</a></div>'; return; }
  renderer.toneMapping = c.tone === false ? T.NoToneMapping : T.NeutralToneMapping; renderer.toneMappingExposure = c.exposure || .92; renderer.shadowMap.type = T.PCFShadowMap; scene = new T.Scene(); camera = new T.PerspectiveCamera(35, 1, .1, 200); const L = c.light || {}; hemi = new T.HemisphereLight(L.sky || '#dfeaff', L.ground || '#6b5a4a', (L.fill ?? 1.3) * .85); sun = new T.DirectionalLight(L.sun || '#fff1d6', (L.power ?? 2.4) * 1.2); sun.position.set(...(L.from || [6, 11, 8])); const R = L.range || 12; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: .5, far: L.far || 50 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 3; scene.add(hemi, sun, sun.target, camera); { const b = new T.DirectionalLight(L.back || '#9fc0ff', L.backK ?? .7), f = sun.position; b.position.set(-f.x, Math.abs(f.y) * .5, -f.z - 4); scene.add(b); K.back = b; FX.G.rim.value.set(L.rim || L.back || '#cfe0ff'); FX.G.rimK.value = L.rimK ?? .55; } post = FX.makePost(renderer, c.look || {}); K.post = post;
  { const p = new T.PMREMGenerator(renderer), es = new T.Scene(); const b = new T.Mesh(new T.SphereGeometry(10, 16, 10), new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true })), pos = b.geometry.attributes.position, cc = new Float32Array(pos.count * 3), a = new T.Color(L.sky || '#dfeaff'), d = new T.Color(L.ground || '#6b5a4a'); for (let i = 0; i < pos.count; i++) col.copy(d).lerp(a, clamp(pos.getY(i) / 10 * .7 + .5)).toArray(cc, i * 3); b.geometry.setAttribute('color', new T.BufferAttribute(cc, 3)); es.add(b); const w = new T.Mesh(new T.PlaneGeometry(6, 6), new T.MeshBasicMaterial({ color: new T.Color(6, 6, 6), side: T.DoubleSide })); w.position.set(4, 7, 4); w.lookAt(0, 0, 0); es.add(w); scene.environment = p.fromScene(es, .04).texture; scene.environmentIntensity = L.env ?? .5; p.dispose(); }
  pm = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), PN); pm.frustumCulled = false; dum.position.set(0, -999, 0); dum.scale.setScalar(0); dum.updateMatrix(); for (let i = 0; i < PN; i++) { pd.push({ l: 0 }); pm.setMatrixAt(i, dum.matrix); pm.setColorAt(i, col.set('#fff')); } scene.add(pm);
  Object.assign(K, { scene, camera, renderer, sun, hemi, canvas, hud, cfg }); opts = { ...defaults(), ...(S.get().opts || {}) }; K.opts = opts;
  quality(); try { await document.fonts.load('800 56px "Exo 2"'); } catch (e) {} try { await c.build(); } catch (e) { console.error(e); ld.textContent = 'This game could not open. Reload the page to try again.'; throw e; }
  new ResizeObserver(resize).observe(stage); resize();
  // input
  const P = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId, touch: e.pointerType === 'touch', e }; }; const dn = new Map();
  canvas.addEventListener('pointerdown', e => { unlock(); if (state !== 'play') return; const p = P(e); try { canvas.setPointerCapture(e.pointerId); } catch (x) {} dn.set(e.pointerId, { ...p, t: performance.now() }); if (K.tok && K.tok.visible && pick(p, [K.tok])) { takeToken(); return; } emit('down', p); });
  canvas.addEventListener('pointermove', e => { if (state === 'play') { const p = P(e), d = dn.get(e.pointerId); p.down = !!d; if (d) { p.dx = p.x - (d.lx ?? d.x); p.dy = p.y - (d.ly ?? d.y); p.sx = d.x; p.sy = d.y; d.lx = p.x; d.ly = p.y; d.far = Math.max(d.far || 0, Math.hypot(p.x - d.x, p.y - d.y)); } emit('move', p); } });
  const up = e => { const d = dn.get(e.pointerId); dn.delete(e.pointerId); if (state !== 'play' || !d) return; const p = P(e); p.sx = d.x; p.sy = d.y; p.far = d.far || 0; p.ms = performance.now() - d.t; emit('up', p); if (e.type === 'pointerup' && p.far < 12 && p.ms < 600) emit('tap', p); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('wheel', e => { if (state === 'play') { emit('wheel', e.deltaY); } }, { passive: true });
  addEventListener('keydown', e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; if (e.code === 'Escape' || (e.code === 'KeyP' && state !== 'title')) { if ($('#settings')) $('#settings .go').click(); else if ($('#howm')) $('#howm .go').click(); else if (state === 'play') { if (K.sheetOpen) { sheet(null); emit('sheetclose'); } else pause(); } else if (state === 'pause') resume(); return; } if (state !== 'play') return; if (/^(Arrow|Space)/.test(e.code) && !/BUTTON/.test(e.target.tagName)) e.preventDefault(); if (/BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code)) return; if (!e.repeat) press(e.code); }); addEventListener('keyup', e => release(e.code)); addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') pause(); else if (ac) ac.suspend(); } });
  $('#pz').onclick = () => { sfx('tap'); pause(); }; const fs = $('#fs'); if (!document.fullscreenEnabled) fs.hidden = true; fs.onclick = () => { document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen().catch(() => { fs.hidden = true; }); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (state === 'play') pause(); }); canvas.addEventListener('webglcontextrestored', () => resize());
  title(); requestAnimationFrame(loop); ld.style.opacity = 0; setTimeout(() => ld.remove(), 320);
}
// ---------- people: one small rig used for every human in the arcade ----------
function person(o = {}) {
  const c = { skin: '#d79a6b', hair: 'short', hairC: '#3a2418', top: '#c8442f', bottom: '#2c3550', shoe: '#2a1d18', wide: 1, h: 1, ...o }, S1 = c.flatC, C = x => S1 || x, mo = S1 ? { rough: 1, tx: 0, rim: c.rimK || 6 } : {}, M = (k, a, col, op, par) => m(k, a, C(col), { tx: 'matte', ...op, ...mo }, par), root = g(), body = g({ p: [0, .42, 0] }, root), w = c.wide;
  const legs = [-1, 1].map(s => { const L = g({ p: [s * .13 * w, .42, 0] }, root), i = g({}, L); M('cap', [.085, .2], c.coat ? c.sock || '#e9d9c0' : c.bottom, { p: [0, -.18, 0] }, i); M('box', [.17, .13, .29, .06], c.shoe, { p: [0, -.355, .05] }, i); bake(i); return L; });
  const bi = g({}, body); if (c.coat) M('lathe', [[[0, -.2], [.33 * w, -.2], [.31 * w, 0], [.25 * w, .3], [.17 * w, .46], [0, .5]]], c.top, {}, bi); else { M('lathe', [[[0, -.05], [.22 * w, -.05], [.27 * w, .1], [.25 * w, .3], [.16 * w, .46], [0, .5]]], c.top, {}, bi); M('cyl', [.24 * w, .2 * w, .14], c.bottom, { p: [0, -.02, 0] }, bi); }
  if (c.trim) M('box', [.07, .56, .05, .02], c.trim, { p: [0, .12, .27 * w], r: [-.2, 0, 0] }, bi); if (c.belt) M('ring', [.28 * w, .035], c.belt, { p: [0, .08, 0], r: [Math.PI / 2, 0, 0] }, bi); if (c.apron) M('box', [.36 * w, .4, .04, .02], c.apron, { p: [0, .02, .275 * w], r: [-.16, 0, 0] }, bi); if (c.scarf) M('ring', [.17, .07], c.scarf, { p: [0, .47, 0], r: [Math.PI / 2, 0, 0] }, bi); bake(bi);
  const arms = [-1, 1].map(s => { const A = g({ p: [s * .23 * w, .4, 0] }, body), i = g({ r: [0, 0, s * .22] }, A); M('cap', [.075, .22], c.top, { p: [0, -.16, 0] }, i); M('ball', [.085, 12, 8], c.skin, { p: [0, -.34, 0] }, i); const hand = g({ p: [s * .07, -.34, .02] }, A); bake(i); A.userData.hand = hand; return A; });
  const head = g({ p: [0, .5, 0] }, body), hi = g({}, head), HY = .3; M('ball', [.34], c.skin, { p: [0, HY, 0], s: [1, .95, .94] }, hi); M('ball', [.06, 10, 8], c.nose || c.skin, { p: [0, HY - .06, .34] }, hi); [-1, 1].forEach(s => M('ball', [.07, 10, 8], c.skin, { p: [s * .33, HY - .02, 0] }, hi)); if (!S1) [-1, 1].forEach(s => M('ball', [.055, 10, 6], c.cheek || '#e0705a', { p: [s * .2, HY - .11, .265], s: [1, .7, .4] }, hi));
  const H = c.hair, hc = c.hairC; if (H !== 'bald') { M('dome', [.37, .52], hc, { p: [0, HY + .02, -.03], r: [-.32, 0, 0] }, hi); if (H === 'bun') { M('ball', [.16], hc, { p: [0, HY + .4, -.1] }, hi); } if (H === 'long') { M('cap', [.27, .22], hc, { p: [0, HY - .16, -.17], s: [1.15, 1, .6] }, hi); } if (H === 'curly') for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; M('ball', [.13, 10, 8], hc, { p: [Math.cos(a) * .3, HY + .16 + (Math.sin(a) < 0 ? -.04 : .06), Math.sin(a) * .27 - .05] }, hi); } if (H === 'curly') M('ball', [.27], hc, { p: [0, HY + .22, -.04] }, hi); if (H === 'side') M('ball', [.2], hc, { p: [.12, HY + .28, .12], s: [1.4, .6, .8], r: [0, 0, -.3] }, hi); }
  if (c.beard) M('dome', [.27, .5], c.beard, { p: [0, HY - .1, .09], r: [Math.PI - .5, 0, 0], s: [1.1, 1, .95] }, hi); if (c.tache) M('cap', [.045, .2], c.tache, { p: [0, HY - .12, .335], r: [0, 0, Math.PI / 2] }, hi);
  const ht = c.hat, hh = c.hatC || '#e9e2d0'; if (ht === 'bobble') { M('dome', [.39, .5], hh, { p: [0, HY + .07, -.02], r: [-.2, 0, 0] }, hi); M('ring', [.365, .06], c.hatB || '#ffffff', { p: [0, HY + .08, -.01], r: [Math.PI / 2 - .2, 0, 0] }, hi); M('ball', [.11, 12, 8], c.hatB || '#ffffff', { p: [0, HY + .5, -.1] }, hi); } if (ht === 'chef') { M('cyl', [.27, .25, .2], hh, { p: [0, HY + .36, -.02] }, hi); M('ball', [.3], hh, { p: [0, HY + .55, -.02], s: [1.1, .6, 1.1] }, hi); } if (ht === 'cap') { M('dome', [.38, .45], hh, { p: [0, HY + .08, -.01], r: [-.1, 0, 0] }, hi); M('cyl', [.24, .24, .04], c.hatB || hh, { p: [0, HY + .17, .3], s: [1, 1, .7] }, hi); } if (ht === 'top') { M('cyl', [.42, .42, .04], hh, { p: [0, HY + .25, 0] }, hi); M('cyl', [.27, .25, .4], hh, { p: [0, HY + .45, 0] }, hi); } if (ht === 'brim') { M('cyl', [.5, .52, .04], hh, { p: [0, HY + .2, 0] }, hi); M('dome', [.3, .5], hh, { p: [0, HY + .2, 0] }, hi); } if (ht === 'scarf') { M('dome', [.395, .62], hh, { p: [0, HY + .02, -.05], r: [-.45, 0, 0] }, hi); M('cone', [.12, .2], hh, { p: [0, HY - .3, .2], r: [Math.PI, 0, 0] }, hi); M('ring', [.32, .05], hh, { p: [0, HY - .06, 0], r: [0, 0, 0], s: [1, 1.05, 1] }, hi); }
  if (c.glasses) [-1, 1].forEach(s => M('ring', [.095, .018], c.glasses, { p: [s * .13, HY + .02, .345] }, hi)); if (c.mask) M('box', [.5, .16, .1, .05], c.mask, { p: [0, HY + .02, .28] }, hi); bake(hi);
  if (!S1) face(head, { r: .065, gap: .26, y: HY + .02, z: .3, my: -.15, mr: .06, lids: c.lids });
  root.scale.setScalar(c.h); root.userData = { body, head, arms, legs, sayY: 1.75 * c.h, cfg: c };
  // pose(mode, t): idle, run, jump, cheer, sit, carry, dance, aim
  root.userData.pose = (mode, t = 0, k = 1) => { const [a, b] = arms, [l, r] = legs, s = Math.sin(t); body.position.y = .42; body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); a.rotation.set(0, 0, 0); b.rotation.set(0, 0, 0); l.rotation.set(0, 0, 0); r.rotation.set(0, 0, 0);
    if (mode === 'run') { l.rotation.x = s * .9 * k; r.rotation.x = -s * .9 * k; a.rotation.x = -s * 1.1 * k; b.rotation.x = s * 1.1 * k; body.position.y = .42 + Math.abs(Math.cos(t)) * .06 * k; body.rotation.x = .12 * k; } else if (mode === 'jump') { a.rotation.z = -2.2; b.rotation.z = 2.2; l.rotation.x = -.7; r.rotation.x = .5; } else if (mode === 'cheer') { a.rotation.z = -2.5 + s * .3; b.rotation.z = 2.5 + s * .3; body.position.y = .42 + Math.abs(s) * .09; } else if (mode === 'sit') { l.rotation.x = r.rotation.x = -1.45; a.rotation.x = b.rotation.x = -.7; } else if (mode === 'carry') { a.rotation.x = b.rotation.x = -1.3; l.rotation.x = s * .7 * k; r.rotation.x = -s * .7 * k; } else if (mode === 'dance') { a.rotation.z = -1.6 - s * .9; b.rotation.z = 1.6 - s * .9; body.rotation.z = s * .16; body.position.y = .42 + Math.abs(Math.cos(t)) * .08; head.rotation.z = -s * .2; } else if (mode === 'aim') { b.rotation.x = -1.6 + k * .5; a.rotation.x = -.5; } else { a.rotation.z = -.04 - s * .03; b.rotation.z = .04 + s * .03; head.rotation.z = s * .03; body.scale.y = 1 + s * .012; } };
  return root;
}
// Our own Halvenstar heroes, rigged. They visit other games as guests.
const heroes = {}; async function hero(name, h = 1.5) { const gl = heroes[name] || (heroes[name] = await load('../../kit/models/' + name + '.glb')); const r = gl.scene, b = {}; r.traverse(x => { if (x.isBone) b[x.name.replace(/[.]/g, '')] = x; if (x.isMesh) { x.castShadow = true; x.frustumCulled = false; const mp = x.material.map; if (mp) { mp.colorSpace = ''; mp.needsUpdate = true; x.material = new T.MeshStandardMaterial({ map: mp, roughness: .55 }); } else x.material = new T.MeshBasicMaterial({ vertexColors: !!x.geometry.attributes.color }); } }); const bx = new T.Box3().setFromObject(r), k = h / (bx.max.y - bx.min.y), o = g(); r.scale.multiplyScalar(k); r.position.y = -bx.min.y * k; o.add(r); const rest = {}; for (const n in b) rest[n] = b[n].quaternion.clone(); const e = new T.Euler(), q2 = new T.Quaternion(); o.userData = { bones: b, sayY: h + .2, bend: (n, x, y, z) => { if (b[n]) b[n].quaternion.copy(rest[n]).multiply(q2.setFromEuler(e.set(x, y, z))); } }; return o; }
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const K = window.K = { game, T, V, m, g, geo, mat, place, bake, ink, many, drop, leaf, tuft, rock, tree, bush, scatter, glow: FX.glow, pool: FX.pool, shaft: FX.shaft, motes: FX.motes, surface: FX.surface,  face, tex, label, sky, fog, token, load, person, hero, takeToken, burst, tween, to, wait, ease: E, clamp, lerp, TAU, rng, rand: (a, b) => a + Math.random() * (b - a), pickOf: a => a[Math.random() * a.length | 0], sfx, store, SET, S, coins, stat, stats, toast, banner, say, pop, pad, dock, sheet, item, thumb, view: setView, fit, on, keys, pick, onPlane, cast, screen, finish, start, title, pause, buzz, svg, shake: v => shake = Math.max(shake, v), setSong: s => { song = s; step = 0; }, note: (f, len, type, vol) => { if (SET.sfx && audio() && ac.state === 'running') note(f, ac.currentTime + .001, len, type, vol); }, hiss: (len, freq, vol) => { if (SET.sfx && audio() && ac.state === 'running') hiss(ac.currentTime + .001, len, freq, vol); }, now: () => ac ? ac.currentTime : 0, hz, intensity: .5, get state() { return state; }, get time() { return time; }, info: () => renderer.info, warp(dt) { time += dt; FX.G.time.value = time; if (state === 'play' && !K.hold) cfg.update && cfg.update(dt, time); twTick(dt); partTick(dt); } };
window.T = T;
