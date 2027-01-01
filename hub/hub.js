(function () {
  const games = window.ARCADE_GAMES || [];
  const GROUPS = [
    { id: "tributes", title: "Tributes to the classics", sub: "Inspired by old Facebook games, with our own worlds, rules and art" },
    { id: "originals", title: "Arklon originals", sub: "All ours from the start" },
    { id: "ideas", title: "Ideas", sub: "Not built yet" }
  ];
  // Inside each shelf: furthest along first, then by status.
  const RANK = { playable: 0, next: 1, paused: 2, planned: 3 };
  const byProgress = (a, b) => (b.stage - a.stage) || (RANK[a.status] - RANK[b.status]) || a.title.localeCompare(b.title);
  const STAGES = ["Idea", "Planning", "Prototype", "Playable"];
  const TAG = { playable: "Play now", paused: "On hold", next: "Up next", planned: "Idea" };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const credit = g => g.tribute ? `Tribute to ${g.tribute}` : "An Arklon original";
  const link = u => /^https:/.test(u) ? `href="${esc(u)}" target="_blank" rel="noopener"` : `href="${esc(u)}"`;
  const fileRow = f => `<${f.u ? "a " + link(f.u) : "div"} class="file"><span><b>${esc(f.t)}</b>${f.d ? `<small>${esc(f.d)}</small>` : ""}</span><em>${esc(f.k)}</em></${f.u ? "a" : "div"}>`;
  const playIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13l11-6.5z" fill="currentColor"/></svg>';

  // featured game
  const ready = games.filter(g => g.status === "playable" && g.stage === 3);
  const feat = ready[Math.floor(Date.now() / 864e5) % ready.length]; // a different game each day
  if (feat) {
    document.getElementById("hero").innerHTML =
      `<div class="hero-art"><img src="${esc(feat.art)}" alt=""></div>
       <div class="hero-body">
         <span class="kicker">${feat.status === "playable" ? "Today’s pick" : "Featured · Coming to iOS and Android"}</span>
         <h1>${esc(feat.title)}</h1><small class="hero-trib">${esc(credit(feat))}</small>
         <p>${esc(feat.blurb)}</p>
         <div class="ctas">${feat.status === "playable" ? `<a class="play" ${link(feat.path)}>${playIcon} Play now</a>` : `<span class="soon">Coming to iOS and Android</span>`}${feat.demo ? `<button class="watch" data-demo="${esc(feat.slug)}">${playIcon} Watch demo</button>` : ""}</div>
       </div>`;
  }

  // cards
  function card(g, i) {
    const dots = STAGES.map((_, n) => `<i class="${n <= g.stage ? "on" : ""}"></i>`).join("");
    return `<button class="card ${g.status}" data-slug="${esc(g.slug)}" style="animation-delay:${i * 40}ms"
              aria-label="${esc(g.title)}, ${esc(TAG[g.status])}">
      <span class="badge ${g.status}">${esc(TAG[g.status])}</span>
      <div class="art">${artMarkup(g)}<i class="prog"></i></div>
      <div class="body">
        <h3>${esc(g.title)}</h3>
        <p class="trib">${esc(credit(g))}</p>
        <div class="meta"><span>${esc(g.genre)}</span><span class="dots" title="${esc(STAGES[g.stage])}">${dots}</span></div>
      </div>
    </button>`;
  }

  const artMarkup = g => `<img src="${esc(g.art)}" alt="" loading="lazy" decoding="async" width="640" height="400">`;
  // Previews: one still per card. The other stills load only when a card is hovered, focused,
  // or centred on a phone, and never when the browser asks to save data.
  const net = navigator.connection || {}, still = net.saveData || /2g/.test(net.effectiveType || "") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  function cycle(img, g, ms, times) {
    if (still || !g.frames || g.frames.length < 2) return () => {};
    let i = Math.max(0, g.frames.indexOf(g.art)), left = times, dead = false, t = 0;
    const step = () => { if (dead) return; if (!left--) return void (img.src = g.art); const n = new Image(); i = (i + 1) % g.frames.length; n.src = g.frames[i]; n.decode().then(() => { if (dead) return; img.src = n.src; t = setTimeout(step, ms); }, () => {}); };
    t = setTimeout(step, 200);
    return () => { dead = true; clearTimeout(t); img.src = g.art; };
  }
  const touch = matchMedia("(hover: none)").matches;
  let live = null, stopLive = () => {};
  function play(card) {
    if (live === card) return; stop(); const g = games.find(x => x.slug === card.dataset.slug);
    live = card; card.classList.add("live"); stopLive = cycle(card.querySelector("img"), g, 900, touch ? 3 : 12);
  }
  function stop() { if (!live) return; live.classList.remove("live"); stopLive(); live = null; }
  const io = touch && !still ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) play(e.target); else if (live === e.target) stop(); }), { rootMargin: "-45% 0px -45% 0px" }) : null;
  function mountPreviews() {
    stop();
    root.querySelectorAll(".card").forEach(card => {
      if (io) return io.observe(card);
      card.addEventListener("pointerenter", () => play(card)); card.addEventListener("pointerleave", stop);
      card.addEventListener("focus", () => play(card)); card.addEventListener("blur", stop);
    });
  }

  const isIdea = g => g.status === "next" || g.status === "planned";
  const inGroup = (g, id) => id === "ideas" ? isIdea(g) : id === "playable" ? g.status === "playable" : g.group === id;
  const root = document.getElementById("groups");
  let filter = "all";

  function render() {
    let i = 0;
    root.innerHTML = GROUPS.map(grp => {
      const list = games.slice().sort(byProgress).filter(g => inGroup(g, grp.id) && (filter === "all" || inGroup(g, filter)) && (grp.id === "ideas" || !isIdea(g)));
      if (!list.length) return "";
      return `<section class="group"><h2>${esc(grp.title)} <small>${esc(grp.sub)}</small></h2>
              <div class="grid">${list.map(g => card(g, i++)).join("")}</div></section>`;
    }).join("");
    const studio = window.ARCADE_STUDIO || [];
    if (filter === "all" && studio.length) root.innerHTML += `<section class="group"><h2>Studio <small>Plans and tools for every game</small></h2><div class="files">${studio.map(fileRow).join("")}</div></section>`;
    if (io) io.disconnect();
    mountPreviews();
  }

  // filter chips with counts
  document.querySelectorAll(".chip").forEach(chip => {
    const f = chip.dataset.filter;
    const n = f === "all" ? games.length : games.filter(g => inGroup(g, f)).length;
    chip.querySelector("span").textContent = n;
    if (!n) chip.hidden = true;
    chip.addEventListener("click", () => {
      filter = f;
      document.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === chip));
      render();
    });
  });

  // detail sheet
  const sheet = document.getElementById("sheet");
  let lastFocus = null, stopSheet = () => {};
  function open(g) {
    lastFocus = document.activeElement;
    const sa = document.querySelector(".sheet-art");
    stop(); stopSheet(); sa.innerHTML = artMarkup(g); stopSheet = cycle(sa.firstChild, g, 1400, 40);
    document.getElementById("sheet-tag").textContent = `${TAG[g.status]} · ${g.genre}`;
    document.getElementById("sheet-title").textContent = g.title;
    document.getElementById("sheet-tribute").textContent = credit(g) + (g.was ? ` · was ${g.was}` : "");
    document.getElementById("sheet-blurb").textContent = g.blurb;
    document.getElementById("sheet-features").innerHTML = g.features.map(f => `<li>${esc(f)}</li>`).join("");
    document.getElementById("sheet-track").innerHTML = STAGES.map((s, n) => `<span class="step ${n <= g.stage ? "done" : ""}">${s}</span>`).join("");
    document.getElementById("sheet-cta").innerHTML = g.path
      ? `<a class="play" ${link(g.path)}>${playIcon} ${g.status === "playable" ? "Play now" : "Try the prototype"}</a>${g.demo ? `<button class="watch" data-demo="${esc(g.slug)}">${playIcon} Watch demo</button>` : ""}`
      : `<span class="soon">${g.status === "next" ? "First in the build order" : g.status === "paused" ? "On hold" : "An idea, not built yet"}</span>`;
    const ul = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
    document.getElementById("sheet-cast").innerHTML = (g.world ? `<h3>The story</h3><p>${esc(g.world)}</p>` : "") + (g.cast ? `<h3>Characters</h3><dl>${g.cast.map(c => `<div><dt>${esc(c[0])}</dt><dd>${esc(c[1])}</dd></div>`).join("")}</dl>` : "")
      + (g.about ? `<h3>The classic behind it</h3><p>${esc(g.about)}</p><h3>What we kept</h3>${ul(g.kept)}<h3>What is ours</h3>${ul(g.ours)}<p class="fine">Not affiliated with or endorsed by the makers of the original.</p>` : "");
    document.getElementById("sheet-files").innerHTML = g.files ? `<h3>Project files</h3>${g.files.map(fileRow).join("")}` : "";
    sheet.hidden = false;
    document.getElementById("sheet-x").focus();
  }
  function close() { sheet.hidden = true; if (lastFocus) lastFocus.focus(); }

  root.addEventListener("click", e => {
    const btn = e.target.closest(".card");
    if (!btn) return;
    const g = games.find(x => x.slug === btn.dataset.slug);
    if (g) open(g);
  });
  document.getElementById("sheet-x").addEventListener("click", close);
  sheet.addEventListener("click", e => { if (e.target === sheet) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) close(); });

  // status summary under the filters
  const sumEl = document.getElementById("summary");
  if (sumEl) {
    const n = st => games.filter(g => g.status === st).length;
    sumEl.innerHTML = [["playable", "playable now"], ["next", "up next"], ["paused", "on hold"], ["planned", "ideas"]]
      .filter(([st]) => n(st)).map(([st, t]) => `<span class="sum ${st}"><b>${n(st)}</b> ${n(st) === 1 ? t.replace(/s$/, "") : t}</span>`).join("");
  }

  // demo reel player
  const reel = document.getElementById("reel"), rv = reel && reel.querySelector("video");
  function watch(g) {
    if (!reel || !g.demo) return;
    rv.src = g.demo; rv.poster = g.art || ""; reel.hidden = false;
    rv.currentTime = 0; rv.play().catch(() => {});
    reel.querySelector(".reel-x").focus();
  }
  function unwatch() { if (!reel) return; rv.pause(); reel.hidden = true; }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-demo]");
    if (b) { e.stopPropagation(); watch(games.find(x => x.slug === b.dataset.demo)); }
  }, true);
  if (reel) {
    reel.querySelector(".reel-x").addEventListener("click", unwatch);
    reel.addEventListener("click", e => { if (e.target === reel) unwatch(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !reel.hidden) unwatch(); }, true);
  }

  // coins and brass tokens are shared by every game and live on this device
  function wallet() {
    const get = (k, d) => { try { return JSON.parse(localStorage.getItem("arklon." + k)) ?? d; } catch (e) { return d; } };
    const c = +get("coins", 0) || 0, k = Object.keys(get("tokens", {})).length, el = document.getElementById("wallet");
    el.innerHTML = `<span class="coins" title="Coins, shared by the tribute games"><span class="coin" aria-hidden="true"></span>${c.toLocaleString("en")}<span class="vh"> coins</span></span><span class="coins" title="One brass token is hidden in every tribute game"><span class="tok" aria-hidden="true"></span>${k}/${games.filter(g => g.group === "tributes").length}<span class="vh"> brass tokens</span></span>`;
  }
  wallet(); addEventListener("pageshow", wallet); addEventListener("storage", wallet);

  render();
})();
