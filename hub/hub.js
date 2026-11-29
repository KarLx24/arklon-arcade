(function () {
  const games = window.ARCADE_GAMES || [];
  const GROUPS = [
    { id: "playable", title: "Play now", sub: "Ready to play" },
    { id: "batch1", title: "Batch 1", sub: "The original five" },
    { id: "batch2", title: "Batch 2", sub: "The next five" },
    { id: "extras", title: "Extras", sub: "Also on the list" }
  ];
  const STAGES = ["Idea", "Planning", "Prototype", "Playable"];
  const TAG = { playable: "Play now", mobile: "Coming to mobile", next: "Up next", planned: "Coming soon" };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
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
         ${feat.status === "playable" ? `<a class="play" href="${esc(feat.path)}">${playIcon} Play now</a>` : `<span class="soon">Coming to iOS and Android</span>`}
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
        <p class="trib">Tribute to ${esc(g.tribute)}</p>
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
      } else if (cv) p = P.mount(cv, g.slug, { frames: g.frames });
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

  const inGroup = (g, id) => id === "playable" ? g.status === "playable" : g.group === id && g.status !== "playable";
  const root = document.getElementById("groups");
  let filter = "all";

  function render() {
    const shown = filter === "all" ? GROUPS : GROUPS.filter(x => x.id === filter);
    let i = 0;
    root.innerHTML = shown.map(grp => {
      const list = games.filter(g => filter === "all" ? inGroup(g, grp.id) : (grp.id === "playable" ? g.status === "playable" : g.group === grp.id));
      if (!list.length) return "";
      return `<section class="group"><h2>${esc(grp.title)} <small>${esc(grp.sub)}</small></h2>
              <div class="grid">${list.map(g => card(g, i++)).join("")}</div></section>`;
    }).join("");
    if (touch) io.disconnect();
    mountPreviews();
  }

  // filter chips with counts
  document.querySelectorAll(".chip").forEach(chip => {
    const f = chip.dataset.filter;
    const n = f === "all" ? games.length : games.filter(g => f === "playable" ? g.status === "playable" : g.group === f).length;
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
    else if (P && (g.frames || P.has(g.slug))) { sa.innerHTML = '<canvas></canvas>'; const sp = P.mount(sa.firstChild, g.slug, { frames: g.frames }); setTimeout(() => sp && sp.play(), 150); }
    else sa.innerHTML = `<img src="${esc(g.art)}" alt="">`;
    document.getElementById("sheet-tag").textContent = `${TAG[g.status]} · ${g.genre}`;
    document.getElementById("sheet-title").textContent = g.title;
    document.getElementById("sheet-tribute").textContent = `Tribute to ${g.tribute}`;
    document.getElementById("sheet-blurb").textContent = g.blurb;
    document.getElementById("sheet-features").innerHTML = g.features.map(f => `<li>${esc(f)}</li>`).join("");
    document.getElementById("sheet-track").innerHTML = STAGES.map((s, n) => `<span class="step ${n <= g.stage ? "done" : ""}">${s}</span>`).join("");
    document.getElementById("sheet-cta").innerHTML = g.status === "playable"
      ? `<a class="play" href="${esc(g.path)}">${playIcon} Play now</a>`
      : `<span class="soon">${g.status === "mobile" ? "Coming to iOS and Android" : g.status === "next" ? "Being built next" : "In the plan"}</span>`;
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

  render();
})();
