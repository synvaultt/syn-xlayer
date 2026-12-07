"""Syn Guard: the spend policy of a Syn vault as a TapeOut NAND circuit (TAP-02).

Inputs (LSB-first, input i = signal 2+i):
  0      in_list      destination is on the vault allowlist
  1      frozen       vault is frozen by its owner
  2      elapsed      a queued payment has waited out the timelock
  3..18  amount[16]   payment, in policy units
  19..34 spent[16]    already paid today, in policy units
  35..50 limit[16]    daily limit, in policy units
  51..66 big[16]      timelock threshold, in policy units
Outputs (last 2 signals):
  out0 ALLOW  pay now
  out1 WAIT   allowed only after the timelock
  both 0  ->  BLOCK

  over  = amount + spent > limit
  large = amount > big
  ok    = in_list AND NOT frozen AND NOT over
  ALLOW = ok AND (NOT large OR elapsed)
  WAIT  = ok AND large AND NOT elapsed
"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
import tap02_reference as ref

W = 16
N_IN = 3 + 4 * W
N_OUT = 2
ZERO, ONE = 0, 1


class B:
    def __init__(s, n_in):
        s.n_in = n_in; s.els = []; s.next = 2 + n_in
    def inp(s, i): return 2 + i
    def nand(s, a, b):
        s.els.append(ref.Element(op=ref.NAND, ins=[a, b], first_out=s.next)); s.next += 1; return s.next - 1
    def NOT(s, a): return s.nand(a, a)
    def AND(s, a, b): return s.NOT(s.nand(a, b))
    def OR(s, a, b): return s.nand(s.NOT(a), s.NOT(b))
    def add(s, a, b, cin):
        """ripple adder; returns (sum bits, carry out)"""
        out = []; c = cin
        for x, y in zip(a, b):
            n1 = s.nand(x, y); n2 = s.nand(x, n1); n3 = s.nand(y, n1); t = s.nand(n2, n3)  # t = x^y
            m1 = s.nand(t, c); m2 = s.nand(t, m1); m3 = s.nand(c, m1); out.append(s.nand(m2, m3))  # t^c
            c = s.nand(n1, m1)  # (x&y)|(t&c)
        return out, c
    def geq(s, a, b):
        """carry of a + ~b + 1  ==  a >= b  (unsigned, equal widths); carry chain only"""
        c = ONE
        for x, y in zip(a, b):
            ny = s.NOT(y)
            n1 = s.nand(x, ny); n2 = s.nand(x, n1); n3 = s.nand(ny, n1); t = s.nand(n2, n3)
            c = s.nand(n1, s.nand(t, c))
        return c


def build():
    b = B(N_IN)
    in_list, frozen, elapsed = b.inp(0), b.inp(1), b.inp(2)
    amount = [b.inp(3 + i) for i in range(W)]
    spent = [b.inp(3 + W + i) for i in range(W)]
    limit = [b.inp(3 + 2 * W + i) for i in range(W)]
    big = [b.inp(3 + 3 * W + i) for i in range(W)]
    total, carry = b.add(amount, spent, ZERO)            # 17-bit total
    within = b.geq(limit + [ZERO], total + [carry])      # limit >= amount + spent
    small = b.geq(big, amount)                           # big >= amount
    ok = b.AND(b.AND(in_list, b.NOT(frozen)), within)
    allow = b.AND(ok, b.OR(small, elapsed))
    wait = b.AND(ok, b.AND(b.NOT(small), b.NOT(elapsed)))
    # outputs are the last two signals, in order ALLOW, WAIT
    na = b.nand(allow, ONE); nw = b.nand(wait, ONE)
    b.nand(na, ONE); b.nand(nw, ONE)
    return b


def policy(in_list, frozen, elapsed, amount, spent, limit, big):
    ok = in_list and not frozen and amount + spent <= limit
    allow = ok and (amount <= big or elapsed)
    wait = ok and amount > big and not elapsed
    return int(bool(allow)), int(bool(wait))


def bits(in_list, frozen, elapsed, amount, spent, limit, big):
    v = [in_list, frozen, elapsed]
    for x in (amount, spent, limit, big):
        v += [(x >> i) & 1 for i in range(W)]
    return v


if __name__ == "__main__":
    b = build()
    nl = ref.encode(b.els)
    c = ref.load(nl, N_IN, N_OUT)
    nand = len(b.els)
    rnd = random.Random(7)
    M = (1 << W) - 1
    edge = [0, 1, 2, M - 1, M, 1000, 5000, 25000]
    cases = 0
    def check(*a):
        global cases
        _, out = ref.beat(c, [], bits(*a))
        assert tuple(out) == policy(*a), (a, out, policy(*a))
        cases += 1
    for _ in range(60000):
        a = [rnd.randint(0, 1) for _ in range(3)] + [rnd.choice(edge) if rnd.random() < .4 else rnd.randint(0, M) for _ in range(4)]
        check(*a)
    for amt in edge:
        for sp in edge:
            for lim in edge:
                for big in edge:
                    for f in range(8):
                        check(f & 1, (f >> 1) & 1, (f >> 2) & 1, amt, sp, lim, big)
    # exact boundaries
    for _ in range(20000):
        lim = rnd.randint(0, M); amt = rnd.randint(0, M); sp = lim - amt + rnd.choice([-1, 0, 1])
        if 0 <= sp <= M: check(1, 0, 0, amt, sp, lim, rnd.choice([amt - 1, amt, amt + 1]) % (M + 1))
    out = dict(name="Syn Guard", tap="TAP-02", nIn=N_IN, nOut=N_OUT, nand=nand, bytes=len(nl),
               netlist="0x" + nl.hex(), inputs="in_list,frozen,elapsed,amount[16],spent[16],limit[16],big[16]",
               outputs="ALLOW,WAIT", vectorsChecked=cases)
    here = os.path.dirname(os.path.abspath(__file__))
    json.dump(out, open(os.path.join(here, "syn_guard.json"), "w"), indent=1)
    open(os.path.join(here, "syn_guard.hex"), "w").write(nl.hex())
    print(f"NAND={nand} bytes={len(nl)} nIn={N_IN} nOut={N_OUT} checked={cases}")
