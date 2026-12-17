(() => {
  const $ = (s) => document.querySelector(s);
  const table = $("[data-table]"), pull = $("[data-pull]"), shuffleBtn = $("[data-shuffle]"), live = $("[data-live]");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // k is how far over a card is: 0 face down on the deck, 1 face up on the table.
  const cards = DECK.map((d) => ({ ...d, el: makeCard(d), k: 0, v: 0, raf: 0, out: false, deck: {}, home: {}, lean: 0, rise: 0 }));
  const byEl = new Map(cards.map((c) => [c.el, c]));
  let pile = [...cards], spread = [], top = 100, size = 1, narrow = false;

  // A card turns over its leading edge, like a page, so the thumb stays on it all the way round.
  function put(c) {
    const turn = Math.acos(1 - 2 * clamp(c.k)), up = Math.sin(turn);
    const x = lerp(c.deck.x, c.home.x, c.k), y = lerp(c.deck.y, c.home.y, c.k) - up * 14 + c.rise * up;
    const r = lerp(-c.deck.r, c.home.r, c.k) + c.lean * up;
    c.el.style.transform = `translate3d(${x}px,${y}px,${up * 140 * size}px) rotateZ(${r}deg) rotateY(${180 + turn * 180 / Math.PI}deg) scale(${size})`;
  }
  function newHome() {
    const w = table.clientWidth, inset = 140 * (1 - size), jitter = (n) => (Math.random() - .5) * n;
    return { x: w - 280 + inset - (narrow ? 6 : 24) + jitter(narrow ? 8 : 26), y: jitter(26), r: jitter(narrow ? 8 : 14) };
  }
  // Thumb travel for a full turn: the real distance on wide tables, a comfortable swipe on phones.
  const reach = (c) => Math.max(170, c.home.x - c.deck.x);

  function stackPile() {
    pile.forEach((c, i) => {
      c.deck = { x: (narrow ? 4 - 140 * (1 - size) : 10) - i * 1.5, y: -i * 1.5, r: i % 3 - 1 };
      if (!c.raf) { c.el.style.zIndex = pile.length - i; put(c); }
    });
  }
  function layout() {
    const w = table.clientWidth;
    narrow = w < 480;
    size = narrow ? Math.min(.9, w / 425) : Math.min(1.08, w / 600);
    cards.forEach((c) => { if (c.home.x == null || c.out) c.home = newHome(); if (c.deck.x == null) c.deck = { x: 0, y: 0, r: 0 }; });
    stackPile();
    spread.forEach(put);
  }
  function sync() {
    pull.disabled = !pile.length;
    shuffleBtn.disabled = !spread.length;
  }

  // Critically damped, so a flick carries its speed in without wobbling past the table.
  function settle(c, v = 0, wait = 0) {
    cancelAnimationFrame(c.raf);
    const goal = c.out ? 1 : 0;
    const done = () => { c.k = goal; c.raf = 0; c.lean = c.rise = 0; put(c); if (!c.out) stackPile(); };
    if (REDUCED.matches) return done();
    let last = performance.now() + wait;
    c.v = v;
    const step = (t) => {
      const dt = clamp((t - last) / 1000, 0, .032);
      if (t > last) last = t;
      c.v += (-170 * (c.k - goal) - 26 * c.v) * dt;
      c.k += c.v * dt;
      if (Math.abs(c.k - goal) < .002 && Math.abs(c.v) < .02) return done();
      put(c);
      c.raf = requestAnimationFrame(step);
    };
    c.raf = requestAnimationFrame(step);
  }

  function turnUp(c, v) {
    if (!c.out) {
      pile = pile.filter((x) => x !== c); spread.push(c); c.out = true;
      live.textContent = `${c.title}. ${c.qs.map(([n, q]) => `${n}: ${q}`).join(" ")}`;
    }
    settle(c, v); sync();
  }
  function turnDown(c, v) {
    if (c.out) {
      spread = spread.filter((x) => x !== c); pile.unshift(c); c.out = false;
      stackPile();
    }
    settle(c, v); sync();
  }
  function lift(c) {
    cancelAnimationFrame(c.raf); c.raf = 0;
    c.el.style.zIndex = ++top;
    if (!c.out && c.k < .01) c.home = newHome();
  }
  function deal(c = pile[0]) {
    if (!c) return;
    lift(c); turnUp(c, 0);
  }
  function shuffle() {
    const back = spread;
    spread = []; back.forEach((c) => { c.out = false; });
    pile = [...cards].sort(() => Math.random() - .5);
    back.forEach((c) => { c.raf ||= -1; });
    stackPile();
    back.reverse().forEach((c, i) => settle(c, 0, i * 45));
    sync();
    live.textContent = "Shuffled.";
  }

  cards.forEach((c) => table.append(c.el));

  // ---- gestures: swipe right to turn a card up, left to turn it back down ----
  let g = null;
  table.addEventListener("pointerdown", (e) => {
    if (e.button || g) return;
    const el = e.target.closest(".card");
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, hit: byEl.get(el), mouse: e.pointerType === "mouse", mode: null, path: [] };
  });
  function begin(dx, dy) {
    if (Math.hypot(dx, dy) < 6) return;
    const { hit } = g;
    if (g.mouse && hit?.out && !hit.raf) { g.mode = "move"; g.c = hit; g.from = { ...hit.home }; }
    else if (Math.abs(dx) < Math.abs(dy)) return;
    else {
      g.c = hit?.raf ? hit : dx > 0 ? pile[0] : hit?.out ? hit : spread.at(-1);
      if (!g.c) return;
      g.mode = "turn";
    }
    lift(g.c);
    g.k = g.c.k; g.x += dx; g.y += dy;
    const box = table.getBoundingClientRect();
    g.grip = clamp((g.y - box.top) / box.height * 2 - 1, -1, 1);
    table.setPointerCapture(g.id);
    if (g.mode === "move") g.c.el.classList.add("is-held");
  }
  table.addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.mode) begin(e.clientX - g.x, e.clientY - g.y);
    if (!g.mode) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y, { c } = g;
    if (g.mode === "move") { c.home.x = g.from.x + dx; c.home.y = g.from.y + dy; return put(c); }
    const before = c.k;
    c.k = clamp(g.k + dx / reach(c));
    c.lean = g.grip * -9; c.rise = clamp(dy, -70, 70) * .6;
    if ((before < .5) !== (c.k < .5)) navigator.vibrate?.(8);
    g.path.push([e.timeStamp, c.k]);
    while (g.path.length > 2 && e.timeStamp - g.path[0][0] > 90) g.path.shift();
    put(c);
  });
  function release(e) {
    if (!g || e.pointerId !== g.id) return;
    const { c, mode, hit, path } = g;
    g = null;
    if (mode === "move") return c.el.classList.remove("is-held");
    if (!mode) { if (e.type === "pointerup" && hit && !hit.out) deal(); return; }
    const [t0, k0] = path[0] ?? [0, c.k], [t1, k1] = path.at(-1) ?? [1, c.k];
    const stale = e.timeStamp - t1 > 90;
    const v = stale || t1 === t0 ? 0 : clamp((k1 - k0) / (t1 - t0) * 1000, -9, 9);
    c.k + v * .12 > .5 ? turnUp(c, v) : turnDown(c, v);
  }
  table.addEventListener("pointerup", release);
  table.addEventListener("pointercancel", release);

  // Touch visitors see the top card lift once, as a hint that it can be turned.
  if (matchMedia("(pointer: coarse)").matches && !REDUCED.matches) {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      setTimeout(() => { const c = pile[0]; if (c && !c.raf && !g) { lift(c); settle(c, 5.5); } }, 500);
    }, { threshold: .7 });
    seen.observe(table);
  }

  const pills = $("[data-pills]");
  const all = [...cards.map((c) => [c.title, c]), ...IN_THE_BOX.map((t) => [t])];
  all.forEach(([title, c]) => {
    const li = document.createElement("li"), el = document.createElement(c ? "button" : "span");
    el.className = c ? `pill tone--${c.tone}` : "pill";
    el.textContent = title;
    if (c) {
      el.type = "button";
      el.addEventListener("click", () => {
        if (c.out) { lift(c); c.k = .7; settle(c); } else deal(c);
        table.scrollIntoView({ block: "center", behavior: REDUCED.matches ? "auto" : "smooth" });
      });
    }
    li.append(el); pills.append(li);
  });

  pull.addEventListener("click", () => deal());
  shuffleBtn.addEventListener("click", shuffle);
  addEventListener("resize", layout);
  layout(); sync(); deal(cards[1]);

  const main = $("[data-main]"), thumbs = [...document.querySelectorAll(".gallery__thumbs button")];
  thumbs.forEach((b) => b.addEventListener("click", () => {
    main.src = b.firstElementChild.getAttribute("src"); main.alt = b.dataset.alt;
    thumbs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  }));
})();
