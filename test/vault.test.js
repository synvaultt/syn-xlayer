const { expect } = require("chai");
const { ethers } = require("hardhat");
const guard = require("../circuit/syn_guard.json");

const USD = (n) => ethers.parseUnits(String(n), 6);
const S = { None: 0n, Paid: 1n, Queued: 2n, Blocked: 3n, Cancelled: 4n };

async function setup() {
  const [owner, ops, ana, bruno, hacker] = await ethers.getSigners();
  const circuits = await (await ethers.getContractFactory("MockCircuits")).deploy();
  await circuits.tapeout(guard.netlist, guard.nIn, guard.nOut);
  const usd = await (await ethers.getContractFactory("SynDemoUSD")).deploy();
  const vault = await (await ethers.getContractFactory("SynVault")).deploy(
    "Acme", await usd.getAddress(), await circuits.getAddress(), 1, 50_000, 20_000, 24 * 3600
  );
  await usd.faucet(await vault.getAddress(), USD(300_000));
  await vault.setOperator(ops.address, true);
  await vault.setPayee(ana.address, true, "Ana · Lisboa");
  await vault.setPayee(bruno.address, true, "Bruno · São Paulo");
  return { owner, ops, ana, bruno, hacker, circuits, usd, vault };
}

async function last(vault) {
  const n = await vault.paymentCount();
  return vault.payments(n - 1n);
}

describe("Syn Guard circuit on a TAP-02 evaluator", () => {
  it("matches the policy on boundary vectors", async () => {
    const { circuits, vault } = await setup();
    const cases = [
      // inList frozen elapsed amount spent limit big   allow wait
      [1, 0, 0, 100, 0, 50000, 20000, 1, 0],
      [0, 0, 0, 100, 0, 50000, 20000, 0, 0],
      [1, 1, 0, 100, 0, 50000, 20000, 0, 0],
      [1, 0, 0, 30000, 0, 50000, 20000, 0, 1],
      [1, 0, 1, 30000, 0, 50000, 20000, 1, 0],
      [1, 0, 0, 20000, 30000, 50000, 20000, 1, 0],
      [1, 0, 0, 20001, 30000, 50000, 20000, 0, 0],
      [1, 0, 0, 65535, 65535, 65535, 65535, 0, 0],
    ];
    for (const [l, f, e, a, s, lim, big, wa, ww] of cases) {
      const out = await circuits.eval(1, await vault.packInputs(!!l, !!f, !!e, a, s, lim, big));
      const o = parseInt(out.slice(2, 4), 16);
      expect([o & 1, (o >> 1) & 1]).to.deep.equal([wa, ww]);
    }
  });
});

describe("SynVault", () => {
  it("pays an allowlisted employee", async () => {
    const { ops, ana, usd, vault } = await setup();
    await vault.connect(ops).pay(ana.address, USD(4200), "Salário novembro");
    expect(await usd.balanceOf(ana.address)).to.equal(USD(4200));
    expect((await last(vault)).status).to.equal(S.Paid);
    expect(await vault.spentNow()).to.equal(4200n);
  });

  it("says no to a stolen operator key draining to a new address", async () => {
    const { ops, hacker, usd, vault } = await setup();
    await expect(vault.connect(ops).pay(hacker.address, USD(250_000), "urgent"))
      .to.emit(vault, "Blocked");
    expect(await usd.balanceOf(hacker.address)).to.equal(0n);
    expect((await last(vault)).status).to.equal(S.Blocked);
    expect(await vault.reasons(hacker.address, USD(250_000))).to.equal(5n);
  });

  it("says no above the daily limit, even to an allowlisted payee", async () => {
    const { ops, ana, bruno, usd, vault } = await setup();
    await vault.connect(ops).pay(ana.address, USD(19_000), "a");
    await vault.connect(ops).pay(bruno.address, USD(19_000), "b");
    await vault.connect(ops).pay(ana.address, USD(12_001), "c");
    expect((await last(vault)).status).to.equal(S.Blocked);
    await vault.connect(ops).pay(ana.address, USD(12_000), "d");
    expect((await last(vault)).status).to.equal(S.Paid);
    expect(await usd.balanceOf(ana.address)).to.equal(USD(31_000));
  });

  it("queues big payments behind the timelock, then releases them", async () => {
    const { ops, bruno, usd, vault } = await setup();
    await vault.connect(ops).pay(bruno.address, USD(30_000), "Fornecedor");
    expect((await last(vault)).status).to.equal(S.Queued);
    await expect(vault.connect(ops).release(0)).to.be.revertedWithCustomError(vault, "TooEarly");
    await ethers.provider.send("evm_increaseTime", [24 * 3600 + 1]);
    await ethers.provider.send("evm_mine", []);
    await vault.connect(ops).release(0);
    expect((await vault.payments(0)).status).to.equal(S.Paid);
    expect(await usd.balanceOf(bruno.address)).to.equal(USD(30_000));
  });

  it("re-checks a queued payment at release (freeze wins)", async () => {
    const { ops, bruno, vault } = await setup();
    await vault.connect(ops).pay(bruno.address, USD(30_000), "Fornecedor");
    await vault.setFrozen(true);
    await ethers.provider.send("evm_increaseTime", [24 * 3600 + 1]);
    await vault.connect(ops).release(0);
    expect((await vault.payments(0)).status).to.equal(S.Blocked);
  });

  it("only the owner changes rules; only operators pay", async () => {
    const { hacker, ana, vault } = await setup();
    await expect(vault.connect(hacker).setPayee(hacker.address, true, "x")).to.be.revertedWithCustomError(vault, "NotOwner");
    await expect(vault.connect(hacker).pay(ana.address, 1, "x")).to.be.revertedWithCustomError(vault, "NotOperator");
  });

  it("resets the daily spend on a new day", async () => {
    const { ops, ana, vault } = await setup();
    await vault.connect(ops).pay(ana.address, USD(19_000), "a");
    await vault.connect(ops).pay(ana.address, USD(19_000), "b");
    await vault.connect(ops).pay(ana.address, USD(19_000), "c");
    expect((await last(vault)).status).to.equal(S.Blocked);
    await ethers.provider.send("evm_increaseTime", [24 * 3600]);
    await vault.connect(ops).pay(ana.address, USD(19_000), "d");
    expect((await last(vault)).status).to.equal(S.Paid);
  });

  it("refuses a processor circuit that is not a Syn Guard", async () => {
    const { circuits, usd } = await setup();
    await circuits.tapeout("0x00000000000001", 1, 1);
    await expect((await ethers.getContractFactory("SynVault")).deploy("x", await usd.getAddress(), await circuits.getAddress(), 2, 1, 1, 1))
      .to.be.revertedWith("not a Syn Guard circuit");
  });

  it("reports gas for a payment", async () => {
    const { ops, ana, vault } = await setup();
    const tx = await vault.connect(ops).pay(ana.address, USD(100), "gas");
    const r = await tx.wait();
    console.log("      pay() gas incl. circuit eval:", r.gasUsed.toString());
  });
});
