// Local only: deploys the mock TapeOut factory to a hardhat node (chainId 196) for setup.html tests.
const { ethers } = require("hardhat");
(async () => {
  const f = await (await ethers.getContractFactory("MockFactory")).deploy();
  console.log(await f.getAddress());
})();
