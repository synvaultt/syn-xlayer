/* First-visit guided tour. Replay any time from the "?" button. */
(() => {
  const KEY = "syn-tour-done-v1";
  const $ = (s) => document.querySelector(s);
  const mobile = () => matchMedia("(max-width: 1023px)").matches;
  const STEPS = [
    { view: "overview", target: null, kicker: "Welcome", title: "This is a vault that says no.", body: "Syn holds your company's stablecoins. Every payment is checked by a 395-gate circuit on X Layer before a cent moves. Six quick steps." },
    { view: "overview", target: "#tStats", kicker: "1 · Your money", title: "Balance, today's spend, blocked attempts", body: "The bar fills as payroll goes out. When it hits the daily limit, the circuit starts saying no." },
    { view: "overview", target: "#tPolicy", kicker: "2 · The rules", title: "The owner sets the policy", body: "Allowlist, daily limit and timelock. Only the owner (a multisig) can change them, or freeze everything with one click." },
    { view: "pay", target: "#tPayForm", kicker: "3 · Pay", title: "The operator only asks", body: "Pick a payee and an amount. Try the scenarios below the form: payroll, a big supplier, and a stolen key trying to drain $250k." },
    { view: "pay", target: "#tCircuit", kicker: "4 · The circuit decides", title: "67 bits in, one verdict out", body: "ALLOW pays now. WAIT queues behind the timelock. BLOCK moves nothing and records the attempt." },
    { view: "activity", target: "#tActivity", kicker: "5 · Evidence", title: "Every decision is logged", body: "Paid, queued and blocked payments, with the amount struck through when Syn said no. Queued ones get a Release button." },
    { view: null, target: "#helpBtn", kicker: "6 · Anytime", title: "Need this again?", body: "The ? button replays the tour, answers common questions and links to the docs. Now go try to drain it.", last: true },
  ];
  let i = 0, open = false;

  const dots = () => STEPS.map((_, k) => `<span class="h-1.5 rounded-full transition-all duration-300 ${k === i ? "w-5 bg-volt" : "w-1.5 bg-line"}"></span>`).join("");

  function place() {
    const s = STEPS[i], spot = $("#tourSpot"), card = $("#tourCard");
    const vw = innerWidth, vh = innerHeight, pad = 8;
    let r = null;
    if (s.target) { const el = $(s.target); if (el && el.offsetParent !== null) r = el.getBoundingClientRect(); }
    if (!r) {
      spot.style.opacity = "1"; spot.style.top = vh / 2 + "px"; spot.style.left = vw / 2 + "px"; spot.style.width = "0px"; spot.style.height = "0px";
      const cw = card.offsetWidth, ch = card.offsetHeight;
      card.style.left = (vw - cw) / 2 + "px"; card.style.top = Math.max(16, (vh - ch) / 2) + "px";
      return;
    }
    spot.style.opacity = "1";
    spot.style.top = r.top - pad + "px"; spot.style.left = r.left - pad + "px";
    spot.style.width = r.width + pad * 2 + "px"; spot.style.height = r.height + pad * 2 + "px";
    const cw = card.offsetWidth, ch = card.offsetHeight;
    if (mobile()) { card.style.left = (vw - cw) / 2 + "px"; card.style.top = (r.top > vh / 2 ? 16 : vh - ch - 16) + "px"; return; }
    let top = r.bottom + 16, left = Math.min(Math.max(16, r.left), vw - cw - 16);
    if (top + ch > vh - 16) top = r.top - ch - 16;
    if (top < 16) { top = Math.max(16, Math.min(vh - ch - 16, r.top)); left = r.right + 16 + cw < vw ? r.right + 16 : Math.max(16, r.left - cw - 16); }
    card.style.top = top + "px"; card.style.left = left + "px";
  }

  async function show(k) {
    i = Math.max(0, Math.min(STEPS.length - 1, k));
    const s = STEPS[i], card = $("#tourCard");
    if (s.view && window.SynApp && window.SynApp.view() !== s.view) { window.SynApp.go(s.view); await new Promise((r) => setTimeout(r, 380)); }
    if (s.target) { const el = $(s.target); if (el) { el.scrollIntoView({ block: mobile() ? "start" : "center", behavior: "smooth" }); await new Promise((r) => setTimeout(r, 420)); } }
    card.innerHTML = `
      <div class="animate-pop">
        <div class="flex items-center justify-between"><span class="label !text-volt-text">${s.kicker}</span><button data-t="skip" class="text-[13px] text-subtle hover:text-ink">${s.last ? "" : "Skip tour"}</button></div>
        <h3 class="mt-2 font-display text-xl font-semibold leading-tight tracking-tight">${s.title}</h3>
        <p class="mt-2 text-[15px] leading-relaxed text-muted">${s.body}</p>
        <div class="mt-5 flex items-center justify-between gap-3">
          <div class="flex items-center gap-1.5">${dots()}</div>
          <div class="flex gap-2">${i > 0 ? '<button data-t="back" class="btn btn-sm">Back</button>' : ""}<button data-t="next" class="btn btn-volt btn-sm">${s.last ? "Got it" : i === 0 ? "Start" : "Next"}</button></div>
        </div>
      </div>`;
    card.querySelector('[data-t="next"]').onclick = () => (s.last ? end() : show(i + 1));
    const back = card.querySelector('[data-t="back"]'); if (back) back.onclick = () => show(i - 1);
    const skip = card.querySelector('[data-t="skip"]'); if (skip) skip.onclick = end;
    place();
    card.querySelector('[data-t="next"]').focus({ preventScroll: true });
  }

  function start() {
    open = true;
    const t = $("#tour"); t.classList.remove("hidden"); t.style.opacity = "0";
    requestAnimationFrame(() => { t.style.transition = "opacity .3s"; t.style.opacity = "1"; });
    show(0);
  }
  function end() {
    open = false;
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    const t = $("#tour"); t.style.opacity = "0";
    setTimeout(() => t.classList.add("hidden"), 300);
    if (window.SynApp) window.SynApp.go("overview");
    const p = $("#helpPing"); p.classList.remove("hidden"); p.classList.add("animate-pulse-soft");
  }

  addEventListener("resize", () => open && place());
  addEventListener("scroll", () => open && place(), { passive: true });
  document.addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") end();
    if (e.key === "ArrowRight") STEPS[i].last ? end() : show(i + 1);
    if (e.key === "ArrowLeft") show(i - 1);
  });
  function maybeStart() {
    let done = false; try { done = !!localStorage.getItem(KEY); } catch (e) {}
    const q = new URLSearchParams(location.search);
    if ((!done && q.get("tour") !== "0") || q.get("tour") === "1") setTimeout(start, 600);
  }
  if (window.SYN_READY) maybeStart(); else document.addEventListener("syn:ready", maybeStart, { once: true });
  window.SynTour = { start, end };
})();
