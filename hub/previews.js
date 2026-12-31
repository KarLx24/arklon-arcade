// Card previews: each game's card shows a live gameplay frame, and plays up to
// 5 seconds of gameplay on hover (or when the card is centred on a phone).
// Every scene is drawn in code on a 640x400 canvas: draw(ctx, t) where t runs 0..5 s.
// When a game is built, swap its scene for a recorded clip of the real game:
// set `preview: "hub/previews/<slug>.webm"` in games.js and the card plays the video instead.

(function () {
  const W = 640, H = 400, LEN = 5, STILL = 2.2;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const wave = (t, s = 1) => Math.sin(t * TAU * s);

  // ---------- shared drawing helpers ----------
  function rr(c, x, y, w, h, r, fill, stroke, lw = 3) {
    c.beginPath(); c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }
  function circ(c, x, y, r, fill, stroke, lw = 3) {
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }
  function txt(c, s, x, y, size = 18, fill = "#fff", align = "left", stroke = "#0008") {
    c.font = `800 ${size}px "Exo 2", "Arial Black", sans-serif`;
    c.textAlign = align; c.textBaseline = "middle";
    if (stroke) { c.lineWidth = Math.max(3, size / 5); c.strokeStyle = stroke; c.lineJoin = "round"; c.strokeText(s, x, y); }
    c.fillStyle = fill; c.fillText(s, x, y);
  }
  function grad(c, y0, y1, a, b) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function coin(c, x, y, r = 10) { circ(c, x, y, r, "#ffc93c", "#a8740a", 2.5); circ(c, x - r * .3, y - r * .3, r * .3, "#fff3"); }
  function pill(c, x, y, w, label, color = "#ffc93c", icon = "coin") {
    rr(c, x, y, w, 30, 15, "#0b1a2acc", "#ffffff33", 2);
    if (icon === "coin") coin(c, x + 16, y + 15, 9); else circ(c, x + 16, y + 15, 9, color);
    txt(c, label, x + 32, y + 16, 16, "#fff", "left", null);
  }
  function bar(c, x, y, w, frac, color, label) {
    rr(c, x, y, w, 16, 8, "#0b1a2acc", "#ffffff40", 2);
    rr(c, x + 3, y + 3, Math.max(0, (w - 6) * clamp(frac, 0, 1)), 10, 5, color);
    if (label) txt(c, label, x - 8, y + 8, 13, "#fff", "right");
  }
  function cursor(c, x, y, down) {
    c.save(); c.translate(x, y); if (down) c.scale(.88, .88);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 26); c.lineTo(7, 20); c.lineTo(12, 31); c.lineTo(17, 29); c.lineTo(12, 18); c.lineTo(21, 18); c.closePath();
    c.fillStyle = "#fff"; c.fill(); c.strokeStyle = "#111"; c.lineWidth = 2; c.stroke(); c.restore();
  }
  function floatUp(c, s, x, y, t0, t, color = "#ffe066") {
    const k = t - t0; if (k < 0 || k > 1.2) return;
    c.globalAlpha = 1 - k / 1.2; txt(c, s, x, y - k * 40, 20, color); c.globalAlpha = 1;
  }
  function heart(c, x, y, s, color = "#ff5f95") {
    c.save(); c.translate(x, y); c.scale(s, s); c.beginPath();
    c.moveTo(0, 6); c.bezierCurveTo(-14, -6, -6, -16, 0, -8); c.bezierCurveTo(6, -16, 14, -6, 0, 6);
    c.fillStyle = color; c.fill(); c.restore();
  }

  // ---------- scenes ----------
  const S = {};

  // Pocket Pets: room, pet, care buttons, happiness filling
  S["pocket-pets"] = (c, t) => {
    c.fillStyle = grad(c, 0, 260, "#ffe3ef", "#ffd0e3"); c.fillRect(0, 0, W, 260);
    for (let x = 0; x < W; x += 40) { c.fillStyle = "#ffffff55"; c.fillRect(x, 0, 18, 260); }
    c.fillStyle = "#e7a77a"; c.fillRect(0, 260, W, 140);
    for (let x = 0; x < W; x += 80) { c.fillStyle = "#d9966a"; c.fillRect(x, 260, 2, 140); }
    rr(c, 60, 70, 120, 100, 8, "#bfe8ff", "#fff", 8); c.fillStyle = "#fff"; c.fillRect(117, 70, 6, 100);
    rr(c, 440, 170, 170, 70, 18, "#8f6bd6"); rr(c, 430, 150, 40, 90, 14, "#7c58c4"); rr(c, 580, 150, 40, 90, 14, "#7c58c4");
    rr(c, 200, 60, 60, 80, 6, "#fff8"); circ(c, 230, 95, 18, "#ffb3cf");
    // pet
    const walk = t < 2 ? ease(t / 2) : 1, px = 230 + walk * 90, hop = Math.abs(wave(t, 1.6)) * (t < 2 ? 14 : 4);
    const py = 300 - hop;
    c.fillStyle = "#0002"; c.beginPath(); c.ellipse(px, 345, 60, 12, 0, 0, TAU); c.fill();
    c.fillStyle = "#c9a27a"; c.beginPath(); c.ellipse(px, py + 10, 58, 44, 0, 0, TAU); c.fill();
    circ(c, px, py - 45, 46, "#d8b48c");
    c.save(); c.fillStyle = "#b98d62"; c.translate(px - 34, py - 82); c.rotate(-.35); c.beginPath(); c.ellipse(0, 0, 13, 26, 0, 0, TAU); c.fill(); c.restore();
    c.save(); c.fillStyle = "#b98d62"; c.translate(px + 34, py - 82); c.rotate(.35); c.beginPath(); c.ellipse(0, 0, 13, 26, 0, 0, TAU); c.fill(); c.restore();
    const blink = (t % 2.4) > 2.25;
    if (blink) { c.fillStyle = "#3a2a22"; c.fillRect(px - 24, py - 48, 14, 3); c.fillRect(px + 10, py - 48, 14, 3); }
    else { circ(c, px - 17, py - 48, 8, "#3a2a22"); circ(c, px + 17, py - 48, 8, "#3a2a22"); circ(c, px - 15, py - 51, 2.5, "#fff"); circ(c, px + 19, py - 51, 2.5, "#fff"); }
    c.fillStyle = "#7a4b3a"; c.beginPath(); c.ellipse(px, py - 30, 7, 5, 0, 0, TAU); c.fill();
    circ(c, px - 30, py - 32, 7, "#ff9fc055"); circ(c, px + 30, py - 32, 7, "#ff9fc055");
    // food bowl + feeding
    const feed = t > 2;
    rr(c, 380, 320, 60, 22, 10, "#4cb3ff");
    if (feed) for (let i = 0; i < 5; i++) circ(c, 392 + i * 9, 320 - (i % 2) * 5, 5, "#c0703a");
    for (let i = 0; i < 4; i++) { const k = (t - 2.4 - i * .45); if (k > 0 && k < 1.6) { c.globalAlpha = 1 - k / 1.6; heart(c, px - 30 + i * 22, py - 100 - k * 50, 1.1); c.globalAlpha = 1; } }
    // HUD
    pill(c, 16, 14, 110, String(240 + Math.floor(clamp(t - 2.3, 0, 2) * 10)));
    bar(c, 470, 21, 150, .45 + ease((t - 2.3) / 2) * .45, "#ff5f95", "Happy");
    const btn = (x, label, col, on) => { rr(c, x, 352, 96, 36, 18, on ? col : "#ffffffd9", col, 3); txt(c, label, x + 48, 371, 15, on ? "#fff" : col, "center", null); };
    btn(140, "Feed", "#ff7a59", feed); btn(250, "Bath", "#3db7ff", false); btn(360, "Play", "#8a63ff", false); btn(470, "Brush", "#2fbf71", false);
    const cx = t < 1.8 ? 520 - ease(t / 1.8) * 340 : 180, cy = t < 1.8 ? 230 + ease(t / 1.8) * 140 : 370;
    cursor(c, cx, cy, t > 1.8 && t < 2.1);
    floatUp(c, "+10", 80, 50, 2.4, t);
  };

  // Harvest Hollow: plots growing, click to harvest
  S["harvest-hollow"] = (c, t) => {
    c.fillStyle = "#8cd06a"; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { c.fillStyle = "#7cc25a"; c.fillRect((i * 97) % W, (i * 53) % H, 6, 3); }
    const cols = 5, rows = 3, ox = 70, oy = 90, sw = 92, sh = 70;
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const x = ox + col * (sw + 10), y = oy + r * (sh + 12), idx = r * cols + col;
      rr(c, x, y, sw, sh, 8, "#9a6436"); for (let k = 1; k < 4; k++) { c.fillStyle = "#87552c"; c.fillRect(x + 6, y + k * sh / 4, sw - 12, 3); }
      const harvestAt = 1 + idx * .22, done = t > harvestAt && idx < 12;
      const grow = clamp(.7 + t * .15 - idx * .02, 0, 1);
      if (!done) for (let k = 0; k < 3; k++) {
        const px = x + 18 + k * 28, py = y + sh - 16;
        c.strokeStyle = "#2f8a2f"; c.lineWidth = 4; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 30 * grow); c.stroke();
        circ(c, px, py - 32 * grow, 9 * grow, ["#ff5a4f", "#ffd23f", "#ff9a3c"][r]);
        circ(c, px - 7, py - 18 * grow, 6 * grow, "#45b045"); circ(c, px + 7, py - 22 * grow, 6 * grow, "#45b045");
      } else if (t - harvestAt < .5) {
        c.globalAlpha = 1 - (t - harvestAt) / .5; for (let k = 0; k < 6; k++) circ(c, x + sw / 2 + Math.cos(k) * (t - harvestAt) * 80, y + 20 - (t - harvestAt) * 60, 5, "#ffe066"); c.globalAlpha = 1;
      }
      if (done) floatUp(c, "+15", x + sw / 2, y + 10, harvestAt, t);
    }
    rr(c, 590, 110, 40, 130, 16, "#d6443b"); c.beginPath(); c.moveTo(580, 115); c.lineTo(610, 85); c.lineTo(640, 115); c.fillStyle = "#a8302a"; c.fill();
    // tractor driving along the bottom
    const tx = -80 + ((t / LEN) * 760);
    rr(c, tx, 345, 70, 30, 6, "#3b8fd9"); rr(c, tx + 40, 325, 26, 24, 4, "#2a6fae"); circ(c, tx + 14, 378, 12, "#333"); circ(c, tx + 58, 380, 9, "#333");
    const harvested = Math.max(0, Math.min(12, Math.floor((t - 1) / .22) + 1));
    pill(c, 16, 14, 120, String(1260 + harvested * 15)); bar(c, 470, 21, 150, .3 + harvested * .04, "#7bd34b", "XP");
    const cur = Math.min(11, Math.max(0, Math.floor((t - 1) / .22)));
    const r = Math.floor(cur / cols), col = cur % cols;
    cursor(c, ox + col * (sw + 10) + sw / 2, oy + r * (sh + 12) + sh / 2, (t - 1) % .22 < .08 && t > 1);
    txt(c, "Lv 12", 150, 30, 18);
  };

  // Bistro Block: dining room, waiter serving, coins
  S["bistro-block"] = (c, t) => {
    c.fillStyle = "#f6e3c7"; c.fillRect(0, 0, W, H);
    for (let y = 60; y < H; y += 40) for (let x = 0; x < W; x += 40) if (((x + y) / 40) % 2) { c.fillStyle = "#ecd2ad"; c.fillRect(x, y, 40, 40); }
    c.fillStyle = "#c7553d"; c.fillRect(0, 0, W, 60); for (let x = 0; x < W; x += 60) { c.fillStyle = "#fff"; c.beginPath(); c.arc(x + 30, 60, 30, 0, Math.PI); c.fill(); }
    rr(c, 20, 80, 150, 50, 8, "#9aa3ad"); rr(c, 30, 90, 40, 30, 6, "#333"); circ(c, 50, 105, 9, "#ff6b3d");
    circ(c, 110, 72, 18, "#ffd8b5"); rr(c, 92, 40, 36, 26, 10, "#fff"); txt(c, "Chef", 110, 140, 12, "#fff");
    const tables = [[260, 170], [440, 170], [260, 300], [440, 300]];
    tables.forEach(([x, y], i) => {
      circ(c, x, y, 38, "#fff", "#d9b98d", 4); circ(c, x - 55, y, 16, "#9b6b43"); circ(c, x + 55, y, 16, "#9b6b43");
      circ(c, x - 55, y - 4, 14, ["#ffd8b5", "#c98b5e", "#f2c9a0", "#8d5a3c"][i]); circ(c, x + 55, y - 4, 14, ["#c98b5e", "#ffd8b5", "#8d5a3c", "#f2c9a0"][i]);
      const served = t > 1.6 + i * .8;
      if (served) { circ(c, x, y, 18, "#fff", "#ddd", 2); circ(c, x, y, 11, "#ffcf5a"); circ(c, x - 4, y - 3, 4, "#e94f37"); floatUp(c, "+$12", x, y - 40, 1.6 + i * .8 + .1, t); }
      else { rr(c, x + 30, y - 58, 34, 24, 8, "#fff", "#ccc", 2); circ(c, x + 47, y - 46, 6, "#ffcf5a"); }
    });
    // waiter path
    const seg = Math.min(3, Math.floor(clamp(t - .2, 0, 3.4) / .8)), k = ease(((clamp(t - .2, 0, 3.4)) % .8) / .8);
    const from = seg === 0 ? [140, 150] : tables[seg - 1], to = tables[seg];
    const wx = from[0] + (to[0] - from[0]) * k, wy = from[1] + (to[1] - from[1]) * k - 46;
    circ(c, wx, wy, 16, "#ffd8b5"); rr(c, wx - 14, wy + 14, 28, 30, 8, "#2c3e50"); rr(c, wx + 12, wy + 8, 24, 6, 3, "#ccc");
    pill(c, 470, 14, 150, "$" + (880 + Math.floor(clamp(t - 1.6, 0, 3) / .8 + (t > 1.6 ? 1 : 0)) * 12));
    for (let i = 0; i < 5; i++) txt(c, "★", 210 + i * 24, 30, 22, i < 4 ? "#ffd23f" : "#ffffff88");
  };

  // Turbo Karts: pseudo-3D road with rival kart
  S["turbo-karts"] = (c, t) => {
    c.fillStyle = grad(c, 0, 170, "#5cc0ff", "#bfe9ff"); c.fillRect(0, 0, W, 170);
    c.fillStyle = "#6bbf4e"; c.beginPath(); c.moveTo(0, 170); for (let x = 0; x <= W; x += 40) c.lineTo(x, 150 - Math.abs(Math.sin(x * .02)) * 30); c.lineTo(W, 170); c.fill();
    const curve = Math.sin(t * .9) * 60, horizon = 170;
    for (let y = horizon; y < H; y += 4) {
      const p = (y - horizon) / (H - horizon), half = 30 + p * 330, cx = W / 2 + curve * (1 - p) * (1 - p);
      const stripe = Math.floor((1 / (p + .05)) * 3 + t * 22) % 2;
      c.fillStyle = stripe ? "#5fb84a" : "#53a83f"; c.fillRect(0, y, W, 4);
      c.fillStyle = stripe ? "#e33" : "#fff"; c.fillRect(cx - half - 16 * p - 2, y, 18 * p + 4, 4); c.fillRect(cx + half - 2, y, 18 * p + 4, 4);
      c.fillStyle = "#5a616b"; c.fillRect(cx - half, y, half * 2, 4);
      if (stripe) { c.fillStyle = "#fff"; c.fillRect(cx - 3 * p - 1, y, 6 * p + 2, 4); }
    }
    // item box
    const ib = ((t * .7) % 1), ibp = ib, iby = horizon + ibp * ibp * 230, ibs = 8 + ibp * 40;
    rr(c, W / 2 + 90 * ibp - ibs / 2 + curve * (1 - ibp) * .6, iby - ibs, ibs, ibs, 6, "#ffd23fdd", "#fff", 2); txt(c, "?", W / 2 + 90 * ibp + curve * (1 - ibp) * .6, iby - ibs / 2, ibs * .6, "#a26b00", "center", null);
    // rival
    const rp = .25 + wave(t, .3) * .05, ry = horizon + rp * rp * 230 + 20, rs = .35 + rp;
    c.save(); c.translate(W / 2 - 60 * rp + curve * .5, ry); c.scale(rs, rs); kart(c, "#3d8bff", "#7ee081", 0); c.restore();
    // player kart
    const steer = Math.sin(t * .9) * .15;
    c.save(); c.translate(W / 2 - curve * .2, 345); c.rotate(-steer * .3); kart(c, "#ff3d57", "#ffd23f", steer); c.restore();
    for (let i = 0; i < 3; i++) { c.globalAlpha = .5; circ(c, W / 2 - 40 + i * 40 - curve * .2, 392 + Math.sin(t * 30 + i) * 3, 8 + ((t * 8 + i) % 1) * 8, "#dddddd"); c.globalAlpha = 1; }
    rr(c, 14, 14, 100, 34, 10, "#0b1a2acc"); txt(c, "LAP 2/3", 64, 32, 16, "#fff", "center", null);
    rr(c, 526, 14, 100, 34, 10, "#0b1a2acc"); txt(c, "2nd", 576, 32, 20, "#ffd23f", "center", null);
    txt(c, Math.floor(118 + wave(t, .5) * 6) + " km/h", 620, 380, 18, "#fff", "right");
    rr(c, 14, 340, 48, 48, 10, "#0b1a2acc", "#ffd23f", 3); txt(c, "⚡", 38, 365, 22, "#ffd23f", "center", null);
  };
  function kart(c, body, seat, steer) {
    c.fillStyle = "#0004"; c.beginPath(); c.ellipse(0, 40, 80, 12, 0, 0, TAU); c.fill();
    rr(c, -70, 0, 140, 40, 16, body); rr(c, -30, -34, 60, 40, 14, seat); circ(c, 0, -46, 22, "#fff"); rr(c, -16, -54, 32, 12, 6, "#2c3e50");
    rr(c, -82, 12, 26, 34, 8, "#222"); rr(c, 56, 12, 26, 34, 8, "#222"); rr(c, -60, -10 + steer * 10, 120, 8, 4, "#333");
  }

  // Critter Clash: aiming with wind, projectile, explosion
  S["critter-clash"] = (c, t) => {
    c.fillStyle = grad(c, 0, H, "#ffcf8a", "#fff0d9"); c.fillRect(0, 0, W, H);
    circ(c, 540, 70, 34, "#fff2b3");
    const ground = x => 300 - Math.sin(x * .012) * 40 - Math.sin(x * .031) * 14;
    const hit = t > 3.1, crater = hit ? clamp((t - 3.1) * 4, 0, 1) * 30 : 0;
    c.fillStyle = "#7fbf4d"; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) { let y = ground(x); const d = Math.abs(x - 500); if (d < 34) y += Math.sqrt(34 * 34 - d * d) * crater / 30; c.lineTo(x, y); }
    c.lineTo(W, H); c.fill(); c.fillStyle = "#5d9a35"; c.fillRect(0, 360, W, 40);
    // shooter (fox)
    const sx = 110, sy = ground(110) - 30;
    circ(c, sx, sy, 24, "#ff9d3c"); circ(c, sx, sy - 28, 18, "#ffb15c"); circ(c, sx - 6, sy - 30, 3.5, "#222"); circ(c, sx + 7, sy - 30, 3.5, "#222");
    const ang = -0.75 - (t < 1.4 ? ease(t / 1.4) * .15 : .15);
    c.save(); c.translate(sx + 8, sy - 6); c.rotate(ang); rr(c, 0, -6, 46, 12, 6, "#555c66"); c.restore();
    // target (bunny)
    const tx = 500, ty = ground(500) - 28 + (hit ? -Math.max(0, 40 - (t - 3.1) * 90) * (t < 3.6 ? 1 : 0) : 0);
    circ(c, tx, ty, 22, "#a9c8ff"); circ(c, tx, ty - 26, 18, "#bcd5ff"); c.fillStyle = "#a9c8ff"; c.beginPath(); c.ellipse(tx - 9, ty - 50, 6, 14, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(tx + 9, ty - 50, 6, 14, 0, 0, TAU); c.fill();
    if (hit) { txt(c, "x", tx - 7, ty - 28, 12, "#222", "center", null); txt(c, "x", tx + 7, ty - 28, 12, "#222", "center", null); } else { circ(c, tx - 7, ty - 28, 3.5, "#222"); circ(c, tx + 7, ty - 28, 3.5, "#222"); }
    // power + projectile
    const power = t < 1.4 ? ease(t / 1.4) : 1;
    bar(c, 70, 370, 200, power * .82, "#ff6a00", "Power");
    if (t > 1.5 && t < 3.15) {
      const k = (t - 1.5) / 1.65, x0 = sx + 40, y0 = sy - 40;
      const x = x0 + (tx - x0) * k, y = y0 + (k * k - k) * 380 + (ty - y0) * k;
      for (let j = 1; j < 6; j++) { const kk = Math.max(0, k - j * .04); c.globalAlpha = .4 - j * .06; circ(c, x0 + (tx - x0) * kk, y0 + (kk * kk - kk) * 380 + (ty - y0) * kk, 7, "#fff"); }
      c.globalAlpha = 1; circ(c, x, y, 10, "#333"); circ(c, x - 3, y - 3, 3, "#fff6");
    } else if (t <= 1.5) {
      c.setLineDash([8, 10]); c.strokeStyle = "#ffffffbb"; c.lineWidth = 3; c.beginPath();
      for (let k = 0; k < .45; k += .03) { const x = sx + 40 + (tx - sx - 40) * k, y = sy - 40 + (k * k - k) * 380 + (ty - sy + 40) * k; k === 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke(); c.setLineDash([]);
    }
    if (hit && t < 3.9) { const k = (t - 3.1) / .8; c.globalAlpha = 1 - k; circ(c, tx, ground(tx) - 10, 20 + k * 60, "#ffd23f"); circ(c, tx, ground(tx) - 10, 10 + k * 40, "#ff6a00"); c.globalAlpha = 1; }
    if (hit) floatUp(c, "-45", tx, ty - 80, 3.15, t, "#ff3d3d");
    // HP + wind
    bar(c, 70, 20, 120, .8, "#7ee081"); bar(c, 450, 20, 120, hit ? .8 - clamp((t - 3.1) * 2, 0, 1) * .45 : .8, "#7ee081");
    rr(c, 250, 12, 140, 36, 18, "#0b1a2acc"); txt(c, "WIND", 285, 30, 13, "#fff", "center", null);
    const wa = 340 + wave(t, .4) * 4; c.strokeStyle = "#7fd0ff"; c.lineWidth = 4; c.beginPath(); c.moveTo(wa - 22, 30); c.lineTo(wa + 18, 30); c.moveTo(wa + 8, 22); c.lineTo(wa + 18, 30); c.lineTo(wa + 8, 38); c.stroke();
    txt(c, "3", 380, 30, 16, "#7fd0ff", "center", null);
    for (let i = 0; i < 5; i++) { const lx = ((t * 120 + i * 140) % (W + 60)) - 30; c.strokeStyle = "#ffffff88"; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, 90 + i * 30); c.lineTo(lx + 30, 90 + i * 30); c.stroke(); }
    txt(c, "Your turn  0:" + String(Math.max(0, 20 - Math.floor(t * 2))).padStart(2, "0"), 470, 378, 16, "#fff", "center");
  };

  // Frost Climb: endless tower, jumping, combo
  S["frost-climb"] = (c, t) => {
    const scroll = t * 70;
    c.fillStyle = "#3a68c2"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#dcecff"; c.fillRect(140, 0, 360, H);
    for (let y = -40; y < H + 40; y += 40) { const yy = (y + scroll) % 40 + y - (y % 40); c.fillStyle = "#c4dbf6"; c.fillRect(140, ((y + scroll) % (H + 40)) - 20, 360, 2); }
    for (let i = 0; i < 12; i++) { const sx = (i * 53) % 140, sy = ((i * 77 + t * 40) % H); circ(c, sx, sy, 2, "#fff"); circ(c, 500 + (i * 41) % 140, (i * 91 + t * 60) % H, 2, "#fff"); }
    // platforms
    const plats = [];
    for (let i = 0; i < 9; i++) { const y = 360 - i * 70 + scroll, x = 160 + ((i * 137) % 220), w = 120 + ((i * 53) % 60); plats.push([x, y, w]); if (y > -20 && y < H + 20) { rr(c, x, y, w, 16, 8, "#9fd3ff", "#fff", 3); txt(c, String((i + 1) * 5 + 40), x + w / 2, y + 8, 10, "#3a68c2", "center", null); } }
    // player bouncing platform to platform
    const hopT = 0.55, n = Math.floor(t / hopT), k = (t % hopT) / hopT;
    const a = plats[Math.min(8, n)], b = plats[Math.min(8, n + 1)];
    const px = a[0] + a[2] / 2 + ((b[0] + b[2] / 2) - (a[0] + a[2] / 2)) * k, py = a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 70 - 22;
    c.save(); c.translate(px, py); c.rotate(n % 2 ? k * TAU : 0);
    circ(c, 0, -14, 14, "#ffd8b5"); c.fillStyle = "#3462c4"; c.beginPath(); c.arc(0, -18, 15, Math.PI, 0); c.fill(); circ(c, 0, -34, 5, "#fff");
    rr(c, -11, 0, 22, 24, 7, "#e64545"); circ(c, -5, -14, 2.5, "#222"); circ(c, 5, -14, 2.5, "#222"); c.restore();
    c.fillStyle = "#7fa9e0"; c.fillRect(0, 0, 140, H); c.fillRect(500, 0, 140, H);
    for (let y = 0; y < H; y += 30) for (let x = 0; x < 140; x += 46) { c.strokeStyle = "#6f97cf"; c.lineWidth = 2; c.strokeRect(x + ((y / 30) % 2) * 23, y, 46, 30); c.strokeRect(500 + x + ((y / 30) % 2) * 23, y, 46, 30); }
    const combo = Math.min(9, n + 1);
    txt(c, "COMBO", 70, 120, 18, "#ffe066", "center"); txt(c, "x" + combo, 70, 160, 40 + (k < .2 ? (1 - k / .2) * 10 : 0), "#ffe066", "center");
    txt(c, "FLOOR", 570, 120, 16, "#fff", "center"); txt(c, String(45 + n * 5), 570, 155, 32, "#fff", "center");
    bar(c, 520, 360, 100, .3 + k * .1 + combo * .07, "#ffe066");
    txt(c, "SCORE " + (3200 + n * 410), 320, 24, 18, "#fff", "center");
  };

  // Bubble Bay: bubble grid, aiming, pop
  S["bubble-bay"] = (c, t) => {
    c.fillStyle = grad(c, 0, H, "#5b3fe0", "#a996ff"); c.fillRect(0, 0, W, H);
    rr(c, 150, 0, 340, H, 0, "#ffffff14");
    const COL = ["#ff5a7a", "#ffd23f", "#3ecbff", "#7ee081", "#c77dff"], R = 17;
    const popT = 1.6, popped = t > popT;
    const grid = [[0, 1, 2, 2, 3, 0, 1, 1, 4], [3, 0, 2, 2, 0, 3, 4, 1], [1, 2, 2, 3, 1, 1, 0, 4, 3], [4, 3, 1, 0, 2, 4, 3, 0]];
    const popSet = new Set(["0,2", "0,3", "1,2", "1,3", "2,1", "2,2"]);
    grid.forEach((row, r) => row.forEach((ci, i) => {
      const x = 170 + i * 2 * R + (r % 2) * R + R, y = 22 + r * 30 + R;
      const key = r + "," + i;
      if (popSet.has(key) && popped) {
        const k = (t - popT) / .5; if (k < 1) { c.globalAlpha = 1 - k; circ(c, x, y, R * (1 + k), null, COL[ci], 4); c.globalAlpha = 1; }
        return;
      }
      circ(c, x, y, R - 1, COL[ci]); circ(c, x - 5, y - 6, 5, "#fff8");
    }));
    // falling cluster
    if (popped) { const k = t - popT; [[4, 2, 3], [5, 3, 1]].forEach(([i, r, ci]) => { const x = 170 + i * 2 * R + (r % 2) * R + R, y = 22 + r * 30 + R + k * k * 260; if (y < H + 20) { circ(c, x, y, R - 1, COL[ci]); } }); }
    // shot
    const sx = 320, sy = 360, tx = 170 + 2 * 2 * R + R + 10, ty = 22 + 2 * 30 + R + 40;
    if (t < popT) {
      if (t > .7) { const k = (t - .7) / (popT - .7), bx = 160 + 22; const mx = bx, my = 220;
        const x = k < .5 ? sx + (mx - sx) * k * 2 : mx + (tx - mx) * (k - .5) * 2, y = k < .5 ? sy + (my - sy) * k * 2 : my + (ty - my) * (k - .5) * 2;
        circ(c, x, y, R - 1, COL[2]); circ(c, x - 5, y - 6, 5, "#fff8"); }
      else { c.setLineDash([6, 8]); c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.moveTo(sx, sy); c.lineTo(182, 220); c.lineTo(tx, ty); c.stroke(); c.setLineDash([]); }
    }
    c.fillStyle = "#3d2aa8"; c.beginPath(); c.ellipse(sx, 400, 90, 40, 0, 0, TAU); c.fill();
    const aim = t < .7 ? -0.9 + t * .3 : -0.69;
    c.save(); c.translate(sx, sy + 10); c.rotate(aim - Math.PI / 2 + Math.PI); rr(c, -10, -50, 20, 50, 8, "#ffd23f"); c.restore();
    circ(c, sx, sy + 12, 26, "#6a4fe0"); if (t > .7) { circ(c, sx, sy, R - 1, COL[0]); } else { circ(c, sx, sy, R - 1, COL[2]); }
    circ(c, 420, 375, 14, COL[popped ? 3 : 0]); txt(c, "next", 420, 352, 11, "#fff", "center", null);
    txt(c, String(18450 + (popped ? Math.floor(clamp((t - popT) * 4, 0, 1) * 1200) : 0)), 70, 40, 22, "#fff", "center");
    for (let i = 0; i < 3; i++) txt(c, "★", 40 + i * 30, 75, 24, i < (popped ? 3 : 2) ? "#ffd23f" : "#ffffff66", "center");
    rr(c, 520, 20, 100, 34, 17, "#0b1a2acc"); txt(c, "Lvl 37", 570, 38, 16, "#fff", "center", null);
    if (popped) floatUp(c, "+1,200", 260, 90, popT + .1, t);
    txt(c, "Moves 14", 570, 380, 16, "#fff", "center");
  };

  // Club Neon: dance floor pulsing to the beat, DJ, hype
  S["club-neon"] = (c, t) => {
    c.fillStyle = "#120826"; c.fillRect(0, 0, W, H);
    const beat = Math.floor(t * 2.1), pulse = 1 - (t * 2.1 % 1);
    const C = ["#ff3df2", "#3df2ff", "#ffe03d", "#7d3dff"];
    for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) {
      const x = 80 + i * 54, y = 160 + r * 44;
      c.fillStyle = C[(r + i + beat) % 4]; c.globalAlpha = .25 + .55 * ((r * 9 + i + beat) % 3 === 0 ? pulse : .3); c.fillRect(x, y, 52, 42); c.globalAlpha = 1;
    }
    for (let k = 0; k < 3; k++) { c.globalAlpha = .14 + .1 * pulse; c.fillStyle = C[(k + beat) % 4]; c.beginPath(); const bx = 120 + k * 200 + Math.sin(t * 1.3 + k) * 60; c.moveTo(bx, 0); c.lineTo(bx - 70, 380); c.lineTo(bx + 70, 380); c.fill(); }
    c.globalAlpha = 1;
    // dancers
    for (let d = 0; d < 9; d++) {
      const x = 110 + (d * 61) % 420, y = 200 + ((d * 37) % 150), bob = Math.abs(Math.sin((t * 2.1 + d * .3) * Math.PI)) * 10;
      const skin = ["#f2c9a0", "#8d5a3c", "#c98b5e", "#ffd8b5"][d % 4];
      rr(c, x - 12, y - 30 - bob, 24, 32, 10, C[(d + 1) % 4]); circ(c, x, y - 42 - bob, 11, skin);
      c.strokeStyle = skin; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 10, y - 22 - bob); c.lineTo(x - 22, y - 44 - bob * 1.4); c.moveTo(x + 10, y - 22 - bob); c.lineTo(x + 22, y - 40 + (d % 2 ? -bob : bob)); c.stroke();
    }
    // DJ booth
    rr(c, 210, 70, 220, 70, 12, "#2a1650", "#3df2ff", 3);
    [270, 370].forEach(x => { circ(c, x, 105, 24, "#111"); c.save(); c.translate(x, 105); c.rotate(t * 6); c.fillStyle = "#ff3df2"; c.fillRect(-2, -20, 4, 14); c.restore(); });
    circ(c, 320, 52, 18, "#c98b5e"); c.strokeStyle = "#ff3df2"; c.lineWidth = 5; c.beginPath(); c.arc(320, 50, 21, Math.PI, 0); c.stroke();
    // notes
    for (let i = 0; i < 4; i++) { const k = (t * .8 + i * .25) % 1; c.globalAlpha = 1 - k; txt(c, i % 2 ? "♪" : "♫", 440 + i * 30, 120 - k * 80, 22, C[i], "center", null); c.globalAlpha = 1; }
    bar(c, 470, 20, 150, .55 + Math.min(.4, t * .08) + pulse * .03, "#ff3df2", "Hype");
    pill(c, 16, 14, 110, String(5020 + Math.floor(t * 37)));
    rr(c, 16, 54, 140, 30, 15, "#0b1a2acc"); txt(c, "Guests 48/60", 86, 70, 13, "#fff", "center", null);
    txt(c, "Now playing: Neon Nights", 320, 384, 14, "#ffffffcc", "center");
  };

  // Street Syndicate: job board, energy, cash ticking
  S["street-syndicate"] = (c, t) => {
    c.fillStyle = "#151925"; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { const x = i * 48, h = 60 + ((i * 37) % 90); c.fillStyle = "#0e1119"; c.fillRect(x, 150 - h, 46, h); for (let k = 0; k < 5; k++) if ((i + k) % 3) { c.fillStyle = "#ffd56b55"; c.fillRect(x + 8 + (k % 2) * 18, 160 - h + k * 14, 8, 8); } }
    c.fillStyle = "#1e2433"; c.fillRect(0, 150, W, 250);
    const jobs = [["Collect a debt", 5, 120], ["Rob a warehouse", 10, 340], ["Run the docks", 15, 620]];
    const doing = 1, prog = clamp((t - .9) / 1.6, 0, 1), done = t > 2.5;
    jobs.forEach(([name, en, cash], i) => {
      const y = 170 + i * 72;
      rr(c, 20, y, 400, 62, 10, i === doing ? "#2a3247" : "#232a3b", i === doing ? "#c0392b" : "#ffffff18", 2);
      txt(c, name, 36, y + 20, 18, "#fff", "left", null);
      c.font = "600 13px Figtree, Arial"; c.fillStyle = "#9ba8ab"; c.textAlign = "left"; c.fillText(`⚡ ${en} energy    $${cash}    +${en * 2} XP`, 36, y + 44);
      rr(c, 320, y + 14, 86, 34, 8, i === doing && t > .8 && t < 1 ? "#a52a1e" : "#c0392b"); txt(c, "Do job", 363, y + 31, 15, "#fff", "center", null);
      if (i === doing && t > .9) { rr(c, 36, y + 54, 270 * prog, 4, 2, "#7ee081"); }
    });
    if (t < .9) cursor(c, 340 + (1 - ease(t / .9)) * 150, 270 + (1 - ease(t / .9)) * 80, false); else cursor(c, 360, 268, t < 1.05);
    // side panel: boss
    rr(c, 440, 170, 180, 206, 12, "#232a3b", "#ffffff18", 2);
    circ(c, 530, 240, 34, "#e0b48c"); rr(c, 490, 196, 80, 12, 4, "#1d1d24"); rr(c, 506, 168, 48, 32, 6, "#1d1d24"); rr(c, 506, 194, 48, 6, 2, "#c0392b");
    rr(c, 494, 274, 72, 60, 10, "#2b2b35"); rr(c, 525, 276, 10, 40, 2, "#fff");
    txt(c, "Lvl 27 Boss", 530, 354, 15, "#fff", "center", null);
    const cash = 48210 + (done ? Math.floor(clamp((t - 2.5) * 3, 0, 1) * 340) : 0);
    pill(c, 16, 14, 150, "$" + cash.toLocaleString("en-US"), "#7ee081", "dot");
    bar(c, 270, 21, 140, .8 - (t > .9 ? .1 : 0), "#ffd23f", "Energy");
    bar(c, 490, 21, 130, .4 + (done ? .1 : 0), "#3df2ff", "XP");
    if (done) { floatUp(c, "+$340", 200, 230, 2.55, t, "#7ee081"); floatUp(c, "+20 XP", 290, 250, 2.7, t, "#3df2ff"); }
    if (t > 3.3) { const k = clamp((t - 3.3) / .3, 0, 1); c.globalAlpha = k; rr(c, 140, 70, 360, 50, 12, "#c0392b"); txt(c, "Job complete!  Crew +1", 320, 96, 18, "#fff", "center", null); c.globalAlpha = 1; }
  };

  // Yard Beasts: base under attack, tower shooting
  S["yard-beasts"] = (c, t) => {
    c.fillStyle = "#79b84a"; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { c.fillStyle = "#6aa83f"; c.fillRect((i * 83) % W, (i * 47) % H, 5, 3); }
    c.strokeStyle = "#a8743f"; c.lineWidth = 10; c.strokeRect(330, 60, 290, 300);
    for (let x = 330; x <= 620; x += 22) { c.fillStyle = "#c8915a"; c.fillRect(x - 4, 54, 8, 14); c.fillRect(x - 4, 352, 8, 14); }
    for (let y = 60; y <= 360; y += 22) { c.fillStyle = "#c8915a"; c.fillRect(324, y - 4, 14, 8); }
    // buildings
    const bld = (x, y, col, roof) => { rr(c, x, y, 70, 56, 6, col); c.fillStyle = roof; c.beginPath(); c.moveTo(x - 6, y + 4); c.lineTo(x + 35, y - 24); c.lineTo(x + 76, y + 4); c.fill(); };
    bld(420, 100, "#c9d2da", "#7a7f87"); bld(520, 210, "#e8c06a", "#b07a2a"); bld(430, 270, "#8fd3ff", "#3a7bd5");
    txt(c, "Gold", 455, 175, 12, "#fff", "center"); txt(c, "Lab", 555, 285, 12, "#fff", "center");
    // tower
    rr(c, 350, 170, 46, 80, 6, "#7a7f87"); rr(c, 344, 160, 58, 18, 4, "#5a5f66");
    // monsters marching in
    const mons = [[0, "#8a4fff", 26], [0.8, "#ff7a3d", 20], [1.6, "#3db7ff", 22], [2.4, "#8a4fff", 18]];
    mons.forEach(([d, col, r], i) => {
      const k = clamp((t - d) / 3, 0, 1), x = -30 + k * 300, y = 120 + i * 60 + Math.sin(t * 8 + i) * 3;
      const dead = t > d + 2.6;
      if (dead) { if (t - d - 2.6 < .5) { c.globalAlpha = 1 - (t - d - 2.6) / .5; circ(c, x, y, r * 1.6, "#ffd23f"); c.globalAlpha = 1; floatUp(c, "+8", x, y - 30, d + 2.6, t); } return; }
      c.fillStyle = "#0003"; c.beginPath(); c.ellipse(x, y + r, r, 6, 0, 0, TAU); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(x - r, y + r * .8); c.quadraticCurveTo(x - r * 1.1, y - r * 1.2, x, y - r * 1.2); c.quadraticCurveTo(x + r * 1.1, y - r * 1.2, x + r, y + r * .8); c.fill();
      circ(c, x - r * .35, y - r * .4, r * .3, "#fff"); circ(c, x + r * .35, y - r * .4, r * .3, "#fff"); circ(c, x - r * .3, y - r * .35, r * .14, "#222"); circ(c, x + r * .4, y - r * .35, r * .14, "#222");
      if (t > d + 1.2) { const s = ((t - d - 1.2) * 3) % 1; const bx = 372 + (x - 372) * s, by = 165 + (y - 165) * s; circ(c, bx, by, 6, "#ffe066"); }
    });
    pill(c, 16, 14, 120, String(8420 + Math.floor(t * 30)));
    pill(c, 146, 14, 110, "3,190", "#3db7ff", "dot");
    rr(c, 470, 14, 150, 30, 15, "#0b1a2acc"); txt(c, "Defending!", 545, 30, 15, "#ff7a3d", "center", null);
  };

  // Skyline Town: buildings rising, cars, coins
  S["skyline-town"] = (c, t) => {
    c.fillStyle = grad(c, 0, H, "#86d5ff", "#dff5ff"); c.fillRect(0, 0, W, H);
    [[120, 60, 60], [470, 40, 70]].forEach(([x, y, w], i) => { const xx = x + t * (8 + i * 4); c.fillStyle = "#fff"; c.beginPath(); c.ellipse(xx, y, w, 20, 0, 0, TAU); c.fill(); });
    c.fillStyle = "#7cc66a"; c.fillRect(0, 300, W, 100);
    c.fillStyle = "#5c6670"; c.fillRect(0, 318, W, 34); for (let x = 0; x < W; x += 40) { c.fillStyle = "#fff9"; c.fillRect(x, 333, 20, 3); }
    const blds = [[30, 140, 80, "#ff8a65"], [120, 200, 70, "#5c9ded"], [200, 120, 90, "#ffd166"], [300, 230, 80, "#9b7bff"], [390, 160, 70, "#4cc38a"], [470, 190, 90, "#ef6f8f"], [570, 140, 60, "#5c9ded"]];
    blds.forEach(([x, top, w, col], i) => {
      let h = 318 - top;
      if (i === 3) { const k = ease(clamp((t - .5) / 2.5, 0, 1)); h = 30 + k * (h - 30); c.strokeStyle = "#e0a030"; c.lineWidth = 3; for (let s = 318 - h - 20; s < 318; s += 20) c.strokeRect(x - 4, s, w + 8, 20); if (k > .99) floatUp(c, "Built!", x + w / 2, 318 - h - 20, 3.05, t, "#fff"); }
      rr(c, x, 318 - h, w, h, 4, col);
      for (let yy = 318 - h + 12; yy < 306; yy += 22) for (let xx = x + 8; xx < x + w - 10; xx += 16) { c.fillStyle = (Math.floor(xx + yy + t * 2) % 7) ? "#bfe9ff" : "#fff6c4"; c.fillRect(xx, yy, 9, 12); }
    });
    // crane
    c.strokeStyle = "#e0a030"; c.lineWidth = 5; c.beginPath(); c.moveTo(380, 318); c.lineTo(380, 70); c.lineTo(260, 70); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(300, 70); c.lineTo(300, 110 + wave(t, .5) * 10); c.stroke(); rr(c, 290, 110 + wave(t, .5) * 10, 20, 14, 2, "#9b7bff");
    // cars
    for (let i = 0; i < 3; i++) { const x = ((t * (140 + i * 30) + i * 230) % (W + 80)) - 40, y = 322 + (i % 2) * 14; rr(c, x, y, 38, 14, 5, ["#ffd23f", "#ff5a4f", "#fff"][i]); circ(c, x + 9, y + 15, 4, "#222"); circ(c, x + 29, y + 15, 4, "#222"); }
    // coins popping over shops
    [[75, .6], [235, 1.6], [505, 2.6], [600, 3.6]].forEach(([x, d]) => { const k = t - d; if (k > 0 && k < 1) { coin(c, x, 110 - k * 40, 14); } });
    pill(c, 16, 14, 130, String(15200 + Math.floor(t * 25) * 10));
    pill(c, 156, 14, 110, "Pop 2,340", "#ef6f8f", "dot");
    rr(c, 500, 14, 120, 30, 15, "#0b1a2acc"); txt(c, "Lvl 18", 560, 30, 15, "#fff", "center", null);
  };

  // Reef Tank: fish swimming, feeding
  S["reef-tank"] = (c, t) => {
    c.fillStyle = grad(c, 0, H, "#1aa3d9", "#0b6fa3"); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { c.globalAlpha = .08; c.fillStyle = "#fff"; c.beginPath(); const x = 60 + i * 110 + Math.sin(t + i) * 20; c.moveTo(x, 0); c.lineTo(x + 40, 0); c.lineTo(x - 30, H); c.lineTo(x - 60, H); c.fill(); }
    c.globalAlpha = 1;
    c.fillStyle = "#f3d9a0"; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 20) c.lineTo(x, 340 + Math.sin(x * .03) * 10); c.lineTo(W, H); c.fill();
    const weed = (x, h, col) => { c.strokeStyle = col; c.lineWidth = 10; c.lineCap = "round"; c.beginPath(); c.moveTo(x, 350); for (let y = 0; y < h; y += 10) c.lineTo(x + Math.sin(t * 2 + y * .05) * 10 * (y / h), 350 - y); c.stroke(); };
    weed(70, 140, "#2fbf71"); weed(95, 100, "#27a862"); weed(560, 160, "#2fbf71"); weed(585, 110, "#27a862");
    c.fillStyle = "#ff6f91"; c.beginPath(); c.moveTo(430, 350); c.lineTo(410, 300); c.lineTo(430, 320); c.lineTo(440, 280); c.lineTo(450, 320); c.lineTo(470, 300); c.lineTo(450, 350); c.fill();
    rr(c, 230, 300, 90, 50, 10, "#8a6a4a"); circ(c, 300, 300, 20, "#a7875f"); // chest-ish rock
    // food flakes
    const fT = 1.2;
    for (let i = 0; i < 8; i++) { const k = t - fT - i * .08; if (k > 0) { const y = 30 + k * 70; if (y < 220) { c.fillStyle = "#ffb347"; c.fillRect(300 + (i - 4) * 14 + Math.sin(k * 4 + i) * 6, y, 6, 4); } } }
    // fish
    const fish = (x, y, dir, body, fin, s) => {
      c.save(); c.translate(x, y); c.scale(dir * s, s);
      c.fillStyle = fin; c.beginPath(); c.moveTo(-40, 0); c.lineTo(-62, -20 + wave(t, 2) * 4); c.lineTo(-62, 20 - wave(t, 2) * 4); c.fill();
      c.fillStyle = body; c.beginPath(); c.ellipse(0, 0, 44, 26, 0, 0, TAU); c.fill();
      c.fillStyle = "#fff"; c.fillRect(-12, -24, 9, 48); c.fillRect(10, -25, 8, 50);
      circ(c, 26, -6, 7, "#fff"); circ(c, 28, -6, 4, "#222"); c.restore();
    };
    const hungry = t > fT;
    fish(120 + ((t * 60) % 500), 150 + Math.sin(t * 1.5) * 20, 1, "#ff9a3c", "#ff7a1a", .9);
    const gx = hungry ? 520 - ease(clamp((t - fT) / 2, 0, 1)) * 210 : 520 - t * 10, gy = hungry ? 230 - ease(clamp((t - fT) / 2, 0, 1)) * 90 : 230;
    fish(gx, gy, -1, "#4d7cff", "#ffd23f", .8);
    fish(200 + Math.sin(t * .8) * 60, 270, Math.cos(t * .8) > 0 ? 1 : -1, "#c77dff", "#ff6f91", .6);
    for (let i = 0; i < 6; i++) { const k = (t * .5 + i / 6) % 1; circ(c, 600 + Math.sin(k * 8) * 5, 340 - k * 330, 4 + i % 3, null, "#ffffffaa", 2); }
    if (t > 3.3) floatUp(c, "Yum! +5", gx, gy - 40, 3.3, t, "#fff");
    pill(c, 16, 14, 110, String(3480 + (t > 3.3 ? 5 : 0)));
    bar(c, 480, 21, 140, hungry ? .3 + ease(clamp((t - 3.2) / 1, 0, 1)) * .5 : .3, "#ffb347", "Full");
    rr(c, 16, 352, 100, 36, 18, t > fT && t < fT + .3 ? "#ff8a1a" : "#ffb347"); txt(c, "Feed", 66, 371, 16, "#fff", "center", null);
    if (t < fT) cursor(c, 66 + (1 - ease(t / fT)) * 200, 371 - (1 - ease(t / fT)) * 120, false); else if (t < fT + .4) cursor(c, 66, 371, true);
  };

  // ---------- engine ----------
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();

  function setupCanvas(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); return c;
  }

  // Image-sequence preview (used for Space Maintenance Station: the station growing floor by floor)
  function sequence(frames, labels = ["Day 1", "Day 3", "Day 6", "Day 9", "Day 12"]) {
    const imgs = frames.map(src => { const i = new Image(); i.src = src; return i; });
    return (c, t) => {
      const n = imgs.length, f = Math.min(n - 1, Math.floor(t / (LEN / n))), k = (t % (LEN / n)) / (LEN / n);
      // A single wide picture pans slowly from left to right.
      const at = n === 1 ? .15 + .7 * (t / LEN) : .5;
      const draw = (img, alpha, zoom) => {
        if (!img.complete || !img.naturalWidth) return;
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom, w = img.naturalWidth * s, h = img.naturalHeight * s;
        c.globalAlpha = alpha; c.drawImage(img, (W - w) * at, (H - h) * .58, w, h); c.globalAlpha = 1;
      };
      c.fillStyle = "#0b0f18"; c.fillRect(0, 0, W, H);
      draw(imgs[f], 1, 1.04 + t * .012);
      if (f < n - 1 && k > .7) draw(imgs[f + 1], (k - .7) / .3, 1.04 + t * .012);
      txt(c, labels[f] || "", 20, 30, 18, "#fff");
    };
  }

  window.ArcadePreview = {
    LEN, STILL,
    has: slug => !!S[slug],
    mount(cv, slug, opts = {}) {
      const scene = opts.frames ? sequence(opts.frames, opts.labels) : S[slug];
      if (!scene) return null;
      const c = setupCanvas(cv);
      let raf = 0, start = 0, playing = false;
      const still = () => scene(c, opts.frames ? (opts.frames.length === 1 ? LEN / 2 : 0.1) : STILL);
      ready.then(still);
      if (opts.frames) opts.frames.forEach(src => { const i = new Image(); i.onload = () => setTimeout(() => { if (!playing) still(); }, 60); i.src = src; });
      function loop(now) {
        const t = Math.max(0, (now - start) / 1000);
        scene(c, Math.min(t, LEN - .001));
        if (t < LEN && playing) raf = requestAnimationFrame(loop); else playing = false;
      }
      return {
        play() { if (playing) return; playing = true; start = performance.now(); raf = requestAnimationFrame(loop); },
        stop() { playing = false; cancelAnimationFrame(raf); still(); }
      };
    }
  };
})();
