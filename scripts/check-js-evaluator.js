// Cross-check the browser evaluator against the policy on random vectors.
const T = require("../docs/js/tap02.js");
const g = require("../circuit/syn_guard.json");
const nl = T.hexToBytes(g.netlist);
let n = 0;
for (let i = 0; i < 20000; i++) {
  const r = () => Math.random() < 0.3 ? [0, 1, 65535, 50000, 20000][Math.floor(Math.random() * 5)] : Math.floor(Math.random() * 65536);
  const o = { inList: Math.random() < .5, frozen: Math.random() < .5, elapsed: Math.random() < .5, amount: r(), spent: r(), limit: r(), big: r() };
  const ok = o.inList && !o.frozen && o.amount + o.spent <= o.limit;
  const want = [+(ok && (o.amount <= o.big || o.elapsed)), +(ok && o.amount > o.big && !o.elapsed)];
  const got = T.evalNetlist(nl, g.nIn, g.nOut, T.guardInputs(o)).outputs;
  if (got[0] !== want[0] || got[1] !== want[1]) throw new Error("mismatch " + JSON.stringify(o));
  n++;
}
console.log("browser evaluator OK on", n, "vectors");
