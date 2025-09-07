const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SmartChild", function () {
  let smartChild;
  let owner;
  let parent1;
  let parent2;
  let user1;

  // App categories enum values
  const AppCategory = {
    UNCLASSIFIED: 0,
    EDUCATIONAL: 1,
    ENTERTAINMENT: 2,
  };

  beforeEach(async function () {
    [owner, parent1, parent2, user1] = await ethers.getSigners();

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

  describe("Legacy Deposit/Withdrawal Functions", function () {
    describe("Deposits", function () {
      it("Should allow users to deposit", async function () {
        const depositAmount = ethers.parseEther("1.0");

        await expect(
          smartChild.connect(parent1).deposit({ value: depositAmount })
        )
          .to.emit(smartChild, "Deposit")
          .withArgs(parent1.address, depositAmount);

        expect(await smartChild.getBalance(parent1.address)).to.equal(
          depositAmount
        );
        expect(await smartChild.totalSupply()).to.equal(depositAmount);
      });

      it("Should reject zero deposits", async function () {
        await expect(
          smartChild.connect(parent1).deposit({ value: 0 })
        ).to.be.revertedWith("Deposit must be greater than 0");
      });
    });

    describe("Withdrawals", function () {
      beforeEach(async function () {
        const depositAmount = ethers.parseEther("1.0");
        await smartChild.connect(parent1).deposit({ value: depositAmount });
      });

      it("Should allow users to withdraw their balance", async function () {
        const withdrawAmount = ethers.parseEther("0.5");

        await expect(smartChild.connect(parent1).withdraw(withdrawAmount))
          .to.emit(smartChild, "Withdrawal")
          .withArgs(parent1.address, withdrawAmount);

        expect(await smartChild.getBalance(parent1.address)).to.equal(
          ethers.parseEther("0.5")
        );
      });

      it("Should reject withdrawals exceeding balance", async function () {
        const withdrawAmount = ethers.parseEther("2.0");

        await expect(
          smartChild.connect(parent1).withdraw(withdrawAmount)
        ).to.be.revertedWith("Insufficient balance");
      });
    });
  });

  describe("Authorization", function () {
    it("Should allow owner to authorize users", async function () {
      await expect(smartChild.connect(owner).authorizeUser(parent1.address))
        .to.emit(smartChild, "AuthorizedUser")
        .withArgs(parent1.address);

      expect(await smartChild.authorized(parent1.address)).to.be.true;
    });

    it("Should allow owner to revoke users", async function () {
      await smartChild.connect(owner).authorizeUser(parent1.address);

      await expect(smartChild.connect(owner).revokeUser(parent1.address))
        .to.emit(smartChild, "RevokedUser")
        .withArgs(parent1.address);

      expect(await smartChild.authorized(parent1.address)).to.be.false;
    });

    it("Should reject non-owner authorization attempts", async function () {
      await expect(smartChild.connect(parent1).authorizeUser(parent2.address))
        .to.be.reverted;
    });
  });

  describe("App Classification System", function () {
    const testApp = {
      packageName: "com.example.mathapp",
      displayName: "Math Learning App",
    };

    const testApp2 = {
      packageName: "com.example.gameapp",
      displayName: "Fun Game App",
    };

    describe("App Classification", function () {
      it("Should allow parents to classify educational apps", async function () {
        await expect(
          smartChild
            .connect(parent1)
            .classifyApp(
              testApp.packageName,
              testApp.displayName,
              AppCategory.EDUCATIONAL
            )
        )
          .to.emit(smartChild, "AppClassified")
          .withArgs(
            parent1.address,
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );
      });

      it("Should allow parents to classify entertainment apps", async function () {
        await expect(
          smartChild
            .connect(parent1)
            .classifyApp(
              testApp2.packageName,
              testApp2.displayName,
              AppCategory.ENTERTAINMENT
            )
        )
          .to.emit(smartChild, "AppClassified")
          .withArgs(
            parent1.address,
            testApp2.packageName,
            testApp2.displayName,
            AppCategory.ENTERTAINMENT
          );
      });

      it("Should reject empty package names", async function () {
        await expect(
          smartChild
            .connect(parent1)
            .classifyApp("", testApp.displayName, AppCategory.EDUCATIONAL)
        ).to.be.revertedWith("Package name cannot be empty");
      });

      it("Should reject empty display names", async function () {
        await expect(
          smartChild
            .connect(parent1)
            .classifyApp(testApp.packageName, "", AppCategory.EDUCATIONAL)
        ).to.be.revertedWith("Display name cannot be empty");
      });

      it("Should reject UNCLASSIFIED category", async function () {
        await expect(
          smartChild
            .connect(parent1)
            .classifyApp(
              testApp.packageName,
              testApp.displayName,
              AppCategory.UNCLASSIFIED
            )
        ).to.be.revertedWith("Must specify a valid category");
      });

      it("Should allow changing app category", async function () {
        // First classify as educational
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );

        // Then change to entertainment
        await expect(
          smartChild
            .connect(parent1)
            .classifyApp(
              testApp.packageName,
              testApp.displayName,
              AppCategory.ENTERTAINMENT
            )
        )
          .to.emit(smartChild, "AppCategoryChanged")
          .withArgs(
            parent1.address,
            testApp.packageName,
            AppCategory.EDUCATIONAL,
            AppCategory.ENTERTAINMENT
          );
      });

      it("Should store app information correctly", async function () {
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );

        const storedApp = await smartChild.getApp(
          parent1.address,
          testApp.packageName
        );
        expect(storedApp.packageName).to.equal(testApp.packageName);
        expect(storedApp.displayName).to.equal(testApp.displayName);
        expect(storedApp.category).to.equal(AppCategory.EDUCATIONAL);
        expect(storedApp.isActive).to.be.true;
      });
    });

    describe("App Removal", function () {
      beforeEach(async function () {
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );
      });

      it("Should allow parents to remove apps", async function () {
        await expect(smartChild.connect(parent1).removeApp(testApp.packageName))
          .to.emit(smartChild, "AppRemoved")
          .withArgs(parent1.address, testApp.packageName);
      });

      it("Should reject removal of non-existent apps", async function () {
        await expect(
          smartChild.connect(parent1).removeApp("com.nonexistent.app")
        ).to.be.revertedWith("App does not exist");
      });

      it("Should update app existence after removal", async function () {
        await smartChild.connect(parent1).removeApp(testApp.packageName);

        await expect(
          smartChild.getApp(parent1.address, testApp.packageName)
        ).to.be.revertedWith("App does not exist");
      });
    });

    describe("App Retrieval Functions", function () {
      beforeEach(async function () {
        // Add educational app
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );

        // Add entertainment app
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp2.packageName,
            testApp2.displayName,
            AppCategory.ENTERTAINMENT
          );
      });

      it("Should return all parent apps", async function () {
        const apps = await smartChild.getParentApps(parent1.address);
        expect(apps).to.have.lengthOf(2);
        expect(apps).to.include(testApp.packageName);
        expect(apps).to.include(testApp2.packageName);
      });

      it("Should return apps by category - educational", async function () {
        const educationalApps = await smartChild.getAppsByCategory(
          parent1.address,
          AppCategory.EDUCATIONAL
        );
        expect(educationalApps).to.have.lengthOf(1);
        expect(educationalApps[0]).to.equal(testApp.packageName);
      });

      it("Should return apps by category - entertainment", async function () {
        const entertainmentApps = await smartChild.getAppsByCategory(
          parent1.address,
          AppCategory.ENTERTAINMENT
        );
        expect(entertainmentApps).to.have.lengthOf(1);
        expect(entertainmentApps[0]).to.equal(testApp2.packageName);
      });

      it("Should return empty array for categories with no apps", async function () {
        const apps = await smartChild.getAppsByCategory(
          parent2.address, // Different parent with no apps
          AppCategory.EDUCATIONAL
        );
        expect(apps).to.have.lengthOf(0);
      });

      it("Should correctly identify educational apps", async function () {
        expect(
          await smartChild.isAppEducational(
            parent1.address,
            testApp.packageName
          )
        ).to.be.true;

        expect(
          await smartChild.isAppEducational(
            parent1.address,
            testApp2.packageName
          )
        ).to.be.false;

        expect(
          await smartChild.isAppEducational(
            parent1.address,
            "com.nonexistent.app"
          )
        ).to.be.false;
      });

      it("Should correctly identify entertainment apps", async function () {
        expect(
          await smartChild.isAppEntertainment(
            parent1.address,
            testApp2.packageName
          )
        ).to.be.true;

        expect(
          await smartChild.isAppEntertainment(
            parent1.address,
            testApp.packageName
          )
        ).to.be.false;

        expect(
          await smartChild.isAppEntertainment(
            parent1.address,
            "com.nonexistent.app"
          )
        ).to.be.false;
      });
    });

    describe("Multi-parent App Management", function () {
      it("Should allow different parents to classify same app differently", async function () {
        // Parent 1 classifies as educational
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );

        // Parent 2 classifies same app as entertainment
        await smartChild
          .connect(parent2)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.ENTERTAINMENT
          );

        // Check both classifications exist independently
        expect(
          await smartChild.isAppEducational(
            parent1.address,
            testApp.packageName
          )
        ).to.be.true;

        expect(
          await smartChild.isAppEntertainment(
            parent2.address,
            testApp.packageName
          )
        ).to.be.true;
      });

      it("Should maintain separate app lists per parent", async function () {
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );

        await smartChild
          .connect(parent2)
          .classifyApp(
            testApp2.packageName,
            testApp2.displayName,
            AppCategory.ENTERTAINMENT
          );

        const parent1Apps = await smartChild.getParentApps(parent1.address);
        const parent2Apps = await smartChild.getParentApps(parent2.address);

        expect(parent1Apps).to.have.lengthOf(1);
        expect(parent1Apps[0]).to.equal(testApp.packageName);

        expect(parent2Apps).to.have.lengthOf(1);
        expect(parent2Apps[0]).to.equal(testApp2.packageName);
      });
    });

    describe("App Information Retrieval", function () {
      beforeEach(async function () {
        await smartChild
          .connect(parent1)
          .classifyApp(
            testApp.packageName,
            testApp.displayName,
            AppCategory.EDUCATIONAL
          );
      });

      it("Should reject getApp for non-existent apps", async function () {
        await expect(
          smartChild.getApp(parent1.address, "com.nonexistent.app")
        ).to.be.revertedWith("App does not exist");
      });

      it("Should return correct app timestamp", async function () {
        const app = await smartChild.getApp(
          parent1.address,
          testApp.packageName
        );
        expect(app.createdAt).to.be.gt(0);
      });
    });
  });
});
