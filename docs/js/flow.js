/* "How it works" — animated flow: operator → Syn Guard circuit → ALLOW / WAIT / BLOCK.
   Every verdict is computed by the real netlist (TAP02 evaluator). */
(() => {
  const B = window.SYN_BUILD, T = window.TAP02;
  if (!B || !T) return;
  const NL = T.hexToBytes(B.guard.netlist);
  const NS = "http://www.w3.org/2000/svg";
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const SCEN = [
    { who: "Ana · Lisbon", ini: "A", amt: 4800, inList: 1, spent: 12000, cap: "Payroll · on the allowlist · under the limit", rule: null },
    { who: "Northwind · supplier", ini: "N", amt: 26000, inList: 1, spent: 0, cap: "Big invoice · above $20k · waits for the timelock", rule: 2 },
    { who: "0x9f3a… · unknown", ini: "?", amt: 250000, inList: 0, spent: 21500, cap: "Stolen key · new address · $250k · not one cent moves", rule: 0 },
  ];
  const KIND = {
    allow: { c: "var(--ok)", t: "var(--ok-text)", f: "var(--ok-tint)", label: "ALLOW", sub: "paid now" },
    wait: { c: "var(--volt)", t: "var(--volt-text)", f: "var(--volt-tint)", label: "WAIT", sub: "timelock" },
    block: { c: "var(--alert)", t: "var(--alert-text)", f: "var(--alert-tint)", label: "BLOCK", sub: "Syn says no" },
  };
  const RULES = ["Allowlist", "$50k / day", "Timelock", "Freeze"];

  // ---------------------------------------------------------------- layouts
  const DESK = {
    vb: [1100, 400],
    owner: { x: 370, y: 26, w: 360, h: 74 },
    op: { x: 36, y: 168, w: 250, h: 112 },
    chip: { x: 420, y: 150, w: 260, h: 170 },
    outs: { allow: { x: 830, y: 140, w: 230, h: 56 }, wait: { x: 830, y: 214, w: 230, h: 56 }, block: { x: 830, y: 288, w: 230, h: 56 } },
    inPath: "M286 224 C 350 224, 360 235, 420 235",
    rulePath: "M550 100 L 550 150",
    outPath: (o) => `M680 235 C 760 235, 760 ${o.y + o.h / 2}, 830 ${o.y + o.h / 2}`,
    grid: [14, 6],
  };
  const MOB = {
    vb: [360, 560],
    owner: { x: 20, y: 16, w: 320, h: 70 },
    op: { x: 20, y: 110, w: 320, h: 84 },
    chip: { x: 70, y: 250, w: 220, h: 150 },
    outs: { allow: { x: 14, y: 470, w: 104, h: 64 }, wait: { x: 128, y: 470, w: 104, h: 64 }, block: { x: 242, y: 470, w: 104, h: 64 } },
    inPath: "M180 194 L 180 250",
    rulePath: "M340 51 C 352 51, 352 51, 352 80 L 352 300 C 352 325, 330 325, 290 325",
    outPath: (o) => `M180 400 C 180 440, ${o.x + o.w / 2} 430, ${o.x + o.w / 2} 470`,
    grid: [11, 5],
  };

  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function build(host, L) {
    const [W, H] = L.vb;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "block w-full h-auto", role: "img", "aria-label": "Operator sends a payment, the Syn Guard circuit answers ALLOW, WAIT or BLOCK" });
    const mono = "font-family:var(--font-mono);letter-spacing:.12em";
    const disp = "font-family:var(--font-display);letter-spacing:-.02em";
    const R = {};

    // paths
    R.rule = el("path", { d: L.rulePath, fill: "none", stroke: "var(--subtle)", "stroke-width": 1.5, "stroke-dasharray": "4 6", class: "flow-dash" }, svg);
    R.in = el("path", { d: L.inPath, fill: "none", stroke: "var(--line)", "stroke-width": 2 }, svg);
    R.outs = {};
    for (const k of ["allow", "wait", "block"]) R.outs[k] = el("path", { d: L.outPath(L.outs[k]), fill: "none", stroke: "var(--line)", "stroke-width": 2 }, svg);

    // owner
    const o = L.owner;
    el("rect", { x: o.x, y: o.y, width: o.w, height: o.h, rx: 16, fill: "var(--surface)", stroke: "var(--line)" }, svg);
    el("text", { x: o.x + 16, y: o.y + 22, "font-size": 10.5, fill: "var(--subtle)", style: mono }, svg, "OWNER · RULES");
    R.chips = [];
    let cx = o.x + 14;
    const cw = (o.w - 28 - 18) / 4;
    RULES.forEach((r, i) => {
      const g = el("g", {}, svg);
      const rect = el("rect", { x: cx, y: o.y + 34, width: cw, height: 26, rx: 13, fill: "var(--surface-2)", stroke: "var(--line)" }, g);
      const tx = el("text", { x: cx + cw / 2, y: o.y + 51, "text-anchor": "middle", "font-size": L === MOB ? 10.5 : 11.5, fill: "var(--muted)", style: "font-family:var(--font-sans);font-weight:500" }, g, r);
      R.chips.push({ rect, tx });
      cx += cw + 6;
    });

    // operator
    const p = L.op;
    el("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: 18, fill: "var(--surface)", stroke: "var(--line)" }, svg);
    el("text", { x: p.x + 18, y: p.y + 24, "font-size": 10.5, fill: "var(--subtle)", style: mono }, svg, "OPERATOR · ASKS");
    el("circle", { cx: p.x + 36, cy: p.y + p.h / 2 + 12, r: 18, fill: "var(--surface-2)" }, svg);
    R.ini = el("text", { x: p.x + 36, y: p.y + p.h / 2 + 17, "text-anchor": "middle", "font-size": 14, "font-weight": 600, fill: "var(--muted)", style: disp }, svg, "A");
    R.who = el("text", { x: p.x + 64, y: p.y + p.h / 2 + 6, "font-size": 13.5, fill: "var(--muted)", style: "font-family:var(--font-sans)" }, svg, "");
    R.amt = el("text", { x: p.x + 64, y: p.y + p.h / 2 + 30, "font-size": 22, "font-weight": 600, fill: "var(--ink)", style: disp }, svg, "");
    R.strike = el("line", { x1: p.x + 60, y1: p.y + p.h / 2 + 26, x2: p.x + 60, y2: p.y + p.h / 2 + 18, stroke: "var(--volt)", "stroke-width": 3.5, "stroke-linecap": "round", opacity: 0 }, svg);

    // chip (circuit)
    const c = L.chip;
    for (let i = 0; i < 6; i++) {
      const py = c.y + 28 + i * ((c.h - 56) / 5);
      el("rect", { x: c.x - 9, y: py - 2, width: 9, height: 4, rx: 1, fill: "var(--line)" }, svg);
      el("rect", { x: c.x + c.w, y: py - 2, width: 9, height: 4, rx: 1, fill: "var(--line)" }, svg);
    }
    R.chipBox = el("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 20, fill: "var(--surface)", stroke: "var(--line)", "stroke-width": 1.5 }, svg);
    const [gc, gr] = L.grid, cell = 11, gap = 5;
    const gw = gc * cell + (gc - 1) * gap, gx = c.x + (c.w - gw) / 2, gy = c.y + 22;
    R.cells = [];
    for (let r = 0; r < gr; r++) for (let k = 0; k < gc; k++) R.cells.push(el("rect", { x: gx + k * (cell + gap), y: gy + r * (cell + gap), width: cell, height: cell, rx: 2.5, fill: "var(--surface-2)" }, svg));
    el("text", { x: c.x + c.w / 2, y: c.y + c.h - 18, "text-anchor": "middle", "font-size": 10.5, fill: "var(--subtle)", style: mono }, svg, "SYN GUARD · 395 NAND");

    // outputs
    R.pills = {};
    for (const k of ["allow", "wait", "block"]) {
      const q = L.outs[k], K = KIND[k];
      const g = el("g", {}, svg);
      const rect = el("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 16, fill: "var(--surface)", stroke: "var(--line)", "stroke-width": 1.5 }, g);
      const dot = el("circle", { cx: q.x + 20, cy: q.y + q.h / 2, r: 5, fill: "var(--line)" }, g);
      const mob = L === MOB;
      const t1 = el("text", { x: mob ? q.x + q.w / 2 : q.x + 36, y: mob ? q.y + 30 : q.y + q.h / 2 + 5, "text-anchor": mob ? "middle" : "start", "font-size": mob ? 14 : 16, "font-weight": 600, fill: "var(--subtle)", style: disp }, g, K.label);
      const t2 = el("text", { x: mob ? q.x + q.w / 2 : q.x + q.w - 16, y: mob ? q.y + 48 : q.y + q.h / 2 + 4, "text-anchor": mob ? "middle" : "end", "font-size": 10, fill: "var(--subtle)", style: mono }, g, K.sub.toUpperCase());
      if (mob) dot.setAttribute("opacity", 0);
      R.pills[k] = { g, rect, dot, t1, t2 };
    }

    // packet
    R.glow = el("circle", { r: 16, fill: "var(--volt)", opacity: 0 }, svg);
    R.pkt = el("circle", { r: 7, fill: "var(--ink)", opacity: 0 }, svg);

    host.innerHTML = ""; host.appendChild(svg);
    R.svg = svg; R.L = L;
    return R;
  }

  // ---------------------------------------------------------------- animation
  function move(R, path, ms, color) {
    const len = path.getTotalLength();
    R.pkt.setAttribute("opacity", 1); R.glow.setAttribute("opacity", 0.22);
    if (color) { R.pkt.setAttribute("fill", color); R.glow.setAttribute("fill", color); }
    return new Promise((res) => {
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms), pt = path.getPointAtLength(ease(k) * len);
        R.pkt.setAttribute("cx", pt.x); R.pkt.setAttribute("cy", pt.y);
        R.glow.setAttribute("cx", pt.x); R.glow.setAttribute("cy", pt.y);
        path.setAttribute("stroke", color || "var(--subtle)");
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }

  function reset(R) {
    R.pkt.setAttribute("opacity", 0); R.glow.setAttribute("opacity", 0);
    R.in.setAttribute("stroke", "var(--line)");
    for (const k in R.outs) R.outs[k].setAttribute("stroke", "var(--line)");
    for (const k in R.pills) { const P = R.pills[k]; P.rect.setAttribute("fill", "var(--surface)"); P.rect.setAttribute("stroke", "var(--line)"); P.t1.setAttribute("fill", "var(--subtle)"); P.t2.setAttribute("fill", "var(--subtle)"); P.dot.setAttribute("fill", "var(--line)"); P.g.classList.remove("flow-shake"); }
    R.chips.forEach((c) => { c.rect.setAttribute("fill", "var(--surface-2)"); c.rect.setAttribute("stroke", "var(--line)"); c.tx.setAttribute("fill", "var(--muted)"); });
    R.cells.forEach((c) => c.setAttribute("fill", "var(--surface-2)"));
    R.chipBox.setAttribute("stroke", "var(--line)");
    R.strike.setAttribute("opacity", 0);
  }

  async function flicker(R, ms) {
    const t0 = performance.now();
    R.chipBox.setAttribute("stroke", "var(--volt)");
    while (performance.now() - t0 < ms) {
      R.cells.forEach((c) => c.setAttribute("fill", Math.random() < 0.38 ? (Math.random() < 0.25 ? "var(--volt)" : "var(--subtle)") : "var(--surface-2)"));
      await sleep(70);
    }
  }

  const scenes = [];
  let running = false, idx = 0, token = 0;

  async function play(i) {
    const my = ++token, s = SCEN[i];
    const inp = { inList: s.inList, frozen: 0, elapsed: 0, amount: Math.min(65535, s.amt), spent: s.spent, limit: 50000, big: 20000 };
    const o = T.evalNetlist(NL, B.guard.nIn, B.guard.nOut, T.guardInputs(inp)).outputs;
    const kind = o[0] ? "allow" : o[1] ? "wait" : "block", K = KIND[kind];
    const cap = document.getElementById("flowCaption");
    for (const R of scenes) {
      reset(R);
      R.ini.textContent = s.ini; R.who.textContent = s.who;
      R.amt.textContent = "$" + s.amt.toLocaleString("en-US");
    }
    if (cap) { cap.style.opacity = 0; setTimeout(() => { cap.textContent = s.cap; cap.style.opacity = 1; }, 200); }
    // rules light up in sequence
    for (let r = 0; r < RULES.length; r++) {
      if (my !== token) return;
      for (const R of scenes) { const c = R.chips[r]; c.rect.setAttribute("stroke", "var(--subtle)"); c.tx.setAttribute("fill", "var(--ink)"); }
      await sleep(110);
    }
    for (const R of scenes) if (s.rule != null) { const c = R.chips[s.rule]; c.rect.setAttribute("fill", K.f); c.rect.setAttribute("stroke", K.c); c.tx.setAttribute("fill", K.t); }
    await Promise.all(scenes.map((R) => move(R, R.in, 750, "var(--ink)")));
    if (my !== token) return;
    await Promise.all(scenes.map((R) => flicker(R, 900)));
    if (my !== token) return;
    for (const R of scenes) R.cells.forEach((c, k) => c.setAttribute("fill", k % 7 === 0 ? K.c : "var(--surface-2)"));
    await Promise.all(scenes.map((R) => move(R, R.outs[kind], 700, K.c)));
    if (my !== token) return;
    for (const R of scenes) {
      const P = R.pills[kind];
      P.rect.setAttribute("fill", K.f); P.rect.setAttribute("stroke", K.c); P.t1.setAttribute("fill", K.t); P.t2.setAttribute("fill", K.t); P.dot.setAttribute("fill", K.c);
      if (kind === "block") {
        P.g.classList.add("flow-shake");
        const bb = R.amt.getBBox(); R.strike.setAttribute("x1", bb.x - 3); R.strike.setAttribute("x2", bb.x + bb.width + 3); R.strike.setAttribute("y1", bb.y + bb.height * .62); R.strike.setAttribute("y2", bb.y + bb.height * .38); R.strike.setAttribute("opacity", 1);
        R.pkt.setAttribute("opacity", 0); R.glow.setAttribute("opacity", 0.35);
      }
    }
  }

  async function loop() {
    if (running) return; running = true;
    while (running) {
      await play(idx);
      await sleep(2300);
      idx = (idx + 1) % SCEN.length;
    }
  }

  function init() {
    const d = document.getElementById("flowDesk"), m = document.getElementById("flowMob");
    if (!d) return;
    scenes.push(build(d, DESK), build(m, MOB));
    const st = document.createElement("style");
    st.textContent = ".flow-dash{animation:flowdash 1s linear infinite}@keyframes flowdash{to{stroke-dashoffset:-20}}.flow-shake{animation:flowshake .5s ease}@keyframes flowshake{0%,100%{transform:none}20%{transform:translateX(-5px)}40%{transform:translateX(4px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}#flowCaption{transition:opacity .2s}";
    document.head.appendChild(st);
    const wrap = document.getElementById("flowWrap");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) loop(); else { running = false; token++; } }), { threshold: 0.25 });
    io.observe(wrap);

    // count-up numbers
    const cio = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      const end = +e.target.dataset.count, t0 = performance.now();
      const step = (now) => { const k = Math.min(1, (now - t0) / 1400); e.target.textContent = Math.round(ease(k) * end); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }), { threshold: 0.5 });
    document.querySelectorAll("[data-count]").forEach((n) => cio.observe(n));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
