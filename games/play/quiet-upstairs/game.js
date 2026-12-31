// Quiet Upstairs: an endless climb. Speed makes height, height makes noise.
(() => {
  const { m, g, bake, V, clamp, lerp, rand, pickOf } = K, W = 4.7, FH = 2.05, PI = Math.PI;
  const WHO = {
    nudge: { n: 'Perpetua Nudge', s: 'Steady. Longer combos', look: { skin: '#e2ad84', hair: 'long', hairC: '#6b3d24', top: '#ff7a1c', coat: 1, trim: '#ffd9a8', belt: '#c94f0a', hat: 'bobble', hatC: '#2f63c9', hatB: '#f5efe2', shoe: '#e24d6b', sock: '#f0e2c8', lids: '#d1986f' }, combo: 1.25, acc: 1 },
    downs: { n: 'Mr. Flannery Downs', s: 'Quick on his feet', look: { skin: '#c98d63', hair: 'side', hairC: '#8d8f96', top: '#3b8f5a', coat: 1, trim: '#d8f0c4', belt: '#1f5a38', tache: '#8d8f96', glasses: '#20303c', shoe: '#7a4a2a', sock: '#d9e6d0' }, combo: 1, acc: 1.3 },
    colonel: { n: 'Colonel Bannister', s: 'Wrong way: drops one floor, then flies five', look: { skin: '#a8683f', hair: 'bald', top: '#8a2f4f', coat: 1, trim: '#f0c65a', belt: '#f0c65a', tache: '#f4f0e6', hat: 'cap', hatC: '#8a2f4f', hatB: '#f0c65a', shoe: '#20160f', sock: '#efe6d2' }, combo: 1, acc: 1, skill: 1, need: 100 }
  };
  const TENANTS = ['It’s not me. It’s upstairs.', 'Dancing? At this hour? Upstairs.', 'I thought it was you.', 'We wrote to the landlord. In 1988.', 'Do you hear a trombone?', 'Shh. My soup is asleep.', 'If you find them, ask for the recipe.', 'Up. It’s always up.', 'Is it cold, or is it just the building?', 'I only came out for the milk.'];
  const FEELS = ['Quiet', 'Humming', 'Thumping', 'Rattling', 'Roaring', 'The whole building'];
  const ZONES = [['#17304f', '#0a1626', '#7fb4dc', 'Ground floors'], ['#2a2a5e', '#0d0d26', '#9fa6ef', 'The long corridor'], ['#154a4e', '#061c20', '#7fd6cf', 'Above the pipes'], ['#4a2148', '#1c0a1e', '#e59fd0', 'The loud floors'], ['#0b0f1c', '#020308', '#dfe9ff', 'Past the roof']];
  let world, plats = [], walls = [], hero, who, P, frost, frostMat, camY, cam, run, notes = [], doors, wallTpl, tpl, rnd, spd;
  const wood = '#7d4a2c', ice = '#a9d9f2';

  function platTpl(w, kind) {
    const a = g(); const c = kind === 'ice' ? '#bfe8fb' : kind === 'crack' ? '#8b7a6a' : wood; m('box', [w, .26, 1.7, .07], c, { rough: kind === 'ice' ? .12 : .6 }, a); if (kind !== 'ice') { m('box', [w * .84, .05, 1.1, .02], kind === 'crack' ? '#6d5d50' : kind === 'move' ? '#e4562e' : '#c8dfee', { p: [0, .14, .05] }, a); m('box', [w, .12, .1, .03], '#5c331d', { p: [0, -.1, .84] }, a); }
    const n = Math.max(2, Math.round(w / .7)); for (let i = 0; i <= n; i++) m('cyl', [.035, .05, .62, 8], i % n ? '#d7e6ee' : '#8a5030', { p: [-w / 2 + .1 + i * (w - .2) / n, .42, -.72] }, a); m('box', [w, .08, .12, .04], '#8a5030', { p: [0, .76, -.72] }, a); if (kind === 'crack') for (let i = 0; i < 4; i++) m('box', [.05, .06, rand(.6, 1.2), 0], '#3a2c22', { p: [rand(-w / 2.4, w / 2.4), .15, 0], r: [0, rand(-.9, .9), 0] }, a);
    for (let i = 0; i < w * 1.6; i++) m('cone', [.05, rand(.15, .4), 6], '#dff4ff', { p: [rand(-w / 2, w / 2), -.25, rand(.3, .8)], r: [PI, 0, 0], rough: .1 }, a); return bake(a);
  }
  function section(k) {
    const a = g(); m('box', [W * 2 + 1.6, 8.2, .3, 0], '#5f86a8', { p: [0, 0, -1.55] }, a); for (let i = 0; i < 11; i++) m('box', [.06, 8.2, .06, 0], '#547b9e', { p: [-5 + i, 0, -1.38] }, a); m('box', [W * 2 + 1.6, .22, .2, .04], '#d8e8f0', { p: [0, -3.9, -1.35] }, a);
    [-1, 1].forEach(s => { m('box', [.7, 8.2, 3.4, .05], '#3d607f', { p: [s * (W + .72), 0, -.1] }, a); m('box', [.12, 8.2, .24, .04], '#d8e8f0', { p: [s * (W + .4), 0, 1.5] }, a); });
    const D = [[-2.6, 1.9], [2.4, -1.6], [0, .4]][k], x = D[0]; // a warm door and a cold window
    m('box', [1.5, 2.6, .12, .05], '#4a2a18', { p: [x, .2, -1.36] }, a); m('box', [1.24, 2.4, .1, .04], ['#b8472f', '#2f7a5c', '#d09a2c'][k], { p: [x, .16, -1.3] }, a); m('box', [.9, .7, .06, .02], '#ffd27a', { p: [x, .8, -1.24], basic: 1 }, a); m('box', [1.24, .07, .1, 0], '#ffca6a', { p: [x, -1.06, -1.2], basic: 1 }, a); m('ball', [.07, 10, 8], '#f2c04c', { p: [x + .46, -.05, -1.2], metal: .7, rough: .3 }, a);
    const X = D[1] === .4 ? 3.2 : -x; m('box', [1.7, 1.9, .1, .05], '#e4eef4', { p: [X, 1.6, -1.36] }, a); m('box', [1.45, 1.65, .06, 0], '#10254a', { p: [X, 1.6, -1.31] }, a); for (let i = 0; i < 9; i++) m('ball', [.03, 6, 4], '#ffffff', { p: [X + rand(-.6, .6), 1.6 + rand(-.7, .7), -1.27], basic: 1 }, a); m('box', [.08, 1.7, .08, 0], '#e4eef4', { p: [X, 1.6, -1.27] }, a); m('box', [1.5, .08, .08, 0], '#e4eef4', { p: [X, 1.6, -1.27] }, a);
    m('cyl', [.07, .07, 8.2, 10], '#b9793f', { p: [k - 1 + 1.6, 0, -1.25], metal: .6, rough: .35 }, a); m('box', [.7, .5, .06, .02], '#f4ead2', { p: [x > 0 ? .4 : -.5, -2.4, -1.35], r: [0, 0, .06] }, a);
    const b = bake(a); b.userData.k = k; return b;
  }
  const kindAt = i => i < 14 ? 'wood' : i % 25 === 0 ? 'wood' : (r => r < .13 && i > 30 ? 'move' : r < .24 && i > 45 ? 'crack' : r < .4 && i > 18 ? 'ice' : 'wood')(rnd());
  function addPlat(i) {
    const full = i % 25 === 0, hard = clamp(i / 260), w = full ? 9.6 : [5.2, 4.2, 3.4, 2.7][clamp(Math.floor(rnd() * 2 + hard * 2.4), 0, 3)], kind = full ? 'wood' : kindAt(i), key = w + kind;
    let o = plats.find(p => p.key === key && p.free); if (!o) { if (!tpl[key]) tpl[key] = platTpl(w, kind); const mesh = tpl[key].clone(); world.add(mesh); o = { key, mesh, w, kind }; plats.push(o); }
    const lx = W - w / 2; Object.assign(o, { free: false, i, x: full ? 0 : (rnd() * 2 - 1) * lx, y: i * FH, t: rnd() * 6, cr: 0, item: null }); o.mesh.visible = true; o.mesh.position.set(o.x, o.y - .16, 0); o.mesh.rotation.z = 0; o.lx = lx;
    if (full && i) { const l = K.label('Floor ' + i, { size: .55, bg: '#10253cdd' }); l.position.set(-3.4, .95, -1); o.mesh.add(l); o.tag = l; }
    else if (i > 4 && rnd() < .2) { const heat = rnd() < .16; const it = heat ? bottle() : letter(); it.position.set(o.x + (rnd() - .5) * w * .5, o.y + .75, 0); world.add(it); notes.push({ o: it, heat, y: o.y, x: it.position.x, pl: o, off: it.position.x - o.x }); }
    return o;
  }
  const letter = () => { const a = g(); m('box', [.46, .32, .05, .02], '#fff6df', {}, a); m('shape', [[[-.22, .15], [.22, .15], [0, -.05]], .02], '#ff9d5c', { p: [0, 0, .03] }, a); return bake(a); };
  const bottle = () => { const a = g(); m('box', [.42, .56, .18, .09], '#e0322f', {}, a); m('cyl', [.09, .11, .14], '#e0322f', { p: [0, .33, 0] }, a); m('cyl', [.07, .07, .08], '#ffe7b0', { p: [0, .42, 0] }, a); return bake(a); };

  function reset(o) {
    plats.forEach(p => { p.free = true; p.mesh.visible = false; if (p.tag) { K.drop(p.tag); p.tag = null; } }); notes.forEach(n => K.drop(n.o)); notes = []; rnd = K.rng(o && o.mode === 'daily' ? +new Date().toISOString().slice(0, 10).replace(/-/g, '') : Math.random() * 1e9); run = { top: 0, next: 0, notes: 0, combo: 0, cf: 0, ct: 0, best: 0, score: 0, live: o ? 1 : 0, zone: 0, skill: 1, said: 0 };
    for (; run.next < 14; run.next++) addPlat(run.next); P = { pl: plats.find(p => !p.free && p.i === 0),  x: 0, y: 0, vx: 0, vy: 0, on: true, dir: 1, floor: 0, coyote: 0, buf: 0, f: 1, spin: 0 }; frost.position.y = -9; run.fy = -9; camY = 3; zone(0, true); if (K.tok) K.drop(K.tok); K.token(world, [4.2, 25 * FH + .5, -1], 1.2);
  }
  function zone(z, now) { const c = ZONES[z % ZONES.length]; K.sky(c[0], c[1]); K.fog(c[1], 8, 30); walls.forEach(w => 0); if (!now) { K.banner(c[3]); K.hemi.color.set(c[2]); } else K.hemi.color.set('#cfe6ff'); }
  function setHero(id) { if (hero) K.drop(hero); who = WHO[id]; hero = K.person({ h: 1.16, ...who.look }); world.add(hero); }
  function jump() { if (!(P.on || P.coyote > 0)) { P.buf = .12; return; } const s = Math.abs(P.vx); P.vy = 12.9 + s * .92; P.on = false; P.coyote = 0; P.buf = 0; P.spin = s > 8.5 ? 1 : 0; K.sfx(s > 8.5 ? 'big' : 'jump'); K.burst(V(P.x, P.y + .1, .3), { n: 6, color: '#dff4ff', speed: 1.6, up: .6, size: .07 }); if (P.pl && P.pl.kind === 'crack') P.pl.cr = .01; }
  function skill() { if (!who.skill || !run.skill || run.top < 2) return; run.skill = 0; run.back = run.top + 20; P.y = Math.max(run.fy + 2, P.y - FH); P.vy = 34; P.on = false; P.spin = 1; K.sfx('horn'); K.say(hero, 'Wrong way!', 1.4); }
  function land(pl) {
    P.on = true; P.vy = 0; P.y = pl.y; P.pl = pl; P.spin = 0; const d = pl.i - P.floor; if (d >= 2) { run.combo++; run.cf += d; run.ct = 2.7 * who.combo; K.sfx('pop', 1 + run.combo * .06); K.shake(.05 * d); K.pop(hero, d > 3 ? d + ' floors!' : '+' + d, '#ffd27a'); K.burst(V(P.x, P.y + .1, .4), { n: 8 + d * 3, color: ['#ff7a1c', '#ffd27a', '#ffffff'], speed: 3 }); } else if (d === 1 || d < 0) endCombo(); if (d) K.sfx('step'); P.floor = pl.i;
    if (pl.i > run.top) { run.top = pl.i; if (pl.i % 25 === 0) { const n = pl.i / 25; K.sfx('good'); K.say(V(n % 2 ? -2.6 : 2.4, pl.y + 2.4, -1), TENANTS[(n - 1) % TENANTS.length], 3.4, 'Flat ' + pl.i); if (n % 2 === 0 && run.live) { run.zone++; zone(run.zone); } } if (run.back && run.top >= run.back) { run.skill = 1; run.back = 0; K.toast('Wrong way is ready'); } }
  }
  function endCombo() { if (run.combo > 1) { const pts = run.cf * run.cf; run.score += pts; run.best = Math.max(run.best, run.cf); if (run.live) K.toast(`${run.cf} floors of noise: +${pts}`); } run.combo = 0; run.cf = 0; run.ct = 0; }

  function sim(dt, t, auto) {
    const k = K.keys, full = K.opts.ctrl === 'full' && !auto, max = 11.2;
    if (full) { const ax = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); if (ax) { P.vx += ax * (Math.sign(P.vx) === ax ? 15 : 34) * who.acc * dt; P.dir = ax; } else if (P.on) P.vx *= Math.pow(P.pl && P.pl.kind === 'ice' ? .4 : .002, dt); }
    else { P.vx += P.dir * 9.5 * who.acc * dt; if (Math.abs(P.vx) < 3) P.vx = 3 * P.dir; }
    P.vx = clamp(P.vx, -max, max); P.x += P.vx * dt; if (Math.abs(P.x) > W - .25) { P.x = Math.sign(P.x) * (W - .25); P.vx *= -(full ? .92 : 1); P.dir = Math.sign(P.vx) || -P.dir; if (Math.abs(P.vx) > 5) K.sfx('step'); }
    const py = P.y; P.buf -= dt; if (!P.on) { P.vy -= 32 * dt; P.y += P.vy * dt; P.coyote -= dt; }
    for (const p of plats) { if (p.free) continue; if (p.kind === 'move') { const nx = Math.sin(t * .9 + p.t) * p.lx; p.dx = nx - p.x; p.x = nx; p.mesh.position.x = nx; } if (p.cr) { p.cr += dt; p.mesh.rotation.z = Math.sin(t * 50) * .02; if (p.cr > .55) { p.free = true; p.mesh.visible = false; K.sfx('thud'); K.burst(V(p.x, p.y, 0), { n: 16, color: ['#8b7a6a', '#dff4ff'], spread: p.w, speed: 2 }); if (P.pl === p) { P.on = false; P.coyote = .06; } } }
      if (!P.on && P.vy <= 0 && py >= p.y - .02 && P.y <= p.y && Math.abs(P.x - p.x) < p.w / 2 + .18) { land(p); if (p.kind === 'crack') p.cr = .01; } }
    if (P.on) { const p = P.pl; if (p.kind === 'move') P.x += p.dx || 0; if (p.free || Math.abs(P.x - p.x) > p.w / 2 + .2) { P.on = false; P.vy = 0; P.coyote = .09; } else if (P.buf > 0) jump(); }
    if (P.y > camY + 5) camY = P.y - 5; camY = lerp(camY, P.y + 1.8, 1 - Math.pow(.02, dt));
    hero.position.set(P.x, P.y, .1); P.f = lerp(P.f, P.dir, .2); hero.rotation.y = P.f * 1.15; hero.rotation.z = P.spin ? hero.rotation.z - P.dir * dt * 13 : lerp(hero.rotation.z % (PI * 2), 0, .3); hero.userData.pose(P.on ? (Math.abs(P.vx) > .6 ? 'run' : 'idle') : 'jump', P.on ? P.x * 2.4 * P.dir : t, clamp(Math.abs(P.vx) / 7, .3, 1));
    walls.forEach((w, i) => { const base = Math.floor(camY / 8) + i - 1, y = base * 8 + 4; if (w.position.y !== y) w.position.y = y; });
    while (run.next * FH < camY + 14) addPlat(run.next++); plats.forEach(p => { if (!p.free && p.y < Math.min(camY - 12, run.fy - 1)) { p.free = true; p.mesh.visible = false; if (p.tag) { K.drop(p.tag); p.tag = null; } } });
    for (let i = notes.length; i--;) { const n = notes[i]; n.x = n.pl.x + n.off; n.o.position.set(n.x, n.y + .8 + Math.sin(t * 3 + n.off * 9) * .1, .15); n.o.rotation.y = t * 1.6; if (Math.abs(n.x - P.x) < .75 && Math.abs(n.y + .8 - P.y - .7) < 1) { if (run.live) { if (n.heat) { run.fy -= 7; K.sfx('sizzle'); K.toast('Hot water bottle. The Draught backs off.'); } else { run.notes++; run.score += 5; K.sfx('coin'); K.pop(n.o, '+5', '#fff'); } } K.drop(n.o); notes.splice(i, 1); } else if (n.y < camY - 12) { K.drop(n.o); notes.splice(i, 1); } }
  }
  K.game({
    id: 'quiet-upstairs', title: 'Quiet Upstairs', accent: '#ff8a3c', ink: '#081320', scoreName: 'points',
    blurb: 'It is three in the morning, the boiler is broken and somebody upstairs is dancing. Go up and complain before the cold catches you.',
    tribute: { short: 'Icy Tower', about: 'Icy Tower (Free Lunch Design, 2001) was a small PC game that found a second life on Facebook. It had one idea: the faster you run, the higher you jump.', kept: ['Speed turns into jump height', 'Combos for skipping floors', 'A climb that never ends'], ours: ['The story: you are the noise you came to complain about', 'The Draught, frost that climbs behind you', 'Tenants, polite notes, hot water bottles and a one-button mode', 'Music that gets louder as you play better'] },
    story: { world: 'Everyone who opens a door says the same thing: “It’s not me. It’s upstairs.” Big jumps land on the beat, so the better you climb, the louder the building gets. It has no top, because the noise was you all along.', cast: [['Perpetua Nudge', 'Has written forty-one polite notes. This is not a polite note.'], ['Mr. Flannery Downs', 'Lives one floor below you and is on his way up to complain about you.'], ['Colonel Bannister', 'Only ever slides down. Goes down one floor, then flies up five.'], ['The Draught', 'The cold from the broken boiler, always one stair behind.']] },
    how: [['Goal', 'Climb as high as you can. Stay above the frost.'], ['One button', 'Space, up arrow or click to jump. You run and turn round by yourself.', 'Tap anywhere to jump. You run and turn round by yourself.'], ['Full control', 'Arrow keys to run, Space to jump', 'Use the arrow buttons to run and Jump to jump'], ['Speed', 'The longer you run, the higher you jump. Turn at a wall to keep your speed.'], ['Noise', 'Skip two or more floors several times in a row for a big bonus.'], ['Pick up', 'Letters score points. Hot water bottles push the frost back.']],
    options: [{ id: 'ctrl', label: 'Controls', choices: [['one', 'One button', 'You run by yourself'], ['full', 'Full control', 'Run and jump']] }, { id: 'who', label: 'Climber', choices: sv => Object.entries(WHO).map(([k, w]) => [k, w.n, w.need && (sv.top || 0) < w.need ? `Reach floor ${w.need} once` : w.s, w.need && (sv.top || 0) < w.need]) }, { id: 'mode', label: 'Building', choices: [['endless', 'New every time'], ['daily', 'Today’s building', 'Same for everyone']] }],
    light: { sky: '#cfe6ff', ground: '#2a4a68', fill: 1.5, sun: '#ffd9a0', power: 2.3, from: [5, 9, 10], range: 13, env: .45 },
    song: { bpm: 132, root: 57, scale: 'dorian', chords: [0, 3, 4, 0], lead: [0, null, 2, null, 4, null, null, 6, null, 4, null, 2, 3, null, 1, null], arp: 2, inst: 'triangle', bass: [0, 3, 6, 10, 12] },
    async build() {
      world = g({}, K.scene); tpl = {}; walls = [0, 1, 2, 0].map(k => { const w = section(k); world.add(w); return w; });
      frost = g({}, world); const f = g({}, frost); m('box', [W * 2 + 1.4, 14, 3, 0], '#cdeeff', { p: [0, -7, 0], o: .82, rough: .15, noshadow: 1 }, f); for (let i = 0; i < 30; i++) m('cone', [rand(.15, .45), rand(.5, 1.7), 6], '#eefaff', { p: [rand(-W, W), rand(.1, .5), rand(-1.2, 1.4)], r: [rand(-.2, .2), 0, rand(-.3, .3)], rough: .1, o: .93, noshadow: 1 }, f); bake(f);
      setHero(K.opts.who in WHO ? K.opts.who : 'nudge'); reset();
      K.view(p => p ? { at: [0, 0, 0], dir: [0, .07, 1], w: 10.2, h: 13.5, fov: 38 } : { at: [0, 0, 0], dir: [0, .07, 1], w: 12, h: 11.4, fov: 38 });
      const act = p => { if (K.opts.ctrl !== 'full') jump(); }; K.on('down', act); K.on('key', c => { if (/Space|ArrowUp|KeyW/.test(c)) jump(); if (/ShiftLeft|KeyE/.test(c)) skill(); });
      K.on('resize', () => cam = null);
    },
    onTitle() { setHero(K.opts.who); reset(); frost.visible = false; }, onOption(id, v) { if (id === 'who') setHero(v); },
    begin(o) { setHero(o.who); reset(o); frost.visible = true; K.stats([['floor', 'Floor'], ['noise', 'Noise'], ['score', 'Score']]); const sk = who.skill ? [{ label: 'Wrong way', key: 'KeyE', touch: true }] : []; if (o.ctrl === 'full') K.pad([{ icon: 'left', key: 'ArrowLeft', aria: 'Left' }, { icon: 'right', key: 'ArrowRight', aria: 'Right' }], [...sk, { icon: 'up', label: 'Jump', key: 'Space', main: 1 }]); else K.pad([], sk); },
    update(dt, t) {
      sim(dt, t); run.ct -= dt; if (run.combo && run.ct <= 0) endCombo(); const sp = run.top < 6 ? 0 : clamp(1.1 + run.top * .012, 0, 4.6) * (run.ct > 0 ? .8 : 1); run.fy = Math.max(run.fy + sp * dt, camY - 13); frost.position.y = run.fy; if (Math.random() < .2) K.burst(V(rand(-W, W), run.fy + .8, 1), { n: 1, color: '#ffffff', speed: .5, up: 1.6, grav: 0, life: 1.4, size: .06 });
      const loud = clamp(run.cf / 6, 0, 5) | 0; K.intensity = lerp(K.intensity, .2 + loud * .16 + (run.combo > 0 ? .1 : 0), .05); K.stat('floor', run.top); K.stat('noise', run.combo > 1 ? run.cf + ' floors' : FEELS[loud], run.combo ? run.ct / (2.7 * who.combo) : 0); K.stat('score', run.score + run.top * 10);
      if (P.y < run.fy - .2) { endCombo(); K.sfx('splash'); K.shake(.3); K.burst(V(P.x, P.y + .6, .5), { n: 34, color: ['#ffffff', '#a9d9f2'], speed: 5 }); hero.visible = false; const s = K.S.get(); K.S.put({ top: Math.max(s.top || 0, run.top) }); const sc = run.score + run.top * 10; K.finish({ win: true, title: 'Frozen on floor ' + run.top, text: run.top < 25 ? 'The Draught caught up. You could still hear dancing.' : run.top < 100 ? 'You were close. The music sounded a lot like your own feet.' : 'The building has no top. The noise was you.', score: sc, rows: [['Points', sc], ['Loudest run', run.best + ' floors'], ['Polite notes', run.notes]], coins: Math.round(run.top / 5) + run.notes }); }
      follow(dt);
    },
    idle(dt, t) { if (K.state === 'title') { if (P.on && (P.pl.i < run.next - 6) && Math.abs(P.vx) > 7) jump(); sim(dt, t, true); if (P.y < camY - 9 || run.top > 60) reset(); } follow(dt); }
  });
  function follow() { const b = K.base, c = K.camera; if (!b) return; const px = K.portrait ? 0 : (K.state === 'title' ? -3.2 : 0); c.position.set(b.at.x + b.dir.x * b.d + P.x * .06 + px, camY + b.at.y + b.dir.y * b.d, b.dir.z * b.d); c.lookAt(P.x * .06 + px, camY + b.at.y, 0); K.sun.position.set(5, camY + 9, 10); K.sun.target.position.set(0, camY, 0); }
})();
