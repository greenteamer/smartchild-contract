async function main() {
  const [deployer] = await hre.ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  console.log("Account balance:", (await deployer.getBalance()).toString());

  const SmartChild = await hre.ethers.getContractFactory("SmartChild");
  const smartChild = await SmartChild.deploy();

  await smartChild.deployed();

  console.log("SmartChild deployed to:", smartChild.address);
  console.log("SmartChild deployed by:", deployer.address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
