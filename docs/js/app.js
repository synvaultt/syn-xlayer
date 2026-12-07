/* Syn — the vault that says no. Front end for a SynVault on X Layer.
   Two backends share one UI:
   - Demo: a local vault in the browser; every decision runs the exact Syn Guard netlist (TAP-02) here.
   - Live: a deployed SynVault on X Layer; every decision is the TapeOut circuit's eval() on chain. */
(() => {
  const B = window.SYN_BUILD, C = window.SYN_CONFIG, BR = window.SYN_BRAND, T = window.TAP02;
  const NL = T.hexToBytes(B.guard.netlist);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmt = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const short = (a) => a ? a.slice(0, 6) + "…" + a.slice(-4) : "";
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const STATUS = ["", "paid", "queued", "blocked", "cancelled"];
  const params = new URLSearchParams(location.search);

  // ------------------------------------------------------------------ demo backend
  function demoBackend() {
    const addr = (n) => "0x" + n.repeat(40).slice(0, 40);
    const st = {
      name: "Acme Labs treasury", balance: 300000, limit: 50000, big: 20000, timelock: 86400, frozen: false, spent: 0, now: Date.now() / 1000,
      payees: [
        { addr: addr("a11ce"), label: "Ana Ribeiro · Lisbon · Engineering", allowed: true },
        { addr: addr("b0b0"), label: "Bruno Costa · São Paulo · Design", allowed: true },
        { addr: addr("c4e7"), label: "Chen Wei · Singapore · Ops", allowed: true },
        { addr: addr("da71e"), label: "Daniela Ruiz · Mexico City · Growth", allowed: true },
        { addr: addr("5e11e7"), label: "Northwind Cloud · supplier", allowed: true },
      ],
      payments: [],
    };
    const isAllowed = (to) => (st.payees.find((p) => p.addr.toLowerCase() === to.toLowerCase()) || {}).allowed || false;
    const units = (a) => Math.min(65535, Math.ceil(a));
    const inputs = (to, amount, elapsed) => ({ inList: isAllowed(to), frozen: st.frozen, elapsed, amount: units(amount), spent: Math.min(65535, st.spent), limit: st.limit, big: st.big });
    const run = (inp) => { const o = T.evalNetlist(NL, B.guard.nIn, B.guard.nOut, T.guardInputs(inp)).outputs; return { allow: !!o[0], wait: !!o[1] }; };
    const reasons = (to, amount) => ({ notAllowed: !isAllowed(to), frozen: st.frozen, overLimit: units(amount) + st.spent > st.limit });
    return {
      mode: "demo",
      label: "Demo · in browser",
      async state() { return st; },
      async ask(to, amount, elapsed = false) { const inp = inputs(to, amount, elapsed); return { ...run(inp), inp, reasons: reasons(to, amount), where: "browser" }; },
      async pay(to, amount, memo) {
        const r = await this.ask(to, amount, false);
        const p = { id: st.payments.length, to, amount, memo, createdAt: st.now, eta: 0, status: 3, by: "operator" };
        if (r.allow) { p.status = 1; st.spent += units(amount); st.balance -= amount; }
        else if (r.wait) { p.status = 2; p.eta = st.now + st.timelock; }
        p.reasons = r.reasons; st.payments.push(p); return { ...r, payment: p };
      },
      async release(id) {
        const p = st.payments[id]; if (st.now < p.eta) throw new Error("Timelock still running");
        const r = await this.ask(p.to, p.amount, true);
        if (r.allow) { p.status = 1; st.spent += units(p.amount); st.balance -= p.amount; } else { p.status = 3; p.reasons = r.reasons; }
        return { ...r, payment: p };
      },
      async cancel(id) { st.payments[id].status = 4; },
      async setFrozen(f) { st.frozen = f; },
      async addPayee(a, label) { st.payees.push({ addr: a, label, allowed: true }); },
      async skip(sec) { const d = Math.floor(st.now / 86400); st.now += sec; if (Math.floor(st.now / 86400) !== d) st.spent = 0; },
      newDay() { st.spent = 0; },
      canWrite: true, isOwner: true,
    };
  }

  // ------------------------------------------------------------------ live backend (X Layer)
  async function liveBackend(vaultAddr) {
    const E = window.ethers;
    const ro = new E.JsonRpcProvider(C.rpc, C.chainId, { staticNetwork: true });
    const vault = new E.Contract(vaultAddr, B.SynVault.abi, ro);
    const [tokenAddr, processor, guardId, unitBn, name] = await Promise.all([vault.token(), vault.circuits(), vault.guardId(), vault.unit(), vault.name()]);
    const token = new E.Contract(tokenAddr, B.SynDemoUSD.abi, ro);
    const dec = Number(await token.decimals().catch(() => 6));
    const toNum = (x) => Number(E.formatUnits(x, dec));
    const toBn = (n) => E.parseUnits(String(n), dec);
    let signer = null, wv = null, account = null;
    const be = {
      mode: "live", label: "Live · X Layer", vault: vaultAddr, processor, guardId: guardId.toString(), token: tokenAddr, name,
      account: () => account,
      async connect() {
        if (!window.ethereum) throw new Error("No wallet found. Install OKX Wallet or MetaMask.");
        const hex = "0x" + C.chainId.toString(16);
        try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] }); }
        catch (e) { await window.ethereum.request({ method: "wallet_addEthereumChain", params: [{ chainId: hex, chainName: "X Layer", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: [C.rpc], blockExplorerUrls: [C.explorer] }] }); }
        const bp = new E.BrowserProvider(window.ethereum);
        signer = await bp.getSigner(); account = await signer.getAddress();
        wv = vault.connect(signer);
        const [own, op] = await Promise.all([vault.owner(), vault.isOperator(account)]);
        be.isOwner = own.toLowerCase() === account.toLowerCase(); be.canWrite = op || be.isOwner;
        return account;
      },
      async state() {
        const [bal, limit, big, tl, frozen, spent, pc, nPay, block] = await Promise.all([
          vault.balance(), vault.dailyLimit(), vault.bigPayment(), vault.timelock(), vault.frozen(), vault.spentNow(), vault.payeeCount(), vault.paymentCount(), ro.getBlock("latest")]);
        const payees = [];
        for (let i = 0; i < Number(pc); i++) { const a = await vault.payees(i); const [ok, lb] = await Promise.all([vault.isAllowed(a), vault.label(a)]); payees.push({ addr: a, label: lb, allowed: ok }); }
        const raw = Number(nPay) ? await vault.getPayments(0, nPay) : [];
        const payments = raw.map((p, i) => ({ id: i, to: p.to, amount: toNum(p.amount), memo: p.memo, createdAt: Number(p.createdAt), eta: Number(p.eta), status: Number(p.status) }));
        return { name, balance: toNum(bal), limit: Number(limit), big: Number(big), timelock: Number(tl), frozen, spent: Number(spent), payees, payments, now: block.timestamp };
      },
      async ask(to, amount, elapsed = false) {
        const s = await be.state();
        const inList = await vault.isAllowed(to);
        const inp = { inList, frozen: s.frozen, elapsed, amount: Math.min(65535, Math.ceil(amount)), spent: s.spent, limit: s.limit, big: s.big };
        const [allow, wait] = await vault.ask(to, toBn(amount), elapsed); // eth_call → TapeOut eval() on X Layer
        const r = await vault.reasons(to, toBn(amount));
        return { allow, wait, inp, reasons: { notAllowed: !!(Number(r) & 1), frozen: !!(Number(r) & 2), overLimit: !!(Number(r) & 4) }, where: "chain" };
      },
      async pay(to, amount, memo) {
        if (!wv) throw new Error("Connect a wallet first");
        const r = await be.ask(to, amount, false);
        const tx = await wv.pay(to, toBn(amount), memo, { gasLimit: 3_000_000 });
        be.onTx && be.onTx(tx.hash);
        await tx.wait();
        return { ...r, tx: tx.hash };
      },
      async release(id) { const tx = await wv.release(id, { gasLimit: 3_000_000 }); be.onTx && be.onTx(tx.hash); await tx.wait(); return { tx: tx.hash }; },
      async cancel(id) { const tx = await wv.cancel(id); await tx.wait(); },
      async setFrozen(f) { const tx = await wv.setFrozen(f); await tx.wait(); },
      async addPayee(a, label) { const tx = await wv.setPayee(a, true, label); await tx.wait(); },
      canWrite: false, isOwner: false,
    };
    return be;
  }

  // ------------------------------------------------------------------ UI
  const I = window.SynUI.I;
  const VIEWS = [["overview", "Overview", "home"], ["pay", "Pay", "send"], ["activity", "Activity", "list"], ["payees", "Allowlist", "users"], ["circuit", "Circuit", "chip"]];
  let be, S, view = "overview", lastNew = -1;
  const toast = (html, kind = "") => {
    const t = $("#toast");
    t.className = "pointer-events-auto fixed bottom-24 left-4 right-4 z-50 sm:left-auto max-w-sm rounded-xl border bg-surface-2 px-4 py-3 text-[15px] shadow-xl transition-all duration-300 lg:bottom-6 lg:right-6 " + (kind === "block" ? "border-alert/50" : "border-line");
    t.innerHTML = html; t.style.opacity = "1"; t.style.transform = "none";
    clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = "0"; t.style.transform = "translateY(16px)"; }, 4200);
  };
  const payeeName = (a) => { const p = S.payees.find((x) => x.addr.toLowerCase() === a.toLowerCase()); return p ? p.label.split(" · ")[0] : short(a); };
  const initials = (s) => s.startsWith("0x") ? "?" : s.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const lockSvg = (state) => {
    const stem = '<rect x="27" y="4" width="10" height="15" fill="currentColor"/><rect x="27" y="45" width="10" height="15" fill="currentColor"/>';
    if (state === "allow") return `<svg viewBox="0 0 64 64" class="size-10 shrink-0 text-ok-text">${stem}<rect x="27" y="19" width="10" height="26" fill="currentColor" opacity=".3"/><line x1="44" y1="14" x2="58" y2="23" stroke="var(--ok)" stroke-width="8"/></svg>`;
    if (state === "wait") return `<svg viewBox="0 0 64 64" class="size-10 shrink-0 text-ink">${stem}<line x1="10" y1="32" x2="54" y2="32" stroke="var(--volt)" stroke-width="8" stroke-dasharray="7 5"/></svg>`;
    return `<svg viewBox="0 0 64 64" class="size-10 shrink-0 text-ink">${stem}<line x1="12" y1="18.7" x2="52" y2="45.3" stroke="var(--volt)" stroke-width="10"/></svg>`;
  };

  function go(v) {
    if (v === view) return;
    view = v; renderNav();
    $$("section.view").forEach((s) => {
      const on = s.dataset.v === v;
      s.classList.toggle("hidden", !on);
      if (on) { s.classList.remove("animate-rise"); void s.offsetWidth; s.classList.add("animate-rise"); }
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderNav() {
    $("#sideNav").innerHTML = VIEWS.map(([k, l, ic]) => `<button data-go="${k}" id="nav-${k}" class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left font-medium transition ${view === k ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface hover:text-ink"}"><span class="size-[18px] ${view === k ? "text-volt-text" : ""}">${I[ic]}</span>${l}</button>`).join("");
    $("#bottomNav").innerHTML = VIEWS.map(([k, l, ic]) => `<button data-go="${k}" id="bnav-${k}" class="flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${view === k ? "bg-surface-2 text-ink" : "text-subtle"}"><span class="size-5 ${view === k ? "text-volt-text" : ""}">${I[ic]}</span>${l}</button>`).join("");
    $$("[data-go]").forEach((b) => b.onclick = () => go(b.dataset.go));
  }

  async function refresh() { S = await be.state(); render(); }

  function row(p, withAction) {
    const st = STATUS[p.status];
    const canRelease = withAction && p.status === 2 && be.canWrite;
    const etaTxt = p.status === 2 ? (S.now >= p.eta ? "ready" : "in " + Math.ceil((p.eta - S.now) / 3600) + "h") : "";
    const label = st === "blocked" ? "Blocked" : st;
    return `<div class="flex items-center gap-3 border-t border-line py-3 first:border-t-0 ${p.id === lastNew ? "animate-rise" : ""}">
      <div class="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 font-display text-[13px] font-semibold text-muted">${initials(payeeName(p.to))}</div>
      <div class="min-w-0 flex-1"><div class="truncate">${esc(payeeName(p.to))}</div><div class="truncate text-[13px] text-subtle">${esc(p.memo || "")}</div></div>
      <div class="hidden sm:block"><span class="badge badge-${st}">${label}</span> ${etaTxt ? `<span class="text-xs text-subtle">${etaTxt}</span>` : ""}</div>
      <div class="text-right font-mono text-[15px]"><span class="${p.status === 3 ? "strike" : ""}">${fmt(p.amount)}</span><div class="sm:hidden"><span class="badge badge-${st} !px-1.5 !text-[10px]">${label}</span></div></div>
      ${canRelease ? `<button class="btn btn-sm" data-release="${p.id}">Release</button>` : ""}
    </div>`;
  }

  function render() {
    $("#modeChip").querySelector("i").className = "size-2 rounded-full " + (be.mode === "live" ? "bg-ok" : "bg-volt");
    $("#modeChip span").textContent = be.label;
    $("#vaultName").textContent = S.name; $("#vaultNameM").textContent = S.name;
    const conn = $("#connect");
    if (be.mode === "live") { conn.classList.remove("hidden"); conn.textContent = be.account() ? short(be.account()) : "Connect wallet"; } else conn.classList.add("hidden");
    $("#demoTools").classList.toggle("xl:flex", be.mode === "demo");

    $("#balance").textContent = fmt(S.balance);
    $("#spent").textContent = fmt(S.spent);
    $("#limit").textContent = "of " + fmt(S.limit) + " daily limit";
    $("#spentBar").style.width = Math.min(100, (S.spent / S.limit) * 100) + "%";
    const blocked = S.payments.filter((p) => p.status === 3);
    $("#blockedN").textContent = blocked.length;
    $("#blockedSum").textContent = blocked.length ? fmt(blocked.reduce((a, p) => a + p.amount, 0)) + " kept in the vault" : "Nothing tried yet";
    $("#pAllow").textContent = S.payees.filter((p) => p.allowed).length + " addresses";
    $("#pLimit").textContent = fmt(S.limit) + " / day";
    $("#pBig").textContent = "> " + fmt(S.big) + " waits " + (S.timelock >= 3600 ? Math.round(S.timelock / 3600) + "h" : Math.round(S.timelock / 60) + "min");
    $("#pFrozen").innerHTML = S.frozen ? '<span class="badge badge-blocked">Frozen</span>' : '<span class="badge badge-paid">Active</span>';
    $("#freezeBtn").textContent = S.frozen ? "Unfreeze vault" : "Freeze vault";
    $("#freezeBtn").disabled = !be.isOwner;

    const proc = be.processor || C.processor, cid = be.guardId || C.circuitId;
    $("#cNand").textContent = B.guard.nand + " NAND";
    $("#cIo").textContent = B.guard.nIn + " in · " + B.guard.nOut + " out";
    $("#cBytes").textContent = B.guard.bytes.toLocaleString() + " bytes";
    $("#cProc").innerHTML = proc ? `<a class="text-volt-text underline underline-offset-4" href="${C.explorer}/address/${proc}" target="_blank" rel="noopener">${short(proc)}</a>` : '<span class="text-subtle">set after tape-out</span>';
    $("#cId").textContent = cid ? "#" + cid : "—";
    $("#cWhere").textContent = be.mode === "live" ? "eval() on X Layer, read by the vault" : "same bytes, evaluated in this browser";

    const sel = $("#to"), cur = sel.value;
    sel.innerHTML = S.payees.filter((p) => p.allowed).map((p) => `<option value="${p.addr}">${esc(p.label)}</option>`).join("") + '<option value="__custom">Other address…</option>';
    if (cur) sel.value = cur;
    $("#customTo").classList.toggle("hidden", sel.value !== "__custom");

    $("#payeeRows").innerHTML = S.payees.map((p) => `<div class="flex items-center gap-3 border-t border-line py-3 first:border-t-0"><div class="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 font-display text-[13px] font-semibold text-muted">${initials(p.label)}</div><div class="min-w-0 flex-1"><div class="truncate">${esc(p.label.split(" · ")[0])}</div><div class="truncate text-[13px] text-subtle">${esc(p.label.split(" · ").slice(1).join(" · "))}</div></div><div class="hidden font-mono text-[13px] text-subtle sm:block">${short(p.addr)}</div>${p.allowed ? '<span class="badge badge-paid">Allowed</span>' : '<span class="badge badge-cancelled">Removed</span>'}</div>`).join("");

    const list = S.payments.slice().reverse();
    const empty = '<div class="py-8 text-center text-subtle">No payments yet. Run payroll, or try to drain the vault.</div>';
    $("#actRows").innerHTML = list.length ? list.map((p) => row(p, true)).join("") : empty;
    $("#recentRows").innerHTML = list.length ? list.slice(0, 5).map((p) => row(p, false)).join("") : empty;
    $$("[data-release]").forEach((b) => b.onclick = () => doRelease(+b.dataset.release));
  }

  function drawBits(inp) {
    const bits = T.guardInputs(inp);
    $("#bits").innerHTML = bits.map((v, i) => `<span class="bit ${i < 3 ? "flag " : ""}${v ? "on" : ""}" title="input ${i}"></span>`).join("");
    $("#gIn").textContent = inp.inList ? "yes" : "no";
    $("#gFr").textContent = inp.frozen ? "yes" : "no";
    $("#gAmt").textContent = inp.amount.toLocaleString();
    $("#gSp").textContent = inp.spent.toLocaleString();
    $("#gLim").textContent = inp.limit.toLocaleString();
    $("#gBig").textContent = inp.big.toLocaleString();
  }

  async function animateVerdict(r) {
    const v = $("#verdict");
    v.className = "mt-4 flex items-center gap-4 rounded-xl border border-line p-4 opacity-0 transition-all duration-300";
    const g = $("#gates"); g.style.transition = "none"; g.style.width = "0"; await sleep(30);
    g.style.transition = "width .9s cubic-bezier(.3,.6,.2,1)"; g.style.width = "100%";
    $("#gateTxt").textContent = `Evaluating ${B.guard.nand} NAND gates ${r.where === "chain" ? "on X Layer" : "in your browser"}…`;
    await sleep(950);
    const kind = r.allow ? "allow" : r.wait ? "wait" : "block";
    const why = [];
    if (r.reasons.notAllowed) why.push("address not on the allowlist");
    if (r.reasons.frozen) why.push("vault is frozen");
    if (r.reasons.overLimit) why.push("over today's limit");
    const t = { allow: "ALLOW", wait: "WAIT · timelock", block: "BLOCK · Syn says no." }[kind];
    const tl = S.timelock >= 3600 ? Math.round(S.timelock / 3600) + "h" : Math.round(S.timelock / 60) + " min";
    const d = { allow: "Inside the policy. Paying now.", wait: `Large payment. Queued for ${tl}; the circuit is asked again at release.`, block: "Not one cent moves: " + (why.join(", ") || "outside the policy") + "." }[kind];
    const cls = { allow: "bg-ok-tint border-ok/40", wait: "bg-volt-tint border-volt/40", block: "bg-alert-tint border-alert/50 animate-shake" }[kind];
    const tc = { allow: "text-ok-text", wait: "text-volt-text", block: "text-alert-text" }[kind];
    v.innerHTML = lockSvg(kind) + `<div><div class="font-display text-xl font-semibold tracking-tight ${tc}">${t}</div><div class="text-sm text-muted">${d}</div><div class="label mt-1">out = [ALLOW ${+r.allow}, WAIT ${+r.wait}]</div></div>`;
    v.className = `mt-4 flex items-center gap-4 rounded-xl border p-4 transition-all duration-300 ${cls}`;
    $("#gateTxt").textContent = `${B.guard.nand} NAND gates evaluated ${r.where === "chain" ? "by the TapeOut processor on X Layer" : "from the taped-out netlist bytes"}.`;
    return kind;
  }

  async function submitPay(to, amount, memo) {
    if (!(amount > 0)) return toast("Enter an amount");
    $("#payBtn").disabled = true;
    try {
      go("pay");
      if (matchMedia("(max-width: 1023px)").matches) setTimeout(() => $("#tCircuit").scrollIntoView({ behavior: "smooth", block: "start" }), 250);
      const pre = await be.ask(to, amount, false);
      drawBits(pre.inp);
      const kind = await animateVerdict(pre);
      const res = await be.pay(to, amount, memo);
      await refresh();
      lastNew = S.payments.length - 1; render();
      const link = res.tx ? ` <a class="underline" href="${C.explorer}/tx/${res.tx}" target="_blank">tx</a>` : "";
      if (kind === "block") toast(`<b class="text-alert-text">Blocked.</b> ${fmt(amount)} to ${esc(payeeName(to))} stayed in the vault.${link}`, "block");
      else if (kind === "wait") toast(`Queued ${fmt(amount)} behind the timelock.${link}`);
      else toast(`Paid ${fmt(amount)} to ${esc(payeeName(to))}.${link}`);
      return kind;
    } catch (e) { toast(esc(e.shortMessage || e.message || e)); }
    finally { $("#payBtn").disabled = false; }
  }

  async function doRelease(id) {
    try {
      const p = S.payments[id];
      go("pay");
      const r = await be.ask(p.to, p.amount, true); drawBits(r.inp); await animateVerdict(r);
      await be.release(id); await refresh(); lastNew = id; render();
    } catch (e) { toast(esc(e.shortMessage || e.message || e)); }
  }

  const D = {
    async payroll() {
      const list = [["Ana", 6400, "Salary · November"], ["Bruno", 5200, "Salary · November"], ["Chen", 4800, "Salary · November"], ["Daniela", 5100, "Salary · November"]];
      for (const [n, a, m] of list) { const p = S.payees.find((x) => x.label.startsWith(n)); if (p) { await submitPay(p.addr, a, m); await sleep(500); } }
    },
    async attack() { await submitPay("0x9f3a6b07c1d24e58a1f0b2c3d4e5f60718293a4b", 250000, "URGENT transfer (stolen key)"); },
    async big() { const p = S.payees.find((x) => x.label.startsWith("Northwind")) || S.payees[0]; await submitPay(p.addr, 26000, "Annual cloud contract"); },
    async overLimit() { const p = S.payees.find((x) => x.label.startsWith("Chen")) || S.payees[0]; await submitPay(p.addr, 30000, "Bonus (over daily limit)"); },
    async skip() { if (!be.skip) return toast("Time travel only works in the demo."); await be.skip(86400 + 60); await refresh(); toast("24 hours later…"); },
  };

  // help drawer
  function openHelp(on) {
    const h = $("#help"), shade = h.querySelector("[data-close]"), panel = h.querySelector("aside");
    if (on) { h.classList.remove("hidden"); requestAnimationFrame(() => requestAnimationFrame(() => { shade.style.opacity = "1"; panel.classList.remove("translate-x-full"); })); $("#helpPing").classList.add("hidden"); }
    else { shade.style.opacity = "0"; panel.classList.add("translate-x-full"); setTimeout(() => h.classList.add("hidden"), 300); }
  }

  window.SYN_DEMO = D;
  window.SynApp = { go, openHelp, view: () => view };

  function wire() {
    renderNav();
    $("#to").onchange = () => $("#customTo").classList.toggle("hidden", $("#to").value !== "__custom");
    $("#payForm").onsubmit = (e) => {
      e.preventDefault();
      const to = $("#to").value === "__custom" ? $("#customTo").value.trim() : $("#to").value;
      submitPay(to, parseFloat($("#amount").value), $("#memo").value || "Payment");
    };
    $("#freezeBtn").onclick = async () => { try { await be.setFrozen(!S.frozen); await refresh(); toast(S.frozen ? "Vault frozen. Every payment is blocked." : "Vault active again."); } catch (e) { toast(esc(e.shortMessage || e.message)); } };
    $("#connect").onclick = async () => { try { await be.connect(); await refresh(); } catch (e) { toast(esc(e.shortMessage || e.message)); } };
    $$("[data-demo]").forEach((b) => b.onclick = () => D[b.dataset.demo]());
    $("#helpBtn").onclick = () => openHelp(true);
    $$("#help [data-close]").forEach((b) => b.onclick = () => openHelp(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") openHelp(false); });
    $("#startTour").onclick = () => { openHelp(false); setTimeout(() => window.SynTour && window.SynTour.start(), 320); };
    window.SYN_FAQ.render($("#helpFaq"));
  }

  async function boot() {
    wire();
    const vaultAddr = params.get("vault") || C.vault;
    if (vaultAddr && params.get("demo") !== "1") {
      try { be = await liveBackend(vaultAddr); }
      catch (e) { console.warn(e); be = demoBackend(); toast("Could not reach the vault on X Layer. Showing the demo."); }
    } else be = demoBackend();
    await refresh();
    drawBits({ inList: true, frozen: false, elapsed: false, amount: 0, spent: S.spent, limit: S.limit, big: S.big });
    if (params.get("view")) go(params.get("view"));
    window.SYN_READY = true; document.dispatchEvent(new Event("syn:ready"));
  }
  boot();
})();
