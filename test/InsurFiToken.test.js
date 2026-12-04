const assert = require("node:assert/strict");
const { ethers } = require("hardhat");

describe("InsurFiToken insurance accounting", function () {
  async function fixture() {
    const [owner, claimant, donor] = await ethers.getSigners();
    const pair = "0x0000000000000000000000000000000000001234";
    const wrappedNative = "0x0000000000000000000000000000000000005678";
    const Factory = await ethers.getContractFactory("MockFactory");
    const factory = await Factory.deploy(pair);
    const Router = await ethers.getContractFactory("MockRouter");
    const router = await Router.deploy(await factory.getAddress(), wrappedNative);
    const Token = await ethers.getContractFactory("InsurFiToken");
    const token = await Token.deploy(await router.getAddress(), owner.address, 0, 0);
    await token.waitForDeployment();
    await token.transfer(claimant.address, ethers.parseEther("10000"));
    await token.setInsuranceParams(
      7000, ethers.parseEther("10000"), 0, 2000, 3000,
      ethers.parseEther("0.5"), 30 * 24 * 60 * 60
    );
    await token.connect(claimant).purchaseInsurance();
    return { owner, claimant, donor, token };
  }

  async function submit(token, claimant, name, loss = "1", cost = "5") {
    const hash = ethers.keccak256(ethers.toUtf8Bytes(name));
    await token.connect(claimant).submitClaim(
      hash, ethers.parseEther(loss), ethers.parseEther(cost)
    );
    return hash;
  }

  it("counts direct BNB transfers and permissionless funding as pool funds", async function () {
    const { token, donor } = await fixture();
    await donor.sendTransaction({ to: await token.getAddress(), value: ethers.parseEther("0.4") });
    assert.equal(await token.insurancePool(), ethers.parseEther("0.4"));
    await token.connect(donor).fundInsurancePool({ value: ethers.parseEther("0.6") });
    assert.equal(await token.insurancePool(), ethers.parseEther("1"));
    assert.equal(await token.availableInsurancePool(), ethers.parseEther("1"));
  });

  it("enforces the 20% declared loss threshold", async function () {
    const { token, claimant } = await fixture();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("below-threshold"));
    await assert.rejects(
      token.connect(claimant).submitClaim(hash, ethers.parseEther("0.19"), ethers.parseEther("1")),
      /亏损比例未达到门槛/
    );
  });

  it("reserves approved claims so the same pool cannot be overcommitted", async function () {
    const { token, owner, claimant, donor } = await fixture();
    await token.connect(donor).fundInsurancePool({ value: ethers.parseEther("0.4") });
    const first = await submit(token, claimant, "first", "1", "5");
    const second = await submit(token, claimant, "second", "1", "5");
    await token.connect(owner).approveClaim(0, ethers.parseEther("0.3"));
    assert.equal(await token.reservedPayouts(), ethers.parseEther("0.3"));
    assert.equal(await token.availableInsurancePool(), ethers.parseEther("0.1"));
    await assert.rejects(
      token.connect(owner).approveClaim(1, ethers.parseEther("0.2")),
      /保险池可用余额不足/
    );
    await token.connect(owner).cancelApprovedClaim(0, "review cancelled");
    assert.equal(await token.reservedPayouts(), 0n);
    await token.connect(owner).approveClaim(1, ethers.parseEther("0.2"));
    assert.equal(await token.reservedPayouts(), ethers.parseEther("0.2"));
  });

  it("does not double-count BNB received during the legacy router swap path", async function () {
    const { token, owner, donor, claimant } = await fixture();
    const routerAddress = await token.router();
    const router = await ethers.getContractAt("MockRouter", routerAddress);
    await router.connect(donor).fund({ value: ethers.parseEther("1") });
    await token.connect(owner).setSwapTokensAtAmount(1n);
    await token.connect(owner).transfer(await token.getAddress(), ethers.parseEther("1"));
    await token.connect(claimant).transfer(await token.pair(), ethers.parseEther("1"));
    assert.equal(await token.insurancePool(), ethers.parseEther("0.7"));
    assert.equal(await ethers.provider.getBalance(await token.getAddress()), ethers.parseEther("0.7"));
  });

  it("does not allow approval above the 30% formula", async function () {
    const { token, owner, claimant, donor } = await fixture();
    await token.connect(donor).fundInsurancePool({ value: ethers.parseEther("1") });
    await submit(token, claimant, "formula", "1", "5");
    await assert.rejects(
      token.connect(owner).approveClaim(0, ethers.parseEther("0.31")),
      /超过规则计算赔付额/
    );
  });

  it("releases reserved funds and pays exactly once", async function () {
    const { token, owner, claimant, donor } = await fixture();
    await token.connect(donor).fundInsurancePool({ value: ethers.parseEther("1") });
    await submit(token, claimant, "payout", "1", "5");
    await token.connect(owner).approveClaim(0, ethers.parseEther("0.3"));
    await token.connect(owner).payoutClaim(0);
    assert.equal(await token.insurancePool(), ethers.parseEther("0.7"));
    assert.equal(await token.reservedPayouts(), 0n);
    const claim = await token.claims(0);
    assert.equal(Number(claim.status), 3);
    await assert.rejects(token.connect(owner).payoutClaim(0), /申请未通过审核/);
  });
});
