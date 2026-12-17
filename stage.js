(() => {
  const $ = (s) => document.querySelector(s);
  const stage = $("[data-stage]"), scene = $("[data-scene]"), pin = stage.querySelector(".pin");
  const copy = $("[data-copy]"), count = $("[data-count]"), num = $("[data-num]");
  const pour = $("[data-pour]"), steps = [...$("[data-steps]").children], hit = $("[data-box-hit]");
  const waves = [...document.querySelectorAll(".pour__wave")];

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const outCubic = (t) => 1 - (1 - t) ** 3;
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const DEG = Math.PI / 180;
  const CENTERED = document.documentElement.dataset.layout === "centered";
  const PEEK = 150; // how much of the 420-unit box shows above the fold when centered

  // Matches CSS rotateX() rotateY() rotateZ(), so cards can ride inside the box.
  function rotate([x, y, z], rx, ry, rz) {
    let c = Math.cos(rz * DEG), s = Math.sin(rz * DEG);
    [x, y] = [x * c - y * s, x * s + y * c];
    c = Math.cos(ry * DEG); s = Math.sin(ry * DEG);
    [x, z] = [x * c + z * s, -x * s + z * c];
    c = Math.cos(rx * DEG); s = Math.sin(rx * DEG);
    [y, z] = [y * c - z * s, y * s + z * c];
    return [x, y, z];
  }

  // ---- build ----
  const world = document.createElement("div");
  world.className = "world";
  const sides = (extra = "") => `<div class="out">${extra}</div><div class="in"></div>`;
  const spine = '<div class="spine">THE INQUISITEER</div>';
  // Layers paint by z-index, never by shared 3D depth, or the browser slices overlapping cards.
  // The box is split so cards can sit between its back and its front.
  world.innerHTML = `<div class="shadow"></div>
  <div class="box box--back">
    <div class="face face--back">${sides()}</div>
    <div class="face face--bottom"><div class="in"></div></div>
    <div class="face face--left"><div class="in"></div><div class="dust">${sides()}</div></div>
    <div class="face face--right"><div class="in"></div><div class="dust">${sides()}</div></div>
    <div class="stack"></div>
    <div class="lid">${sides()}<div class="tuck">${sides()}</div></div>
  </div>
  <div class="box box--front">
    <div class="face face--bottom"><div class="out"></div></div>
    <div class="face face--left"><div class="out">${spine}</div></div>
    <div class="face face--right"><div class="out">${spine}</div></div>
    <div class="face face--front"><div class="out"><div class="notch"></div><div class="art"><p class="art__name"><em>the</em><br>INQUISITEER</p><img src="img/mascot.webp" alt=""><p>YOUR POCKET-SIZED PARTNER<br>IN BREAKING THE ICE</p><p class="art__foot">156 questions · 52 categories</p></div></div></div>
  </div>`;
  scene.append(world);
  const boxEls = [...world.querySelectorAll(".box")], shadow = world.querySelector(".shadow");
  const lid = world.querySelector(".lid"), tuck = world.querySelector(".tuck"), dust = [...world.querySelectorAll(".dust")];

  // Filled lowest first: earlier cards sit on top, so this keeps titles uncovered.
  // Resting places as fractions of half the viewport: x, y, depth, spin. Phones use the second set.
  const WIDE = [[-.46, .86, 190, 12], [-.93, .62, 140, -6], [.93, .58, 150, 7], [-.76, .1, 90, 8], [.76, .06, 80, -9], [.8, -.66, 20, 11], [-.84, -.62, 0, -13], [-.46, -.98, -120, 5], [.46, -1, -110, -6]];
  const TALL = [[-.4, .95, 60, 12], [-.85, .46, 140, -6], [.88, .5, 150, 7], [-.95, -.1, 90, 8], [.96, -.02, 80, -9], [.82, -.78, 20, 11], [-.8, -.82, 0, -13], [-.1, -1.02, -120, 5], [.3, -1.2, -110, -6]];

  // The hero card leaves last, so it sits on top of the spill.
  const fronts = DECK.slice(1), tones = ["red", "moss", "gold", "coral", "periwinkle", "orange", "green", "pink", "salmon", "sage", "gold", "red", "periwinkle", "moss"];
  const order = [];
  for (let i = 0; i < 14; i++) {
    order.push({ el: makeCard({ tone: tones[i] }), fly: true, seed: i });
    if (fronts[i]) order.push({ el: makeCard(fronts[i]), slot: i, seed: i + 20 });
  }
  order.push({ el: makeCard(DECK[0]), hero: true, seed: 50 });
  const N = order.length;
  order.forEach((c, i) => {
    world.append(c.el);
    c.z = lerp(34, -34, i / (N - 1));
    c.rank = N - i;
    c.at = c.hero ? .475 : .12 + .24 * (i / (N - 1));
    c.side = c.slot != null ? Math.sign(WIDE[c.slot][0]) : (c.seed % 2 ? 1 : -1);
    c.rand = (Math.sin(c.seed * 127.1) * 43758.5453) % 1;
  });
  const hero = order[N - 1], heroQs = [...hero.el.querySelectorAll(".card__q")];
  hero.el.classList.add("is-hero");

  // ---- measure ----
  // S scales the spilled cards, B the box and the cards still in it.
  let vw, vh, tall, S, B;
  function measure() {
    vw = scene.clientWidth; vh = scene.clientHeight; tall = vw <= 820;
    S = tall ? Math.min(vw / 620, vh / 1150) : Math.min(vw / 1500, vh / 800) * .98;
    S = clamp(S, .42, 1.25);
    B = CENTERED ? clamp(Math.min(vw * .7 / 300, vh * .225 / PEEK), .6, 1.6) : S;
    if (CENTERED) pin.style.setProperty("--peek", `${PEEK * B}px`);
  }

  let px = 0, py = 0, tx = 0, ty = 0, peek = 0, peekTo = 0;

  function boxPose(p, t) {
    if (CENTERED) {
      const k = smooth(span(p, .03, .15));
      return {
        x: 0, z: 0, rz: 0,
        y: vh * .5 + (210 - PEEK) * B - k * 40 * B + smooth(span(p, .54, .64)) * vh * .8,
        rx: lerp(-9, -19, k) - py * 2, ry: px * 4,
      };
    }
    const rest = tall
      ? { x: 0, y: vh * .5 - 260 * S, z: 0, rx: -12, ry: -24, rz: 3 }
      : { x: vw * .235, y: vh * .05, z: 0, rx: -13, ry: -27, rz: 5 };
    const open = tall
      ? { x: 0, y: vh * .5 - 150 * S, z: 0, rx: -27, ry: -10, rz: 0 }
      : { x: 0, y: vh * .5 - 95 * S, z: 0, rx: -27, ry: -14, rz: 0 };
    const k = smooth(span(p, .03, .17)), b = {};
    for (const key in rest) b[key] = lerp(rest[key], open[key], k);
    const calm = 1 - k;
    b.y += Math.sin(t / 900) * 7 * S * calm;
    b.ry += px * 12 * calm + px * 3; b.rx -= py * 7 * calm;
    b.rz += Math.sin(p * 260) * 1.6 * span(p, .12, .16) * (1 - span(p, .44, .5));
    b.y += smooth(span(p, .54, .64)) * vh * .95;
    return b;
  }

  const FREE = .3; // the point in a card's trip where it clears the box
  const progress = (c, p) => span(p, c.at, c.at + .11);
  const liftAt = (go) => outCubic(clamp(go / .42)) * 440;

  // Trim whatever is still below the top of the stack, given how far the card has risen.
  const trim = (el, lift) => el.style.setProperty("--trim", `${clamp(397 - lift, 0, 392).toFixed(1)}px`);

  function cardPose(c, p, box) {
    const go = progress(c, p);
    const lift = liftAt(go);
    const [ox, oy, oz] = rotate([0, 4 - lift, c.z], box.rx, box.ry, box.rz);
    // Cards start back-to-viewer (ry + 180, which also mirrors rz) and turn over on the way to their slot.
    const from = [box.x + ox * B, box.y + oy * B, box.z + oz * B, box.rx, box.ry + 180, -box.rz, B];
    const f = clamp((go - FREE) / (1 - FREE));
    if (f <= 0) return from;

    let to;
    if (c.fly) {
      to = [c.side * vw * (.12 + Math.abs(c.rand) * .5), -vh * .5 - 480 * B, 300 * Math.abs(c.rand), 50 * c.rand, 180 + 200 * c.side, 60 * c.side * Math.abs(c.rand), S];
    } else if (c.hero) {
      to = [0, vh * (tall ? .06 : .1), 260, -6, 360, -4, S * .9];
    } else {
      const [x, y, z, r] = (tall ? TALL : WIDE)[c.slot];
      to = [x * vw / 2, y * vh / 2, z, 0, 360 + px * 5, r, S * (tall ? .82 : .86)];
    }
    const e = smooth(f);
    const pose = mix(from, to, e);
    const hump = Math.sin(f * Math.PI);
    pose[1] -= hump * vh * .16;
    pose[2] += hump * 150;

    if (c.slot != null) {
      const away = span(p, .53 + (8 - c.slot) * .005, .61 + (8 - c.slot) * .005) ** 2;
      pose[1] -= away * vh * 1.7;
      pose[5] += away * 40 * c.side;
      if (go === 1) { pose[0] += px * -14 * (1 + pose[2] / 90); pose[1] += py * -10 - (p - .5) * vh * .35; }
    }
    if (c.hero) {
      const k = smooth(span(p, .55, .67));
      const end = tall
        ? [0, -vh * .5 + 78 + 196 * heroScale(), 0, 0, 360, -2, heroScale()]
        : [-vw * .2, 0, 0, -py * 6, 360 + 8 + px * 10, -4, heroScale()];
      const held = mix(pose, end, k);
      const exit = smooth(span(p, .965, 1));
      held[1] -= exit * 20;
      return held;
    }
    return pose;
  }
  const heroScale = () => tall ? Math.min((vh - 360) / 392, (vw - 70) / 280, 1.2) : Math.min(vh * .74 / 392, vw * .3 / 280, 1.7);

  const put = (el, [x, y, z, rx, ry, rz, s]) => {
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale3d(${s.toFixed(3)},${s.toFixed(3)},${s.toFixed(3)})`;
  };

  // Screen fill for each of Sip, Savor, Spill.
  const FILL = [[.64, -.1], [.7, .2], [.77, .2], [.82, .52], [.88, .52], [.94, 1.14], [1, 1.14]];
  function fillAt(p) {
    if (p <= FILL[0][0]) return FILL[0][1];
    for (let i = 1; i < FILL.length; i++) if (p <= FILL[i][0]) return lerp(FILL[i - 1][1], FILL[i][1], smooth(span(p, FILL[i - 1][0], FILL[i][0])));
    return FILL.at(-1)[1];
  }

  function draw(p, t) {
    const box = boxPose(p, t);
    boxEls.forEach((el) => put(el, [box.x, box.y, box.z, box.rx, box.ry, box.rz, B]));
    put(shadow, [box.x, box.y + 235 * S, -40, 78, 0, 0, S]);

    const o = smooth(span(p, .04, .12)), ajar = Math.max(o, peek * .3);
    lid.style.transform = `translateZ(-42px) rotateX(${lerp(-90, 38, ajar)}deg)`;
    tuck.style.transform = `rotateX(${lerp(-90, -22, ajar) - 6 * (1 - ajar) - 58 * Math.sin(Math.PI * Math.min(1, ajar * 1.4))}deg)`;
    dust.forEach((d) => { d.style.transform = `rotateX(${lerp(104, -32, smooth(span(p, .075, .14)))}deg)`; });

    for (const c of order) {
      const pose = cardPose(c, p, box);
      const go = progress(c, p);
      const gone = go === 0 || pose[1] < -vh * .5 - 420 * B || pose[1] > vh * 1.2;
      c.el.style.visibility = gone ? "hidden" : "visible";
      if (gone) continue;
      put(c.el, pose);
      trim(c.el, liftAt(go));
      c.el.style.zIndex = c.hero ? 500 : c.rank + (go > FREE ? 200 : 0);
    }

    const out = CENTERED ? smooth(span(p, .06, .16)) : smooth(span(p, .03, .13));
    copy.style.opacity = 1 - out;
    copy.style.transform = CENTERED ? `translateY(${-out * vh * .3}px)` : tall ? `translateY(${-out * 90}px)` : `translateX(${-out * vw * .25}px)`;
    copy.style.visibility = out === 1 ? "hidden" : "visible";

    const cin = smooth(span(p, .2, .28)), cout = smooth(span(p, .495, .535));
    count.style.opacity = cin * (1 - cout);
    count.style.transform = `translateY(${(1 - cin) * 60 - cout * 140}px)`;
    num.textContent = Math.round(156 * smooth(span(p, .22, .44)));

    const toLilac = smooth(span(p, .49, .62));
    // Yellow straight to lilac passes through grey, so go by way of salmon.
    const YEL = [236, 227, 106], SAL = [243, 178, 150], LIL = [217, 185, 227];
    const rgb = (toLilac < .5 ? mix(YEL, SAL, toLilac * 2) : mix(SAL, LIL, toLilac * 2 - 1)).map(Math.round);
    pin.style.backgroundColor = `rgb(${rgb})`;

    pour.style.transform = `translateY(${((1 - fillAt(p)) * 100).toFixed(2)}%)`;
    waves[0].style.transform = `translateX(${-((t / 22) % 400)}px)`;
    waves[1].style.transform = `translateX(${-400 + ((t / 14) % 400)}px)`;

    const on = p < .66 ? -1 : p < .785 ? 0 : p < .895 ? 1 : 2;
    hero.el.classList.toggle("is-dim", on >= 0);
    heroQs.forEach((q, i) => q.classList.toggle("is-on", i === on));
    const edge = [.66, .785, .895, 1.2];
    steps.forEach((li, i) => {
      const a = span(p, edge[i], edge[i] + .03), b = i < 2 ? span(p, edge[i + 1] - .02, edge[i + 1]) : 0;
      li.style.opacity = a * (1 - b);
      li.style.transform = `translateY(${(1 - outCubic(a)) * 70 - b * 50}px)`;
    });

    const live = p < .05;
    hit.style.display = live ? "" : "none";
    if (live) Object.assign(hit.style, {
      left: `${vw / 2 + box.x - 165 * B}px`, top: `${vh / 2 + box.y - 225 * B}px`, width: `${330 * B}px`, height: `${450 * B}px`,
    });
  }

  // Periodic at 400 units so the loops above never show a seam.
  let d = "M0 30";
  for (let x = 0; x < 2400; x += 200) d += ` q50 ${x % 400 ? 34 : -34} 100 0 t100 0`;
  document.querySelectorAll("[data-wave]").forEach((w) => w.setAttribute("d", `${d} V62 H0 Z`));

  // ---- run ----
  let cur = null, raf = 0, last = 0;
  const target = () => {
    const r = stage.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  };
  function tick(t) {
    const dt = Math.min(64, t - last || 16); last = t;
    const ease = 1 - Math.exp(-dt / 90);
    cur = cur == null ? target() : lerp(cur, target(), ease);
    px = lerp(px, tx, ease * .6); py = lerp(py, ty, ease * .6); peek = lerp(peek, peekTo, ease);
    draw(cur, t);
    raf = requestAnimationFrame(tick);
  }
  function still() {
    cancelAnimationFrame(raf); raf = 0;
    draw(0, 0);
    steps.forEach((li) => li.removeAttribute("style"));
    hero.el.classList.remove("is-dim");
    if (CENTERED) return; // an open lid would cover the buy button
    // Without motion the box is simply shown open, with three cards standing out of it.
    const box = boxPose(0, 0);
    lid.style.transform = "translateZ(-42px) rotateX(38deg)"; tuck.style.transform = "rotateX(-22deg)";
    dust.forEach((el) => { el.style.transform = "rotateX(-32deg)"; });
    order.filter((c) => c.slot != null).slice(0, 3).forEach((c, i) => {
      const [x, y, z] = rotate([0, -90 - i * 62, 20 - i * 18], box.rx, box.ry, box.rz);
      put(c.el, [box.x + x * B, box.y + y * B, z * B, box.rx, box.ry, box.rz, B]);
      trim(c.el, 94 + i * 62);
      c.el.style.zIndex = 10 - i; c.el.style.visibility = "visible";
    });
  }
  const start = () => { if (!raf && !REDUCED.matches) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const boot = () => { measure(); REDUCED.matches ? still() : start(); };

  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) start(); else { cancelAnimationFrame(raf); raf = 0; }
  }).observe(stage);
  addEventListener("resize", boot);
  REDUCED.addEventListener("change", () => { steps.concat(copy).forEach((el) => el.removeAttribute("style")); boot(); });
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  hit.addEventListener("pointerenter", () => { peekTo = 1; });
  hit.addEventListener("pointerleave", () => { peekTo = 0; });
  hit.addEventListener("click", () => scrollTo({ top: stage.offsetTop + (stage.offsetHeight - innerHeight) * .3 }));
  const bar = () => document.documentElement.classList.toggle("is-scrolled", scrollY > 80);
  addEventListener("scroll", bar, { passive: true }); bar();
  boot();
})();
