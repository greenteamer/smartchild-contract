const hre = require("hardhat");

async function main() {
  console.log("Deploying SmartChild contract to Monad testnet...");

  const SmartChild = await hre.ethers.getContractFactory("SmartChild");
  const smartChild = await SmartChild.deploy();

  await smartChild.waitForDeployment();

  const address = await smartChild.getAddress();
  console.log(`SmartChild deployed to: ${address}`);
  
  console.log("\nDeployment completed!");
  console.log("Contract address:", address);
  console.log("Network:", hre.network.name);
  console.log("Deployer:", await (await hre.ethers.provider.getSigner()).getAddress());

  if (hre.network.name !== "hardhat") {
    console.log("\nVerifying contract...");
    try {
      await hre.run("verify:verify", {
        address: address,
        constructorArguments: [],
      });
      console.log("Contract verified successfully");
    } catch (error) {
      console.log("Error verifying contract:", error.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });