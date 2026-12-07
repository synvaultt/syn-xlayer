/* FAQ — shared by the landing page, the docs and the app's help panel. */
(() => {
  const Q = [
    ["What is Syn?", "A treasury for companies that pay people and suppliers in stablecoins. The money sits in a vault on X Layer. The vault only pays when a public circuit, Syn Guard, answers ALLOW."],
    ["What happens if someone steals our finance key?", "The operator key can only ask for payments. If it tries to pay an address that is not on the allowlist, or more than the daily limit, the circuit answers BLOCK. Nothing moves, and the attempt is recorded on chain with who tried."],
    ["What is the circuit, exactly?", "395 NAND gates taped out on TapeOut, on X Layer. It takes 67 bits: allowlisted, frozen, timelock elapsed, the amount, what was paid today, the daily limit and the timelock threshold. It returns two bits, ALLOW and WAIT. Both zero means BLOCK."],
    ["Why a circuit and not normal contract code?", "The policy becomes a public object. Anyone can read the netlist on chain and re-run it with eval(). Many vaults share the same audited circuit instead of copying code, and the same bytes run in the browser, in tests and on chain."],
    ["Who can change the rules?", "Only the owner, which should be a multisig. The operator key that runs payroll cannot add payees, raise limits or unfreeze the vault."],
    ["What is the timelock for?", "Payments above the threshold (for example $20,000) wait before they can be released. The owner has a window to cancel, and the circuit is asked again at release, so a freeze in the meantime still wins."],
    ["Does it work with USDT or USDC?", "Yes, any ERC-20 with 6 decimals. The demo uses sUSD, a free test stablecoin with a faucet, so anyone can try a vault without real money."],
    ["How much does a payment cost?", "Evaluating the circuit costs about 0.9M gas. On X Layer that is a fraction of a cent, and it is what you pay for a policy anyone can verify."],
    ["Is it audited?", "Not yet. This is a hackathon build: use the demo stablecoin, not real funds. The code is open source under MIT."],
    ["How do I start?", "Open the app: it starts in demo mode, with the real circuit running in your browser. To get your own vault, open Deploy, connect a wallet on X Layer and sign seven steps."],
  ];
  function render(el, n = Q.length) {
    el.innerHTML = Q.slice(0, n).map(([q, a], i) => `
      <details class="group px-5 sm:px-6" ${i === 0 ? "open" : ""}>
        <summary class="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium text-[17px] [&::-webkit-details-marker]:hidden">
          <span>${q}</span>
          <span class="grid size-8 shrink-0 place-items-center rounded-full border border-line text-subtle transition-transform duration-300 group-open:rotate-45 group-open:bg-volt group-open:text-graphite group-open:border-volt"><svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>
        </summary>
        <p class="pb-5 pr-10 leading-relaxed text-muted group-open:animate-rise">${a}</p>
      </details>`).join("");
  }
  window.SYN_FAQ = { Q, render };
})();
