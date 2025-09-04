const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SmartChild", function () {
  let smartChild;
  let owner;
  let user1;
  let user2;

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();
    
    const SmartChild = await ethers.getContractFactory("SmartChild");
    smartChild = await SmartChild.deploy();
    await smartChild.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await smartChild.owner()).to.equal(owner.address);
    });

    it("Should have zero total supply initially", async function () {
      expect(await smartChild.totalSupply()).to.equal(0);
    });
  });

  describe("Deposits", function () {
    it("Should allow users to deposit", async function () {
      const depositAmount = ethers.parseEther("1.0");
      
      await expect(
        smartChild.connect(user1).deposit({ value: depositAmount })
      ).to.emit(smartChild, "Deposit")
        .withArgs(user1.address, depositAmount);

      expect(await smartChild.getBalance(user1.address)).to.equal(depositAmount);
      expect(await smartChild.totalSupply()).to.equal(depositAmount);
    });

    it("Should reject zero deposits", async function () {
      await expect(
        smartChild.connect(user1).deposit({ value: 0 })
      ).to.be.revertedWith("Deposit must be greater than 0");
    });
  });

  describe("Withdrawals", function () {
    beforeEach(async function () {
      const depositAmount = ethers.parseEther("1.0");
      await smartChild.connect(user1).deposit({ value: depositAmount });
    });

    it("Should allow users to withdraw their balance", async function () {
      const withdrawAmount = ethers.parseEther("0.5");
      
      await expect(
        smartChild.connect(user1).withdraw(withdrawAmount)
      ).to.emit(smartChild, "Withdrawal")
        .withArgs(user1.address, withdrawAmount);

      expect(await smartChild.getBalance(user1.address)).to.equal(
        ethers.parseEther("0.5")
      );
    });

    it("Should reject withdrawals exceeding balance", async function () {
      const withdrawAmount = ethers.parseEther("2.0");
      
      await expect(
        smartChild.connect(user1).withdraw(withdrawAmount)
      ).to.be.revertedWith("Insufficient balance");
    });
  });

  describe("Authorization", function () {
    it("Should allow owner to authorize users", async function () {
      await expect(
        smartChild.connect(owner).authorizeUser(user1.address)
      ).to.emit(smartChild, "AuthorizedUser")
        .withArgs(user1.address);

      expect(await smartChild.authorized(user1.address)).to.be.true;
    });

    it("Should allow owner to revoke users", async function () {
      await smartChild.connect(owner).authorizeUser(user1.address);
      
      await expect(
        smartChild.connect(owner).revokeUser(user1.address)
      ).to.emit(smartChild, "RevokedUser")
        .withArgs(user1.address);

      expect(await smartChild.authorized(user1.address)).to.be.false;
    });

    it("Should reject non-owner authorization attempts", async function () {
      await expect(
        smartChild.connect(user1).authorizeUser(user2.address)
      ).to.be.revertedWithCustomError(smartChild, "OwnableUnauthorizedAccount");
    });
  });
});