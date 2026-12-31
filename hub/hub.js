(function () {
  const games = window.ARCADE_GAMES || [];
  const GROUPS = [
    { id: "playable", title: "Play now", sub: "Ready to play" },
    { id: "originals", title: "Arklon originals", sub: "On the bench" },
    { id: "batch1", title: "Batch 1", sub: "Tribute ideas · the first five" },
    { id: "batch2", title: "Batch 2", sub: "Tribute ideas · the next five" },
    { id: "more", title: "Later", sub: "Tribute ideas · after the first ten" }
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
  const feat = games.find(g => g.status === "playable") || games.find(g => g.status === "mobile");
  if (feat) {
    document.getElementById("hero").innerHTML =
      `<div class="hero-art"><img src="${esc(feat.art)}" alt=""></div>
       <div class="hero-body">
         <span class="kicker">${feat.status === "playable" ? "Featured · Playable now" : "Featured · Coming to iOS and Android"}</span>
         <h1>${esc(feat.title)}</h1>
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

  const P = window.ArcadePreview;
  function artMarkup(g) {
    if (g.preview) return `<video src="${esc(g.preview)}" poster="${esc(g.art)}" muted playsinline preload="none"></video>`;
    if (P && (g.frames || P.has(g.slug))) return `<canvas data-slug="${esc(g.slug)}"></canvas>`;
    return `<img src="${esc(g.art)}" alt="" loading="lazy">`;
  }
  // Each card's preview: a still frame of gameplay; plays up to 5 s on hover/focus,
  // or when the card is centred on screen on touch devices.
  const players = new Map();
  function mountPreviews() {
    players.clear();
    root.querySelectorAll(".card").forEach(card => {
      const g = games.find(x => x.slug === card.dataset.slug), art = card.querySelector(".art"), bar = card.querySelector(".prog");
      let p = null;
      const v = art.querySelector("video"), cv = art.querySelector("canvas");
      if (v) {
        let timer = 0;
        p = { play() { v.currentTime = 0; v.play().catch(() => {}); clearTimeout(timer); timer = setTimeout(() => this.stop(), 5000); },
              stop() { clearTimeout(timer); v.pause(); v.currentTime = 0; } };
      } else if (cv) p = P.mount(cv, g.slug, { frames: g.frames, labels: g.labels });
      if (!p) return;
      const play = () => { p.play(); card.classList.add("live"); bar.style.animation = "none"; bar.offsetWidth; bar.style.animation = ""; clearTimeout(card._t); card._t = setTimeout(() => card.classList.remove("live"), 5000); };
      const stop = () => { p.stop(); card.classList.remove("live"); clearTimeout(card._t); };
      players.set(card, { play, stop });
      card.addEventListener("pointerenter", e => { if (e.pointerType !== "touch") play(); });
      card.addEventListener("pointerleave", e => { if (e.pointerType !== "touch") stop(); });
      card.addEventListener("focus", play); card.addEventListener("blur", stop);
    });
    if (touch) players.forEach((_, card) => io.observe(card));
  }
  const touch = matchMedia("(hover: none)").matches;
  let centred = null;
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const pl = players.get(en.target); if (!pl) return;
      if (en.isIntersecting && centred !== en.target) { if (centred && players.get(centred)) players.get(centred).stop(); centred = en.target; pl.play(); }
      else if (!en.isIntersecting && centred === en.target) { pl.stop(); centred = null; }
    });
  }, { rootMargin: "-40% 0px -40% 0px" });

  const isIdea = g => g.status === "next" || g.status === "planned";
  const inGroup = (g, id) => id === "playable" ? g.status === "playable" : g.group === id && g.status !== "playable";
  const root = document.getElementById("groups");
  let filter = "all";

  function render() {
    const shown = filter === "all" || filter === "ideas" ? GROUPS : GROUPS.filter(x => x.id === filter);
    let i = 0;
    root.innerHTML = shown.map(grp => {
      const list = games.slice().sort(byProgress).filter(g => filter === "ideas" ? isIdea(g) && g.group === grp.id : filter === "all" ? inGroup(g, grp.id) : (grp.id === "playable" ? g.status === "playable" : g.group === grp.id));
      if (!list.length) return "";
      return `<section class="group"><h2>${esc(grp.title)} <small>${esc(grp.sub)}</small></h2>
              <div class="grid">${list.map(g => card(g, i++)).join("")}</div></section>`;
    }).join("");
    const studio = window.ARCADE_STUDIO || [];
    if (filter === "all" && studio.length) root.innerHTML += `<section class="group"><h2>Studio <small>Plans and tools for every game</small></h2><div class="files">${studio.map(fileRow).join("")}</div></section>`;
    if (touch) io.disconnect();
    mountPreviews();
  }

  // filter chips with counts
  document.querySelectorAll(".chip").forEach(chip => {
    const f = chip.dataset.filter;
    const n = f === "all" ? games.length : games.filter(g => f === "ideas" ? isIdea(g) : f === "playable" ? g.status === "playable" : g.group === f).length;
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
  let lastFocus = null;
  function open(g) {
    lastFocus = document.activeElement;
    const sa = document.querySelector(".sheet-art");
    if (g.preview) { sa.innerHTML = `<video src="${esc(g.preview)}" poster="${esc(g.art)}" muted playsinline autoplay loop></video>`; }
    else if (P && (g.frames || P.has(g.slug))) { sa.innerHTML = '<canvas></canvas>'; const sp = P.mount(sa.firstChild, g.slug, { frames: g.frames, labels: g.labels }); setTimeout(() => sp && sp.play(), 150); }
    else sa.innerHTML = `<img src="${esc(g.art)}" alt="">`;
    document.getElementById("sheet-tag").textContent = `${TAG[g.status]} · ${g.genre}`;
    document.getElementById("sheet-title").textContent = g.title;
    document.getElementById("sheet-tribute").textContent = credit(g) + (g.was ? ` · was ${g.was}` : "");
    document.getElementById("sheet-blurb").textContent = g.blurb;
    document.getElementById("sheet-features").innerHTML = g.features.map(f => `<li>${esc(f)}</li>`).join("");
    document.getElementById("sheet-track").innerHTML = STAGES.map((s, n) => `<span class="step ${n <= g.stage ? "done" : ""}">${s}</span>`).join("");
    document.getElementById("sheet-cta").innerHTML = g.path
      ? `<a class="play" ${link(g.path)}>${playIcon} ${g.status === "playable" ? "Play now" : "Try the prototype"}</a>${g.demo ? `<button class="watch" data-demo="${esc(g.slug)}">${playIcon} Watch demo</button>` : ""}`
      : `<span class="soon">${g.status === "next" ? "First in the build order" : g.status === "paused" ? "On hold" : "An idea, not built yet"}</span>`;
    document.getElementById("sheet-cast").innerHTML = (g.cast ? `<h3>${g.status === "playable" ? "Planned characters" : "Characters"}</h3><dl>${g.cast.map(c => `<div><dt>${esc(c[0])}</dt><dd>${esc(c[1])}</dd></div>`).join("")}</dl>` : "") + (g.concept ? `<img src="${esc(g.concept)}" alt="Concept picture for ${esc(g.title)}">` : "");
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
      .filter(([st]) => n(st)).map(([st, t]) => `<span class="sum ${st}"><b>${n(st)}</b> ${t}</span>`).join("");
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

  render();
})();
