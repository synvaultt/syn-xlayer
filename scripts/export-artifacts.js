// Writes ABI + bytecode + circuit into docs/js/build.js for the static app (GitHub Pages).
const fs = require("fs"), path = require("path");
const art = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, `../artifacts/contracts/${n}.sol/${n}.json`)));
const guard = JSON.parse(fs.readFileSync(path.join(__dirname, "../circuit/syn_guard.json")));
const out = {
  guard: { netlist: guard.netlist, nIn: guard.nIn, nOut: guard.nOut, nand: guard.nand, bytes: guard.bytes },
  SynVault: { abi: art("SynVault").abi, bytecode: art("SynVault").bytecode },
  SynDemoUSD: { abi: art("SynDemoUSD").abi, bytecode: art("SynDemoUSD").bytecode },
};
fs.writeFileSync(path.join(__dirname, "../docs/js/build.js"), "window.SYN_BUILD = " + JSON.stringify(out) + ";\n");
console.log("docs/js/build.js written", (JSON.stringify(out).length / 1024).toFixed(1) + " KB");
