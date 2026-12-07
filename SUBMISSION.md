# Build X / TapeOut Accelerate: submission answers

Copy these into the form. Replace the `< >` placeholders after deploying with `setup.html`.

**Project name:** Syn, the vault that says no

**One-liner:** A company treasury on X Layer whose spend policy is a NAND circuit taped out on TapeOut. A stolen key gets BLOCK.

**Product / service**
Syn is a treasury for companies that pay global teams and suppliers in stablecoins. The owner (a multisig) sets the rules: allowlist, daily limit, timelock above a threshold, freeze. The operator key that runs payroll can only *ask* to pay. Every request is packed into 67 bits and sent to **Syn Guard**, a 395-gate NAND circuit taped out on our own TapeOut processor on X Layer. The vault calls `eval()` and only moves money on ALLOW. WAIT queues the payment behind a timelock and re-checks it at release. BLOCK records the attempt on chain and moves nothing. The policy is a public object: anyone can read the netlist and re-run it.

**Target users and how we reach them**
Startups, DAOs and agencies that already pay remote contributors in USDT/USDC, starting with LatAm and Asia teams (our own network) and X Layer / OKX ecosystem projects. Channels: crypto-payroll providers and accountants (they need the audit trail), ecosystem grant programs (a "drain-proof treasury" template for grantees), and content around real treasury drains.

**Revenue model**
SaaS per vault (from $99/month), plus 0.1% of payroll volume above a free tier. Next: a policy marketplace where audited circuits (vesting, grant tranches, AI-agent budgets) earn their designers a fee per use.

**Why users pay and keep using it**
One stolen hot key can end a company. Syn makes theft by the hot key structurally impossible, without a three-signature ceremony every payday. It is used every pay cycle, the history of allowed and blocked payments becomes the company's audit log, and switching means re-doing the policy and the payee list.

**TapeOut ecosystem features used**
- Processor factory `createCPU`: our own processor, "Syn Guard" (SYNG), free transistors.
- Transistor `mint`: 395 NAND.
- `tapeout`, `circuitInfo`, `netlist`, `eval`: the policy circuit lives on chain, and `SynVault` calls `eval()` on every payment.
- TAP-02 netlist format and packing, implemented in Python (generator + oracle), Solidity (test evaluator) and JS (in-browser evaluator), cross-checked on more than 100k vectors.

**Processor contract address:** `<processor address>`
**Circuit ID:** `<id>`  (Syn Guard: 67 in / 2 out / 395 NAND / 2,765 bytes)
**SynVault:** `<vault address>` · **sUSD demo token:** `<token address>`

**Access link:** `https://synvaultt.github.io/syn-xlayer/` (site) · `…/app.html` (vault app) · `…/docs.html` (docs) · `…/setup.html` (deploy your own)
**Repository:** `https://github.com/synvaultt/syn-xlayer`
**Demo video:** `<link>` (2:06)

**New development during the event**
Everything on X Layer was built for this event: the Syn Guard circuit and its generator, our TapeOut processor and tape-out, the SynVault contract and tests, the in-browser TAP-02 evaluator, the landing page, the vault app (guided tour, light/dark, mobile), the docs and the 7-step deploy wizard. Only the Syn brand (name and logo) existed before.
