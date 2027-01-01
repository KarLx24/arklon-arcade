// Depth and surface: procedural textures, rim light, ambient occlusion, bloom, focus and grading.
// Everything is generated on the device, so it adds no download.
import * as T from './three-lite.js';
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- tiling height tiles: R = height, G = shade ----------
const N = 256, hsh = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, y, p, s, py = p) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (i, j) => hsh(((X + i) % p + p) % p, ((Y + j) % py + py) % py, s); return mix(mix(q(0, 0), q(1, 0), u), mix(q(0, 1), q(1, 1), u), v); };
const fbm = (x, y, p, s, o = 4) => { let a = .5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += a * vn(x * p, y * p, p, s + i); t += a; a *= .5; p *= 2; } return r / t; };
const cell = (x, y, p, s) => { let d1 = 9, d2 = 9, id = 0; x *= p; y *= p; const X = Math.floor(x), Y = Math.floor(y); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const cx = ((X + i) % p + p) % p, cy = ((Y + j) % p + p) % p, dx = X + i + hsh(cx, cy, s) * .8 + .1 - x, dy = Y + j + hsh(cx, cy, s + 1) * .8 + .1 - y, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; id = hsh(cx, cy, s + 2); } else if (d < d2) d2 = d; } return [d1, d2, id]; };
const rows = (x, y, nx, ny, gap, off = .5) => { const Y = y * ny, r = Math.floor(Y), X = x * nx + (r % 2) * off, c = Math.floor(X), fx = X - c, fy = Y - r, e = Math.min(Math.min(fx, 1 - fx) / nx * ny * 1, Math.min(fy, 1 - fy)); return [ss(0, gap, e), hsh(((c % nx) + nx) % nx, r, 5), fx, fy]; };
const TILE = {
  matte: (x, y) => { const f = fbm(x, y, 4, 1, 5); return [f, .5 + (f - .5) * .9]; },
  grain: (x, y) => { const f = fbm(x, y, 32, 7, 3); return [f, fbm(x, y, 3, 2, 3) * .6 + f * .4]; },
  wood: (x, y) => { const w = fbm(x, y, 3, 11, 3), g = vn(x * 40 + w * 7, y * 3, 47, 12, 3), h = vn(x * 110, y * 6, 110, 13, 6); return [g * .6 + h * .4, .2 + g * .45 + h * .25 + w * .15]; },
  plank: (x, y) => { const r = Math.floor(x * 5), e = Math.min((x * 5) % 1, 1 - (x * 5) % 1), q = ((y + hsh(r, 0, 3)) % 1 + 1) % 1, cut = Math.min(q, 1 - q), w = TILE.wood(x, (y + hsh(r, 1, 3)) % 1), k = ss(0, .05, e) * ss(0, .008, cut); return [k * .8 + w[0] * .2, k * (.45 + hsh(r, 2, 3) * .3 + w[1] * .35) ]; },
  brick: (x, y) => { const [e, id] = rows(x, y, 4, 8, .12), f = fbm(x, y, 16, 21, 3); return [e * .8 + f * .25, mix(.78, .3 + id * .45 + f * .2, e)]; },
  shingle: (x, y) => { const [e, id, , fy] = rows(x, y, 6, 8, .07), f = fbm(x, y, 16, 22, 2); return [e * (1 - fy * .75) + f * .12, e * (.32 + id * .35 + f * .2) * mix(1, .7, fy) + .1]; },
  cobble: (x, y) => { const [a, b, id] = cell(x, y, 7, 31), k = ss(.02, .22, b - a), f = fbm(x, y, 16, 23, 2); return [k * (1 - a * .6) + f * .1, k * (.4 + id * .35 + f * .2) + .08]; },
  stone: (x, y) => { const f = fbm(x, y, 5, 41, 5), [a, b] = cell(x, y, 4, 42); return [f * .7 + ss(0, .1, b - a) * .3, .3 + f * .45]; },
  soil: (x, y) => { const f = fbm(x, y, 8, 51, 4), [a, , id] = cell(x, y, 12, 52), p = ss(.34, .12, a) * (id > .78 ? 1 : 0); return [f * .8 + p * .35, .22 + f * .6 + p * .12]; },
  grass: (x, y) => { const c = fbm(x, y, 4, 61, 3), b = vn(x * 90 + c * 8, y * 26, 98, 62, 26), d = vn(x * 60, y * 40 + c * 6, 60, 63, 46); return [b * .6 + d * .4, .12 + c * .5 + b * .28 + d * .1]; },
  leaf: (x, y) => { const [a, b, id] = cell(x, y, 14, 71); return [(1 - a) * ss(0, .2, b - a), .25 + id * .4 + (1 - a) * .15]; },
  cloth: (x, y) => { const a = Math.sin(x * TAU * 32), b = Math.sin(y * TAU * 32), f = fbm(x, y, 4, 81, 3); return [(a * b * .5 + .5) * .7 + f * .3, .35 + f * .3 + a * b * .08]; },
  knit: (x, y) => { const X = x * 14, k = Math.abs((X % 1) - .5) * 2, v = ((y * 18 + k * .6) % 1 + 1) % 1, h = Math.sin(v * Math.PI) * (1 - k * k * .6); return [h, .25 + h * .45]; },
  paper: (x, y) => { const f = fbm(x, y, 24, 91, 4), c = fbm(x, y, 3, 92, 3); return [f, .45 + c * .1 + f * .1]; },
  siding: (x, y) => { const q = (y * 6) % 1, w = TILE.wood(y, x); return [q * .8 + w[0] * .15, .3 + ss(0, .12, q) * .22 + w[1] * .16]; }
};
// scale (tiles per unit), colour amount, bump
const TX = { matte: [.35, .30, .5], grain: [.5, .28, .6], wood: [.55, .55, .7], plank: [.34, .8, 1.6], brick: [.5, .8, 2], shingle: [.5, .9, 2.4], cobble: [.3, .9, 2.4], stone: [.4, .6, 1.6], soil: [.45, .85, 1.8], grass: [.3, .75, .7], leaf: [.7, .8, 1.6], cloth: [1.1, .35, .7], knit: [1.3, .5, 1.5], paper: [.3, .22, .3], siding: [.45, .5, 1.6] };
const tiles = {};
function tile(n) {
  if (tiles[n]) return tiles[n]; const d = new Uint8Array(N * N * 4), f = TILE[n]; let s = 0; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { const [h, g] = f(x / N, y / N); d[i] = cl(h) * 255; d[i + 1] = cl(g) * 255; d[i + 3] = 255; s += cl(g); }
  const k = .5 / (s / N / N); for (let i = 1; i < d.length; i += 4) d[i] = Math.min(255, d[i] * k); // same average, so colours stay true
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return tiles[n] = t;
}
export const G = { rim: { value: new T.Color('#bcd4ff') }, rimK: { value: .35 }, time: { value: 0 }, lite: false, hi: false };
// Adds a surface to a lit material. One shader program serves every surface: only the tile and numbers differ.
export function surface(m, name, { ts = 1, ta = 1, tb = 1, rim = 1, sway = 0, soft = 0 } = {}) {
  const q = TX[name], u = { uTile: { value: q ? tile(name) : tile('matte') }, uTx: { value: new T.Vector3(q ? q[0] * ts : .35, q ? q[1] * ta : 0, q ? q[2] * tb * .05 : 0) }, uRim: G.rim, uRimK: { value: rim }, uRimG: G.rimK, uTime: G.time, uSway: { value: sway } };
  m.userData.fx = u; m.customProgramCacheKey = () => 'ark' + (G.lite ? 0 : G.hi ? 2 : 1) + (sway ? 's' : '') + (soft ? 'f' : '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vOP; varying vec3 vON; uniform float uTime; uniform float uSway;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 oS = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vOP = position * oS; vON = normal / oS;
#ifdef USE_INSTANCING
vOP += instanceMatrix[3].xyz; vON = mat3(instanceMatrix) * normal;
#endif
${sway ? `{ vec3 wq = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
#ifdef USE_INSTANCING
wq += instanceMatrix[3].xyz;
#endif
float w = sin(uTime * 1.7 + wq.x * .7 + wq.z * .5) + .4 * sin(uTime * 3.9 + wq.x * 2. + position.x * 2.); transformed.x += w * uSway * max(0., position.y); }` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP; varying vec3 vON; uniform sampler2D uTile; uniform vec3 uTx; uniform vec3 uRim; uniform float uRimK; uniform float uRimG;
${G.lite ? '' : `vec2 triT(vec3 p, vec3 w) { return texture2D(uTile, p.zy).rg * w.x + texture2D(uTile, p.xz).rg * w.y + texture2D(uTile, p.xy).rg * w.z; }`}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${G.lite ? '' : `vec3 tw = pow(abs(normalize(vON)), vec3(6.)); tw /= tw.x + tw.y + tw.z; vec2 tt = triT(vOP * uTx.x, tw); float th = tt.r; diffuseColor.rgb *= 1. + (tt.g - .5) * 2. * uTx.y;`}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${soft ? 'normal = normalize(vNormal);' : ''}
${G.lite ? '' : `if (uTx.z > 0.) { float fade = 1. - smoothstep(.15, .6, max(length(dFdx(vOP)), length(dFdy(vOP))) * uTx.x * 24.); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 dh = ${G.hi ? 'vec2(triT((vOP + dFdx(vOP)) * uTx.x, tw).r - th, triT((vOP + dFdy(vOP)) * uTx.x, tw).r - th)' : 'vec2(dFdx(th), dFdy(th))'} * uTx.z * fade / uTx.x * .6; vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1); vec3 gr = sign(dt) * (dh.x * R1 + dh.y * R2); normal = normalize(abs(dt) * normal - gr); }`}`)
      .replace('#include <opaque_fragment>', `{ float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.); float up = .35 + .65 * clamp(normal.y * .5 + .5, 0., 1.); outgoingLight += uRim * (diffuseColor.rgb * .7 + .12) * fr * up * uRimK * uRimG; }
#include <opaque_fragment>`);
  };
  return m;
}
// Guess a surface from colour and shape, so nothing is left as one plain fill.
const hc = new T.Color(), hs = {};
export function guess(kind, color, o) {
  if (o.tx !== undefined) return o.tx || null; if (o.basic || o.e || o.metal > .3 || (o.rough ?? 1) < .45 || o.o < 1) return null; hc.set(color).getHSL(hs); const h = hs.h * 360;
  if (h > 75 && h < 165 && hs.s > .2) return kind === 'ball' || kind === 'ico' || kind === 'cone' ? 'leaf' : 'matte';
  if (h > 12 && h < 42 && hs.s > .2 && hs.l < .62 && (kind === 'box' || kind === 'cyl')) return 'wood';
  return kind === 'ball' || kind === 'cap' || kind === 'dome' ? 'grain' : 'matte';
}

// ---------- foliage and ground cover ----------
const sg = s => { let a = s * 7919 + 13; return () => { a = Math.imul(a ^ a >>> 15, 2246822519) + 0x9E3779B9 | 0; let t = Math.imul(a ^ a >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; }; };
function build(P, N, C, I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); if (C) g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); return g; }
// A clump of leaves: many small bent cards on an ellipsoid, lit like a soft ball, darker inside and below.
export function leaves(r = 1, n = 190, size = .3, seed = 1, sq = .86) {
  const R = sg(seed), P = [], Nn = [], C = [], I = []; const core = new T.SphereGeometry(r * .8, 10, 8), cp = core.attributes.position, cn = core.attributes.normal; for (let i = 0; i < cp.count; i++) { P.push(cp.getX(i), cp.getY(i) * sq, cp.getZ(i)); Nn.push(cn.getX(i), cn.getY(i), cn.getZ(i)); const k = .42 + .2 * (cn.getY(i) * .5 + .5); C.push(k, k, k); } for (const i of core.index.array) I.push(i); core.dispose();
  const a = new T.Vector3(), u = new T.Vector3(), v = new T.Vector3(), d = new T.Vector3(); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), t = i * 2.39996 + R() * .5; d.set(Math.cos(t) * q, y, Math.sin(t) * q); const rr = r * (.8 + R() * .26); a.set(d.x * rr, d.y * rr * sq, d.z * rr); u.set(R() - .5, R() - .5, R() - .5).cross(d).normalize(); v.crossVectors(d, u); u.addScaledVector(d, .25 + R() * .5).normalize(); const s = size * r * (.7 + R() * .6), w = s * .42, b = P.length / 3, k = (.62 + .5 * ss(-.9, .9, y)) * (.82 + R() * .36);
    [[0, 0, .8], [.5, 1, .95], [.5, -1, .95], [1, 0, 1.12]].forEach(([l, m, z]) => { P.push(a.x + u.x * s * l + v.x * w * m, a.y + u.y * s * l + v.y * w * m, a.z + u.z * s * l + v.z * w * m); Nn.push(d.x, d.y, d.z); C.push(k * z, k * z, k * z); }); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  return build(P, Nn, C, I);
}
// A tuft of grass blades, darker at the root.
export function tuft(h = .3, n = 7, spread = .12, seed = 1, w = .03) { const R = sg(seed), P = [], Nn = [], C = [], I = []; for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, H = h * (.6 + R() * .5), l = a + (R() - .5), lx = Math.cos(l) * H * .45, lz = Math.sin(l) * H * .45, px = -Math.sin(l) * w, pz = Math.cos(l) * w, b = P.length / 3; [[0, 1, .45], [0, -1, .45], [.5, .75, .85], [.5, -.75, .85], [1, 0, 1.25]].forEach(([t, s, c]) => { P.push(x + lx * t * t + px * s, H * t * (1 - .12 * t), z + lz * t * t + pz * s); Nn.push(lx * .3, 1, lz * .3); C.push(c, c, c); }); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4); } return build(P, Nn, C, I); }
export function rock(r = 1, seed = 1, rough = .28, det = 2) { const g0 = new T.IcosahedronGeometry(r, det), p = g0.attributes.position, m = new Map(); const R = sg(seed); const o = [R() * 9, R() * 9, R() * 9]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; if (!m.has(k)) m.set(k, 1 + (vn(x * 1.3 / r + o[0], y * 1.3 / r + z * .9 / r + o[1], 64, seed) - .5) * 2 * rough + (vn(x * 3 / r + o[2], z * 3 / r + y * 2 / r, 64, seed + 9) - .5) * rough * .7); const f = m.get(k); p.setXYZ(i, x * f, y * f * .8, z * f); } g0.computeVertexNormals(); g0.deleteAttribute('uv'); const n = p.count, I = new Uint16Array(n); for (let i = 0; i < n; i++) I[i] = i; g0.setIndex(new T.BufferAttribute(I, 1)); return g0; }

// ---------- light in the air ----------
let soft; const softTex = () => { if (soft) return soft; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.15, .62], [.4, .2], [.7, .05], [1, 0]].forEach(([p, a]) => q.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = q; x.fillRect(0, 0, 128, 128); soft = new T.CanvasTexture(c); soft.colorSpace = T.SRGBColorSpace; return soft; };
export function glow(color, size = 1, k = .6) { const s = new T.Sprite(new T.SpriteMaterial({ map: softTex(), color, opacity: k, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); s.scale.setScalar(size); s.raycast = () => {}; return s; }
// A soft pool of light or shade lying on a surface.
export function pool(color, w = 1, h = w, k = .6, dark) { const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: softTex(), color, opacity: k, transparent: true, depthWrite: false, blending: dark ? 1 : T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 })); o.rotation.x = -Math.PI / 2; o.raycast = () => {}; return o; }
export function shaft(color, a = 1, b = 2, h = 5, k = .25) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-a / 2, 0, 0, a / 2, 0, 0, -b / 2, -h, 0, b / 2, -h, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setIndex([0, 2, 1, 2, 3, 1]); const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color) }, k: { value: k }, t: G.time }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float k, t; void main(){ float e = smoothstep(0., .35, v.x) * smoothstep(1., .65, v.x); float r = .8 + .2 * sin(v.x * 22. + t * .25) * sin(v.x * 9. - t * .17); gl_FragColor = vec4(c, e * r * smoothstep(0., .5, v.y) * k); }' })); o.raycast = () => {}; return o; }
// Dust, pollen, snow or embers drifting in a box.
export function motes(n, box, color = '#fff', { size = .06, rise = .08, drift = .25, k = .7, add = true } = {}) { const P = new Float32Array(n * 3), S = new Float32Array(n); for (let i = 0; i < n; i++) { P[i * 3] = (Math.random() - .5) * box[0]; P[i * 3 + 1] = Math.random() * box[1]; P[i * 3 + 2] = (Math.random() - .5) * box[2]; S[i] = Math.random(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('sd', new T.BufferAttribute(S, 1));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : 1, uniforms: { c: { value: new T.Color(color) }, k: { value: k }, t: G.time, h: { value: box[1] }, z: { value: size }, r: { value: rise }, d: { value: drift }, px: G.px }, vertexShader: 'attribute float sd; varying float a; uniform float t, h, z, r, d, px; void main(){ vec3 p = position; p.y = mod(p.y + t * r * (.5 + sd), h); p.x += sin(t * .4 + sd * 40.) * d; p.z += cos(t * .33 + sd * 70.) * d; a = smoothstep(0., .12, p.y / h) * smoothstep(1., .8, p.y / h) * (.55 + .45 * sin(t * (1. + sd) + sd * 90.)); vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = z * (.5 + sd) * px / -q.z; }', fragmentShader: 'varying float a; uniform vec3 c; uniform float k; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c, smoothstep(.5, .05, d) * a * k); }' })); o.frustumCulled = false; o.raycast = () => {}; return o; }
G.px = { value: 900 };

// ---------- the finishing pass ----------
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function makePost(renderer, L = {}) {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new T.BufferGeometry(), sc = new T.Scene(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)); geo.setAttribute('uv', new T.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2)); const quad = new T.Mesh(geo); quad.frustumCulled = false; sc.add(quad);
  const mk = (f, u, x = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...x }), val = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
  const DZ = 'uniform sampler2D tD; uniform vec2 nf; float vz(vec2 p){ float d = texture2D(tD, p).x; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }';
  const ao = mk(`varying vec2 v; ${DZ} uniform vec2 px; uniform vec2 pr; uniform float rad, str;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 pos(vec2 p){ float z = vz(p); return vec3((p * 2. - 1.) * pr * z, -z); }
void main(){ vec3 P = pos(v); if (-P.z > nf.y * .96) { gl_FragColor = vec4(1., -P.z, 0., 1.); return; }
vec3 a = pos(v + vec2(px.x, 0.)) - P, b = P - pos(v - vec2(px.x, 0.)), c = pos(v + vec2(0., px.y)) - P, d = P - pos(v - vec2(0., px.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
float s = 0., r0 = ign(gl_FragCoord.xy) * 6.2832; vec2 R = rad / (pr * 2. * -P.z); R = min(R, vec2(.12)); for (int i = 0; i < 10; i++) { float f = (float(i) + .5) / 10., t = r0 + float(i) * 2.39996; vec3 q = pos(v + vec2(cos(t), sin(t)) * R * f) - P; float l = length(q); s += max(0., dot(q, n) / (l + .0001) - .08 ) * smoothstep(rad * 1.6, rad * .3, l); }
gl_FragColor = vec4(clamp(1. - s / 10. * str, 0., 1.), -P.z, 0., 1.); }`, val({ tD: null, nf: new T.Vector2(), px: new T.Vector2(), pr: new T.Vector2(), rad: L.aoR ?? .6, str: (L.ao ?? 1) * 2.1 }));
  const abl = mk(`varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec2 c = texture2D(t, v).rg; float s = c.r, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, v + d * float(i)).rg; float k = exp(-abs(q.g - c.g) * 6. / (.3 + c.g * .03)) * (1. - abs(float(i)) * .2); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }`, val({ t: null, d: new T.Vector2() }));
  const down = mk(`varying vec2 v; uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec3 a = min(texture2D(t, v + d * vec2(-1., -1.)).rgb, 8.), b = min(texture2D(t, v + d * vec2(1., -1.)).rgb, 8.), c = min(texture2D(t, v + d * vec2(-1., 1.)).rgb, 8.), e = min(texture2D(t, v + d).rgb, 8.); vec3 s = (a + b + c + e) * .25; if (th > 0.) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(th, th + .9, l); } gl_FragColor = vec4(s, 1.); }`, val({ t: null, d: new T.Vector2(), th: 0 }));
  const blur = mk(`varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 s = texture2D(t, v).rgb * .227; s += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .316; s += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * .0703; gl_FragColor = vec4(s, 1.); }`, val({ t: null, d: new T.Vector2() }));
  const out = mk(`varying vec2 v; uniform sampler2D tC, tA, tB, tW, tF; ${DZ} uniform float bloom, dof, fd, fr, vig, sat, con; uniform vec3 sh, hi; uniform vec2 asp;
void main(){ vec3 c = texture2D(tC, v).rgb; float z = vz(v); 
if (dof > 0.) { float k = (z > fd ? smoothstep(fr, fr * 3.2, z - fd) : smoothstep(fr, fr * 2.6, fd - z) * .8) * dof; c = mix(c, texture2D(tF, v).rgb, k); }
float a = texture2D(tA, v).r; c *= mix(vec3(a), vec3(1.), sh * (1. - a) * .6);
c += (texture2D(tB, v).rgb * .55 + texture2D(tW, v).rgb * .75) * bloom;
float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c *= mix(sh * 2., hi * 2., smoothstep(0., .75, l)) * .5 * 1. + .5;
c = max(vec3(0.), mix(c, c * smoothstep(vec3(-.12), vec3(.55), c) * 1.02, con)); vec2 q = (v - .5) * asp; c *= 1. - vig * smoothstep(.25, 1.05, dot(q, q) * 2.2);
gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; }`.replace('c *= mix(sh * 2., hi * 2., smoothstep(0., .75, l)) * .5 * 1. + .5;', 'c *= mix(sh, hi, smoothstep(0., .7, l));'),
    { ...val({ tC: null, tA: null, tB: null, tW: null, tF: null, tD: null, nf: new T.Vector2(), bloom: L.bloom ?? .5, dof: L.dof ?? 0, fd: 10, fr: L.focus ?? 6, vig: L.vig ?? .22, sat: L.sat ?? 1.06, con: L.con ?? .16, sh: new T.Color(L.shade || '#e9ecff'), hi: new T.Color(L.warm || '#fffaf0'), asp: new T.Vector2(1, 1) }) }, { toneMapped: true });
  ['sh', 'hi'].forEach(k => { const c = out.uniforms[k].value, l = Math.max(c.r, c.g, c.b); c.multiplyScalar(1 / l); });
  let rt, A, B, C1, C2, D1, D2, W = 0, H = 0; const opt = { type: T.UnsignedInt101111Type, format: T.RGBFormat, depthBuffer: false }, mkrt = (w, h, o = opt) => new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), o);
  const free = () => { [rt, A, B, C1, C2, D1, D2].forEach(x => x && x.dispose()); if (rt && rt.depthTexture) rt.depthTexture.dispose(); rt = null; W = 0; };
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
  return { free, out, render(scene, camera, dist) {
    const s = renderer.getDrawingBufferSize(new T.Vector2()); if (s.x !== W || s.y !== H) { free(); W = s.x; H = s.y; rt = mkrt(W, H, { ...opt, depthBuffer: true, samples: 4, depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) }); const a8 = { type: T.HalfFloatType, format: T.RGFormat, depthBuffer: false }; A = mkrt(W / 2, H / 2, a8); B = mkrt(W / 2, H / 2, a8); C1 = mkrt(W / 4, H / 4); C2 = mkrt(W / 4, H / 4); D1 = mkrt(W / 8, H / 8); D2 = mkrt(W / 8, H / 8); this.F = null; }
    const sh = renderer.info.autoReset; renderer.info.autoReset = false; renderer.info.reset();
    renderer.setRenderTarget(rt); renderer.render(scene, camera); const t = Math.tan(camera.fov * Math.PI / 360), nf = [camera.near, camera.far], sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    let u = ao.uniforms; u.tD.value = rt.depthTexture; u.nf.value.set(...nf); u.px.value.set(2 / W, 2 / H); u.pr.value.set(t * camera.aspect, t); if (!L.aoR) u.rad.value = dist * .035; run(ao, A); u = abl.uniforms; u.t.value = A.texture; u.d.value.set(2 / W, 0); run(abl, B); u.t.value = B.texture; u.d.value.set(0, 2 / H); run(abl, A);
    u = down.uniforms; const o = out.uniforms; if (o.dof.value > 0) { if (!this.F) { this.F = mkrt(W / 4, H / 4); } u.t.value = rt.texture; u.th.value = 0; u.d.value.set(1 / W, 1 / H); run(down, C1); blur.uniforms.t.value = C1.texture; blur.uniforms.d.value.set(4 / W, 0); run(blur, C2); blur.uniforms.t.value = C2.texture; blur.uniforms.d.value.set(0, 4 / H); run(blur, this.F); o.tF.value = this.F.texture; }
    u.t.value = rt.texture; u.th.value = L.bloomAt ?? .95; u.d.value.set(1 / W, 1 / H); run(down, C1); const b = blur.uniforms; b.t.value = C1.texture; b.d.value.set(4 / W, 0); run(blur, C2); b.t.value = C2.texture; b.d.value.set(0, 4 / H); run(blur, C1);
    u.t.value = C1.texture; u.th.value = 0; u.d.value.set(2 / W, 2 / H); run(down, D1); for (let i = 1; i < 3; i++) { b.t.value = D1.texture; b.d.value.set(8 * i / W, 0); run(blur, D2); b.t.value = D2.texture; b.d.value.set(0, 8 * i / H); run(blur, D1); }
    o.tC.value = rt.texture; o.tA.value = A.texture; o.tB.value = C1.texture; o.tW.value = D1.texture; o.tD.value = rt.depthTexture; o.nf.value.set(...nf); o.fd.value = dist; o.asp.value.set(Math.min(1, W / H), Math.min(1, H / W)); run(out, null); renderer.shadowMap.autoUpdate = sa; renderer.info.autoReset = sh;
  } };
}
// A painted sky: gradient, sun glow, soft clouds, stars. Dithered so it never bands.
export function paintSky(top, bottom, mid, o = {}) {
  const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), R = sg(o.seed || 3); let q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, top); if (mid) q.addColorStop(.55, mid); q.addColorStop(1, bottom); x.fillStyle = q; x.fillRect(0, 0, W, H);
  if (o.stars) for (let i = 0; i < o.stars; i++) { x.fillStyle = `rgba(255,250,230,${.25 + R() * .7})`; const s = R() < .1 ? 1.4 : .8; x.beginPath(); x.ellipse(R() * W, R() * H * .7, s * .6, s, 0, 0, TAU); x.fill(); }
  if (o.sun) { const [sx, sy, sc, sr = .5] = o.sun; x.globalCompositeOperation = 'screen'; q = x.createRadialGradient(sx * W, sy * H, 0, sx * W, sy * H, sr * W); q.addColorStop(0, sc); q.addColorStop(.12, sc + 'aa'); q.addColorStop(1, sc + '00'); x.fillStyle = q; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
  if (o.clouds) for (let i = 0; i < o.clouds; i++) { const cx = R() * W, cy = (o.cy ?? .12) * H + R() * H * (o.ch ?? .4), w = 40 + R() * 90, col = o.cloud || '#ffffff', sh = o.cloudShade || mid || bottom; for (let p = 0; p < 2; p++) for (let j = 0; j < 16; j++) { const t = R() * 2 - 1, r = w * .22 * (1 - t * t * .7) * (.6 + R() * .7), px = cx + t * w, py = cy - r * .25 * (p ? 1.5 : -.3) - R() * 7; const g = x.createRadialGradient(px, py, 0, px, py, r); const k = p ? col : sh; g.addColorStop(0, k + (p ? '66' : '55')); g.addColorStop(.6, k + '30'); g.addColorStop(1, k + '00'); x.fillStyle = g; x.beginPath(); x.ellipse(px, py, r, r * .62, 0, 0, TAU); x.fill(); } }
  const im = x.getImageData(0, 0, W, H), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 2.2; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
