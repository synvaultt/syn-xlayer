/* Shared UI: theme toggle, icons, scroll reveal, symbol wall. */
(() => {
  const root = document.documentElement;
  const KEY = "syn-theme";

  const I = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1Z"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M9.4 9.3a2.7 2.7 0 1 1 3.6 2.6c-.6.3-1 .8-1 1.5v.6"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 12 4l8.5 6.5V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1" fill="currentColor"/><circle cx="3.5" cy="12" r="1" fill="currentColor"/><circle cx="3.5" cy="18" r="1" fill="currentColor"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5a6.5 6.5 0 0 1 3 5.5"/></svg>',
    chip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7 3.6 3.6 0 0 1 .1-2.7s.8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  };

  function isDark() { return root.classList.contains("dark"); }
  function setTheme(t) {
    root.classList.toggle("dark", t === "dark");
    try { localStorage.setItem(KEY, t); } catch (e) {}
    document.querySelectorAll("[data-theme-toggle]").forEach(paintToggle);
    document.dispatchEvent(new CustomEvent("syn:theme", { detail: t }));
  }
  function paintToggle(b) {
    b.innerHTML = `<span class="block size-5 transition-transform duration-500 ${isDark() ? "rotate-0" : "rotate-180"}">${isDark() ? I.moon : I.sun}</span>`;
    b.setAttribute("aria-label", isDark() ? "Switch to light mode" : "Switch to dark mode");
    b.title = b.getAttribute("aria-label");
  }
  function wireToggles() {
    document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
      paintToggle(b);
      b.onclick = () => setTheme(isDark() ? "light" : "dark");
    });
  }

  function reveal() {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    els.forEach((e) => io.observe(e));
  }

  // The brand's "wall of locks": aligned grid, every dim symbol mirrored, one lit the right way.
  function symbolWall(cols, rows, litC, litR, size = 56, gap = 38) {
    const pitch = size + gap, W = cols * pitch, H = rows * pitch, s = size / 64;
    let g = "";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * pitch + gap / 2, y = r * pitch + gap / 2;
      if (c === litC && r === litR) {
        g += `<g transform="translate(${x},${y}) scale(${s})" class="wall-lit"><rect x="27" y="4" width="10" height="15" fill="var(--ink)"/><rect x="27" y="45" width="10" height="15" fill="var(--ink)"/><line x1="12" y1="18.7" x2="52" y2="45.3" stroke="var(--volt)" stroke-width="10"/></g>`;
      } else {
        g += `<g transform="translate(${x},${y}) scale(${s}) translate(64 0) scale(-1 1)"><rect x="27" y="4" width="10" height="15" fill="var(--dim-sym)"/><rect x="27" y="45" width="10" height="15" fill="var(--dim-sym)"/><line x1="12" y1="18.7" x2="52" y2="45.3" stroke="var(--dim-bar)" stroke-width="10"/></g>`;
      }
    }
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" class="size-full" aria-hidden="true">${g}</svg>`;
  }

  function lockup(h = 30) {
    // brand lockup in currentColor + volt
    const L = window.SYN_BRAND && window.SYN_BRAND.lockup;
    if (!L) return "Syn";
    return L.replace(/#F2F2EA/g, "currentColor").replace(/#D0E846/g, "var(--volt)").replace("<svg ", `<svg style="height:${h}px;width:auto;display:block" `);
  }

  window.SynUI = { I, setTheme, isDark, wireToggles, reveal, symbolWall, lockup };
  document.addEventListener("DOMContentLoaded", () => {
    wireToggles();
    reveal();
    document.querySelectorAll("[data-lockup]").forEach((el) => el.innerHTML = lockup(+el.dataset.lockup || 30));
    document.querySelectorAll("[data-icon]").forEach((el) => el.innerHTML = I[el.dataset.icon] || "");
  });
})();
