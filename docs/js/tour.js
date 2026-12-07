/* First-visit tour: a fixed modal (bottom sheet on phones) with an animated illustration per step.
   Replay any time from the "?" button. */
(() => {
  const KEY = "syn-tour-done-v2";
  const $ = (s) => document.querySelector(s);
  const sym = (bar = "var(--volt)", cls = "") => `<svg viewBox="0 0 64 64" class="${cls}" aria-hidden="true"><rect x="27" y="4" width="10" height="15" fill="currentColor"/><rect x="27" y="45" width="10" height="15" fill="currentColor"/><line class="t-bar" x1="12" y1="18.7" x2="52" y2="45.3" stroke="${bar}" stroke-width="10"/></svg>`;

  const ART = {
    welcome: () => `
      <div class="t-wall absolute inset-0 opacity-60"></div>
      <div class="relative flex flex-col items-center gap-3">
        <div class="t-lock size-20 text-ink">${sym()}</div>
        <div class="t-in font-display text-lg font-semibold tracking-tight" style="--d:.5s">Hackers ask. <span class="mark-volt">Syn says no.</span></div>
      </div>`,
    money: () => `
      <div class="grid w-[86%] grid-cols-3 gap-2">
        ${[["Balance", "$300k"], ["Paid today", "$21.5k"], ["Blocked", "1"]].map(([l, v], i) => `
          <div class="t-in rounded-xl border border-line bg-surface p-3" style="--d:${0.1 + i * 0.12}s"><div class="label !text-[9px]">${l}</div><div class="mt-1 font-display text-lg font-semibold tracking-tight">${v}</div></div>`).join("")}
        <div class="t-in col-span-3 rounded-xl border border-line bg-surface p-3" style="--d:.5s">
          <div class="flex justify-between text-[11px] text-subtle"><span>Paid today</span><span>limit $50,000</span></div>
          <div class="mt-2 h-2 overflow-hidden rounded-full bg-surface-2"><div class="t-fill h-full rounded-full bg-volt" style="--w:43%"></div></div>
        </div>
      </div>`,
    rules: () => `
      <div class="flex w-[86%] flex-col gap-1.5">
        ${[["Allowlist", "5 addresses"], ["Daily limit", "$50,000"], ["Timelock", "> $20,000 waits"], ["Freeze", "one click"]].map(([a, b], i) => `
          <div class="t-in flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-1.5" style="--d:${0.15 + i * 0.15}s">
            <span class="flex items-center gap-2 text-[13px] font-medium"><span class="t-check grid size-5 place-items-center rounded-full bg-volt text-graphite" style="--d:${0.35 + i * 0.15}s"><svg viewBox="0 0 24 24" class="size-3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>${a}</span>
            <span class="font-mono text-[12px] text-subtle">${b}</span></div>`).join("")}
      </div>`,
    pay: () => `
      <div class="w-[80%] rounded-2xl border border-line bg-surface p-3">
        <div class="label !text-[9px]">To</div>
        <div class="mt-1 flex items-center gap-2 rounded-lg border border-line bg-bg px-3 py-1.5 text-[13px]"><span class="grid size-6 place-items-center rounded-full bg-surface-2 text-[10px] font-semibold">AR</span>Ana Ribeiro · Lisbon</div>
        <div class="label mt-2 !text-[9px]">Amount</div>
        <div class="mt-1 rounded-lg border border-volt bg-bg px-3 py-1.5 font-mono text-[14px]"><span class="t-type">$4,800</span><span class="t-caret">|</span></div>
        <div class="t-press mt-2.5 rounded-lg bg-volt py-2 text-center text-[13px] font-semibold text-graphite">Ask the circuit &amp; pay</div>
      </div>`,
    circuit: () => `
      <div class="flex w-[90%] items-center justify-between gap-3">
        <div class="flex flex-col gap-[3px]">${Array.from({ length: 5 }, (_, r) => `<div class="flex gap-[3px]">${Array.from({ length: 6 }, (_, c) => `<span class="t-bit size-2.5 rounded-[2px] bg-surface-2" style="--d:${(r * 6 + c) * 0.03}s"></span>`).join("")}</div>`).join("")}</div>
        <div class="t-wire h-[2px] flex-1 rounded bg-line"><i class="t-pkt block size-2.5 -translate-y-1 rounded-full bg-ink"></i></div>
        <div class="t-chip grid size-20 shrink-0 place-items-center rounded-2xl border-2 border-line bg-surface"><div class="grid grid-cols-4 gap-1">${Array.from({ length: 16 }, (_, k) => `<span class="t-gate size-2 rounded-[2px] bg-surface-2" style="--d:${(k % 5) * 0.09}s"></span>`).join("")}</div></div>
        <div class="flex flex-col gap-1.5">
          <span class="t-out badge badge-paid" style="--d:0s">Allow</span>
          <span class="t-out badge badge-queued" style="--d:1.2s">Wait</span>
          <span class="t-out badge badge-blocked" style="--d:2.4s">Block</span>
        </div>
      </div>`,
    evidence: () => `
      <div class="flex w-[86%] flex-col gap-1.5">
        ${[["?", "0x9f3a…3a4b", "Blocked", "blocked", "$250,000", true], ["NC", "Northwind Cloud", "Queued", "queued", "$26,000"], ["AR", "Ana Ribeiro", "Paid", "paid", "$6,400"]].map(([i, n, s, k, a, strike], j) => `
          <div class="t-row flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2" style="--d:${0.1 + j * 0.18}s">
            <span class="grid size-6 place-items-center rounded-full bg-surface-2 text-[10px] font-semibold text-muted">${i}</span>
            <span class="flex-1 truncate text-[13px]">${n}</span>
            <span class="badge badge-${k} !text-[9px]">${s}</span>
            <span class="relative font-mono text-[12px] ${strike ? "text-subtle" : ""}">${a}${strike ? '<i class="t-strike absolute left-[-3px] right-[-3px] top-1/2 h-[2.5px] -rotate-6 rounded bg-volt"></i>' : ""}</span>
          </div>`).join("")}
      </div>`,
    help: () => `
      <div class="relative grid place-items-center">
        <span class="t-ring absolute size-16 rounded-2xl border-2 border-volt"></span>
        <span class="t-ring absolute size-16 rounded-2xl border-2 border-volt" style="animation-delay:.8s"></span>
        <span class="relative grid size-16 place-items-center rounded-2xl border border-line bg-surface text-ink shadow-lg"><span class="size-8">${window.SynUI.I.help}</span></span>
      </div>`,
  };

  const STEPS = [
    { art: "welcome", kicker: "Welcome", title: "A vault that says no.", body: "Syn holds your team's stablecoins. Every payment passes a 395-gate circuit on X Layer before a cent moves." },
    { art: "money", kicker: "1 · Overview", title: "Your money at a glance", body: "Balance, what was paid today against the daily limit, and how many attempts Syn blocked." },
    { art: "rules", kicker: "2 · Rules", title: "The owner sets the policy", body: "Allowlist, daily limit and timelock. Only the owner (a multisig) can change them, or freeze everything." },
    { art: "pay", kicker: "3 · Pay", title: "The operator only asks", body: "Pick a payee and an amount. The scenarios under the form let you try payroll, a big supplier and a stolen key." },
    { art: "circuit", kicker: "4 · Circuit", title: "67 bits in, one verdict out", body: "ALLOW pays now. WAIT queues behind the timelock. BLOCK moves nothing and records the attempt." },
    { art: "evidence", kicker: "5 · Activity", title: "Every decision is logged", body: "Paid, queued and blocked, with the amount struck through when Syn said no." },
    { art: "help", kicker: "Done", title: "Help is one tap away", body: "The ? button replays this tour and answers common questions. Now go try to drain it.", last: true },
  ];

  let i = 0, open = false;
  const css = `
    #tourArt .t-in{opacity:0;transform:translateY(10px);animation:tIn .55s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:var(--d,0s)}
    @keyframes tIn{to{opacity:1;transform:none}}
    #tourArt .t-lock{animation:tPop .6s cubic-bezier(.2,.9,.3,1.3) both}
    #tourArt .t-lock .t-bar{transform-origin:32px 32px;animation:tSwing 1.1s .25s cubic-bezier(.2,.8,.2,1) both}
    @keyframes tSwing{from{transform:rotate(-80deg);opacity:0}60%{opacity:1}to{transform:none}}
    @keyframes tPop{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:none}}
    #tourArt .t-fill{width:0;animation:tFill 1.2s .6s cubic-bezier(.2,.8,.2,1) forwards}
    @keyframes tFill{to{width:var(--w)}}
    #tourArt .t-check{transform:scale(0);animation:tPop .4s cubic-bezier(.2,.9,.3,1.4) forwards;animation-delay:var(--d)}
    #tourArt .t-type{display:inline-block;overflow:hidden;white-space:nowrap;vertical-align:bottom;width:0;animation:tType 1s .4s steps(6) forwards}
    @keyframes tType{to{width:6ch}}
    #tourArt .t-caret{animation:tBlink 1s steps(1) infinite;color:var(--volt-text)}
    @keyframes tBlink{50%{opacity:0}}
    #tourArt .t-press{animation:tPress 2.6s 1.5s ease infinite}
    @keyframes tPress{0%,100%{transform:none;box-shadow:none}8%{transform:scale(.96)}16%{transform:none;box-shadow:0 0 0 6px var(--volt-tint)}40%{box-shadow:0 0 0 0 transparent}}
    #tourArt .t-bit{animation:tBit 3.6s infinite;animation-delay:var(--d)}
    @keyframes tBit{0%,20%{background:var(--surface-2)}25%,55%{background:var(--subtle)}60%,100%{background:var(--surface-2)}}
    #tourArt .t-pkt{animation:tPkt 1.2s cubic-bezier(.5,0,.5,1) infinite}
    @keyframes tPkt{from{transform:translate(0,-4px)}to{transform:translate(calc(var(--wl,40px)),-4px);opacity:.2}}
    #tourArt .t-wire{--wl:100%;position:relative}
    #tourArt .t-wire .t-pkt{position:absolute;left:0;top:0;animation:tPkt2 1.2s cubic-bezier(.5,0,.5,1) infinite}
    @keyframes tPkt2{from{left:0}to{left:calc(100% - 10px)}}
    #tourArt .t-chip{animation:tChip 1.2s infinite}
    @keyframes tChip{0%,100%{border-color:var(--line)}50%{border-color:var(--volt)}}
    #tourArt .t-gate{animation:tGate .6s infinite alternate;animation-delay:var(--d)}
    @keyframes tGate{to{background:var(--volt)}}
    #tourArt .t-out{opacity:.25;animation:tOut 3.6s infinite;animation-delay:var(--d)}
    @keyframes tOut{0%,5%{opacity:.25;transform:none}10%,30%{opacity:1;transform:translateX(-3px) scale(1.06)}35%,100%{opacity:.25;transform:none}}
    #tourArt .t-row{opacity:0;transform:translateX(-14px);animation:tRow .5s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:var(--d)}
    @keyframes tRow{to{opacity:1;transform:none}}
    #tourArt .t-strike{transform-origin:left;transform:rotate(-6deg) scaleX(0);animation:tStrike .45s .9s cubic-bezier(.2,.8,.2,1) forwards}
    @keyframes tStrike{to{transform:rotate(-6deg) scaleX(1)}}
    #tourArt .t-ring{animation:tRing 1.6s ease-out infinite}
    @keyframes tRing{from{transform:scale(1);opacity:.8}to{transform:scale(1.9);opacity:0}}
    #tourArt .t-wall{background-image:radial-gradient(var(--line) 1px,transparent 1.2px);background-size:16px 16px}
    #tourArt>.t-stage{animation:tStage .45s cubic-bezier(.2,.8,.2,1) both}
    @keyframes tStage{from{opacity:0;transform:translateX(var(--from,24px))}to{opacity:1;transform:none}}
    #tourText.t-swap{animation:tStage .45s cubic-bezier(.2,.8,.2,1) both}
    @media (prefers-reduced-motion:reduce){#tourArt *{animation:none!important;opacity:1!important;transform:none!important;width:auto}}
  `;

  function render(dir = 1) {
    const s = STEPS[i];
    $("#tourKicker").textContent = s.kicker;
    $("#tourTitle").textContent = s.title;
    $("#tourBody").textContent = s.body;
    const t = $("#tourText"); t.classList.remove("t-swap"); void t.offsetWidth; t.style.setProperty("--from", dir * 24 + "px"); t.classList.add("t-swap");
    $("#tourArt").innerHTML = `<div class="t-stage grid size-full place-items-center" style="--from:${dir * 24}px">${ART[s.art]()}</div>`;
    $("#tourBar").style.width = ((i + 1) / STEPS.length) * 100 + "%";
    $("#tourDots").innerHTML = STEPS.map((_, k) => `<button aria-label="Step ${k + 1}" data-k="${k}" class="h-1.5 rounded-full transition-all duration-300 ${k === i ? "w-5 bg-volt" : "w-1.5 bg-line hover:bg-subtle"}"></button>`).join("");
    $$("#tourDots [data-k]").forEach((b) => b.onclick = () => go(+b.dataset.k));
    $("#tourBack").style.visibility = i === 0 ? "hidden" : "visible";
    $("#tourNext").textContent = s.last ? "Start using Syn" : i === 0 ? "Show me" : "Next";
    $("#tourSkip").style.visibility = s.last ? "hidden" : "visible";
  }
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  function go(k) { const d = k >= i ? 1 : -1; i = Math.max(0, Math.min(STEPS.length - 1, k)); render(d); }
  function next() { STEPS[i].last ? end() : go(i + 1); }

  function start() {
    open = true; i = 0;
    const t = $("#tour"), box = $("#tourBox"), shade = $("#tourShade");
    t.classList.remove("hidden");
    render(1);
    requestAnimationFrame(() => requestAnimationFrame(() => { shade.style.opacity = "1"; box.style.opacity = "1"; box.style.transform = "none"; }));
    setTimeout(() => $("#tourNext").focus({ preventScroll: true }), 350);
  }
  function end() {
    open = false;
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    const t = $("#tour"), box = $("#tourBox"), shade = $("#tourShade");
    shade.style.opacity = "0"; box.style.opacity = "0"; box.style.transform = "";
    setTimeout(() => t.classList.add("hidden"), 400);
    const p = $("#helpPing"); if (p) { p.classList.remove("hidden"); p.classList.add("animate-pulse-soft"); }
  }

  function wire() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    $("#tourNext").onclick = next;
    $("#tourBack").onclick = () => go(i - 1);
    $("#tourSkip").onclick = end;
    $("#tourShade").onclick = end;
    document.addEventListener("keydown", (e) => {
      if (!open) return;
      if (e.key === "Escape") end();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") go(i - 1);
    });
    // swipe on phones
    let x0 = null;
    const box = $("#tourBox");
    box.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) dx < 0 ? next() : go(i - 1); x0 = null; });
  }

  function maybeStart() {
    let done = false; try { done = !!localStorage.getItem(KEY); } catch (e) {}
    const q = new URLSearchParams(location.search);
    if ((!done && q.get("tour") !== "0") || q.get("tour") === "1") setTimeout(start, 500);
  }
  wire();
  if (window.SYN_READY) maybeStart(); else document.addEventListener("syn:ready", maybeStart, { once: true });
  window.SynTour = { start, end };
})();
