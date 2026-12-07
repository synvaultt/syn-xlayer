# Syn · the vault that says no

**Hackers ask. Syn says no.**

Syn is a treasury for companies that pay global teams in stablecoins. Its spend policy is not a promise in a backend and not `if` statements in a contract. It is a **NAND circuit taped out on TapeOut, on X Layer**. The vault packs every payment into 67 bits, asks the circuit through `eval()`, and only moves money when the circuit answers **ALLOW**.

So when a finance laptop gets phished and the operator key tries to send $250,000 to a fresh address, the circuit answers **BLOCK** and not one cent moves. The attempt stays on chain as evidence.

Built for **X Layer TapeOut Accelerate (Build X Hackathon)**.

| | |
|---|---|
| Site | `https://synvaultt.github.io/syn-xlayer/` |
| App | `https://synvaultt.github.io/syn-xlayer/app.html` |
| Docs | `https://synvaultt.github.io/syn-xlayer/docs.html` |
| Deploy your own vault | `https://synvaultt.github.io/syn-xlayer/setup.html` |
| Network | X Layer mainnet (chain id 196) |
| TapeOut processor | `<processor address>` · **Syn Guard** circuit id `<id>` |
| SynVault | `<vault address>` |
| Demo video | `<link>` |

---

## The problem

Companies that pay contractors in USDC/USDT run payroll from a hot wallet. One stolen key drains everything, and most "policy" tools are off-chain dashboards that the attacker simply skips. Multisigs help, but nobody signs payroll for 40 people every two weeks with three signatures.

## How Syn works

```
operator key ──pay(to, amount)──▶ SynVault ──eval(id, 67 bits)──▶ TapeOut processor (X Layer)
                                     ▲                                  │  Syn Guard · 395 NAND
                                     └──────── ALLOW / WAIT / BLOCK ◀───┘
```

* **Owner** (the company, ideally a multisig) sets the rules: allowlist, daily limit, timelock threshold, freeze.
* **Operator** (the finance hot key) sends payments. It cannot change the rules.
* **Syn Guard** decides. The vault only executes what the circuit allows:

```
over  = amount + paid_today > daily_limit
large = amount > timelock_threshold
ok    = on_allowlist AND NOT frozen AND NOT over

ALLOW = ok AND (NOT large OR timelock_elapsed)
WAIT  = ok AND large AND NOT timelock_elapsed     → queued, re-checked at release
BLOCK = neither                                    → recorded on chain, no transfer
```

| Situation | Circuit | Result |
|---|---|---|
| Payroll to an allowlisted employee | ALLOW | paid |
| $26k supplier invoice (threshold $20k) | WAIT | queued for the timelock, circuit asked again on release |
| Stolen key → new address, $250k | BLOCK | nothing moves, `Blocked` event |
| Over the daily limit, even to a known payee | BLOCK | nothing moves |
| Vault frozen by the owner | BLOCK | everything stops, queued payments too |

### Why a circuit and not a contract `require`?

* **The policy is a public object.** Anyone can read the netlist with `netlist(id)`, re-run it with `eval()`, and check that the vault is guarded by exactly these 395 gates. Auditors, investors and the company's accountant check the same bytes.
* **One policy, many vaults.** Every Syn vault points at the same taped-out circuit. The rules are composable hardware rather than copy-pasted code.
* **Verifiable end to end.** The same netlist bytes run in the browser (TAP-02 evaluator), in the test suite (Solidity evaluator), in Python (TAP-02 reference implementation) and on chain.

## What's in this repo

```
circuit/
  build_guard.py        generates the Syn Guard netlist (TAP-02), checks ~100k vectors against the policy
  syn_guard.hex/.json   the netlist that gets taped out: 395 NAND, 67 in, 2 out, 2,765 bytes
  tap02_reference.py    TapeOut's TAP-02 reference implementation (MIT), used as the oracle
contracts/
  SynVault.sol          the vault: pays only on ALLOW, queues on WAIT, records BLOCK
  SynDemoUSD.sol        sUSD, a faucet stablecoin so anyone can try a vault without real money
  ISynCircuits.sol      the TAP-02 processor interface (eval, circuitInfo)
  test/                 MockCircuits: a Solidity TAP-02 evaluator that runs the real netlist bytes
test/vault.test.js      10 tests: payroll, stolen key, daily limit, timelock, freeze, roles, day roll-over
docs/                   the site (GitHub Pages, Tailwind): index.html (landing), app.html (vault UI,
                        guided tour, light/dark), docs.html (documentation), setup.html (deploy wizard)
  js/tap02.js           in-browser TAP-02 evaluator for the demo mode
src/tailwind.css        design tokens (Oliva Volt, light + dark) → npm run css
scripts/                artifact export, evaluator cross-check, local end-to-end helpers
```

## Run it

```sh
npm install
python3 circuit/build_guard.py      # rebuild + verify the circuit
npx hardhat test                    # 10 passing
node scripts/check-js-evaluator.js  # browser evaluator == policy
npm run build                       # compile + export docs/js/build.js + Tailwind CSS
python3 -m http.server -d docs 8000 # open http://localhost:8000
```

The app opens in **demo mode** (the same netlist evaluated in your browser). With `?vault=0x…`, or `vault` set in `docs/js/config.js`, it reads a **live** vault on X Layer. Every verdict is then the TapeOut processor's `eval()`, and payments are real transactions.

## Deploy on X Layer

Open `setup.html`, connect OKX Wallet or MetaMask on X Layer, and click through seven steps. Each is simulated before you sign and checked after it lands:

1. `factory.createCPU("Syn Guard", "SYNG", …, price 0)`: our own TapeOut processor, free transistors.
2. `transistors.mint(0, 395)`: one NAND transistor per gate.
3. `circuits.tapeout(netlist, 67, 2)`: then `eval()` is checked against ALLOW/BLOCK vectors.
4. Deploy `SynDemoUSD` (or paste an existing stablecoin).
5. Deploy `SynVault(name, token, processor, circuitId, dailyLimit, threshold, timelock)`. The constructor refuses any circuit that isn't 67-in/2-out/stateless.
6. Fund the vault from the sUSD faucet.
7. `setPayees(...)`: the allowlist.

TapeOut factory on X Layer: `0x1f09DAeFA827f02CBb40967cc91b259763760761`.

## TapeOut features used

* **Processor factory** `createCPU`: Syn runs its own processor, "Syn Guard".
* **Transistor tokens** `mint`: the 395 NAND burned at tape-out.
* **Circuits** `tapeout`, `circuitInfo`, `netlist`, `eval`: the policy lives on chain and the vault calls `eval()` on every payment.
* **TAP-02**: netlist format, bit packing (LSB first) and evaluation semantics, implemented in Python, Solidity and JS, cross-checked.

## Business

* **Users:** startups, DAOs and agencies paying remote teams and suppliers in stablecoins, starting with LatAm and Asia companies already doing crypto payroll.
* **Why they pay:** a drained treasury ends the company. Syn makes theft structurally impossible for the hot key, without a multisig ceremony every payday.
* **Revenue:** SaaS per vault (from $99/month), plus 0.1% on payroll volume above a free tier. Later: a policy marketplace, where audited circuits for vesting, grants and AI-agent budgets earn their designers a fee per `eval`.
* **Go-to-market:** crypto payroll providers and accountants (they want the viewing and audit trail), X Layer and OKX ecosystem teams, and a template "drain-proof treasury" for hackathon and grant programs.

## Honest limitations

* Hackathon build, **unaudited**. Use sUSD, not real funds.
* The owner key can change the rules. In production it must be a multisig, and rule changes should go through their own timelock (roadmap).
* Policy values are 16-bit whole dollars (up to $65,535 per field); payments round **up**, so the circuit never under-counts. Wider circuits are a regeneration away (`W` in `build_guard.py`).
* `eval()` costs ~0.9M gas per payment on X Layer (395 gates). That is cheap on X Layer, and it is the price of a policy anyone can verify.
* Private payroll (viewing keys for the accountant) and a Pix off-ramp are on the Syn roadmap. They are not part of this X Layer build.

## License

MIT. `circuit/tap02_reference.py` is TapeOut's TAP-02 reference implementation (MIT).
