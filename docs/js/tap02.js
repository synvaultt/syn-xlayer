// TAP-02 evaluator (NAND / LATCH-free subset) — runs the exact Syn Guard netlist bytes in the browser.
(function (root) {
  function hexToBytes(h) { h = h.replace(/^0x/, ""); const b = new Uint8Array(h.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16); return b; }
  function evalNetlist(nl, nIn, nOut, inputBits) {
    const n = nl.length / 7, S = 2 + nIn + n, s = new Uint8Array(S);
    s[1] = 1;
    for (let i = 0; i < nIn; i++) s[2 + i] = inputBits[i] ? 1 : 0;
    let k = 2 + nIn;
    for (let p = 0; p < nl.length; p += 7) {
      if (nl[p] !== 0) throw new Error("only NAND supported here");
      const a = (nl[p + 1] << 16) | (nl[p + 2] << 8) | nl[p + 3], b = (nl[p + 4] << 16) | (nl[p + 5] << 8) | nl[p + 6];
      if (a >= k || b >= k) throw new Error("NAND: future signal");
      s[k++] = s[a] & s[b] ? 0 : 1;
    }
    return { outputs: Array.from(s.slice(S - nOut)), signals: s };
  }
  function guardInputs(o) {
    const bits = [o.inList ? 1 : 0, o.frozen ? 1 : 0, o.elapsed ? 1 : 0];
    for (const v of [o.amount, o.spent, o.limit, o.big]) { const x = Math.max(0, Math.min(65535, v | 0)); for (let i = 0; i < 16; i++) bits.push((x >> i) & 1); }
    return bits;
  }
  function packBits(bits) { const b = new Uint8Array(Math.ceil(bits.length / 8)); bits.forEach((v, i) => { if (v) b[i >> 3] |= 1 << (i & 7); }); return b; }
  root.TAP02 = { hexToBytes, evalNetlist, guardInputs, packBits };
  if (typeof module !== "undefined") module.exports = root.TAP02;
})(typeof window !== "undefined" ? window : globalThis);
