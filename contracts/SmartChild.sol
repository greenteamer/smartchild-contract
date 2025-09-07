// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract SmartChild is Ownable, ReentrancyGuard {
    mapping(address => uint256) public balances;
    mapping(address => bool) public authorized;

    uint256 public totalSupply;
    uint256 public constant MAX_SUPPLY = 10000000 * 10 ** 18;

    // App classification system
    enum AppCategory {
        UNCLASSIFIED,
        EDUCATIONAL,
        ENTERTAINMENT
    }

    struct App {
        string packageName;
        string displayName;
        AppCategory category;
        bool isActive;
        uint256 createdAt;
    }

    // Mapping: parent address => app package name => App
    mapping(address => mapping(string => App)) public parentApps;

    // Mapping: parent address => array of app package names
    mapping(address => string[]) public parentAppsList;

    // Mapping: parent address => app package name => exists
    mapping(address => mapping(string => bool)) public appExists;

    event Deposit(address indexed user, uint256 amount);
    event Withdrawal(address indexed user, uint256 amount);
    event AuthorizedUser(address indexed user);
    event RevokedUser(address indexed user);

    // App classification events
    event AppClassified(
        address indexed parent,
        string indexed packageName,
        string displayName,
        AppCategory category
    );
    event AppCategoryChanged(
        address indexed parent,
        string indexed packageName,
        AppCategory oldCategory,
        AppCategory newCategory
    );
    event AppRemoved(address indexed parent, string indexed packageName);

    constructor() {
        totalSupply = 0;
    }

    function deposit() external payable nonReentrant {
        require(msg.value > 0, "Deposit must be greater than 0");
        require(
            totalSupply + msg.value <= MAX_SUPPLY,
            "Would exceed max supply"
        );

        balances[msg.sender] += msg.value;
        totalSupply += msg.value;

        emit Deposit(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external nonReentrant {
        require(balances[msg.sender] >= amount, "Insufficient balance");
        require(
            address(this).balance >= amount,
            "Insufficient contract balance"
        );

        balances[msg.sender] -= amount;
        totalSupply -= amount;

        payable(msg.sender).transfer(amount);

        emit Withdrawal(msg.sender, amount);
    }

    function authorizeUser(address user) external onlyOwner {
        authorized[user] = true;
        emit AuthorizedUser(user);
    }

    function revokeUser(address user) external onlyOwner {
        authorized[user] = false;
        emit RevokedUser(user);
    }

    function getBalance(address user) external view returns (uint256) {
        return balances[user];
    }

    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    // Emergency withdraw function for owner
    function emergencyWithdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");

        payable(owner()).transfer(balance);
    }

    // App classification functions
    function classifyApp(
        string calldata packageName,
        string calldata displayName,
        AppCategory category
    ) external {
        require(bytes(packageName).length > 0, "Package name cannot be empty");
        require(bytes(displayName).length > 0, "Display name cannot be empty");
        require(
            category != AppCategory.UNCLASSIFIED,
            "Must specify a valid category"
        );

        address parent = msg.sender;

        // If app doesn't exist, add it to the list
        if (!appExists[parent][packageName]) {
            parentAppsList[parent].push(packageName);
            appExists[parent][packageName] = true;
        }

        AppCategory oldCategory = parentApps[parent][packageName].category;

        parentApps[parent][packageName] = App({
            packageName: packageName,
            displayName: displayName,
            category: category,
            isActive: true,
            createdAt: block.timestamp
        });

        if (oldCategory == AppCategory.UNCLASSIFIED) {
            emit AppClassified(parent, packageName, displayName, category);
        } else {
            emit AppCategoryChanged(parent, packageName, oldCategory, category);
        }
    }

    function removeApp(string calldata packageName) external {
        require(appExists[msg.sender][packageName], "App does not exist");

        address parent = msg.sender;

        // Remove from apps mapping
        delete parentApps[parent][packageName];
        appExists[parent][packageName] = false;

        // Remove from apps list array
        string[] storage appsList = parentAppsList[parent];
        for (uint256 i = 0; i < appsList.length; i++) {
            if (
                keccak256(bytes(appsList[i])) == keccak256(bytes(packageName))
            ) {
                appsList[i] = appsList[appsList.length - 1];
                appsList.pop();
                break;
            }
        }

        emit AppRemoved(parent, packageName);
    }

    function getApp(
        address parent,
        string calldata packageName
    ) external view returns (App memory) {
        require(appExists[parent][packageName], "App does not exist");
        return parentApps[parent][packageName];
    }

    function getParentApps(
        address parent
    ) external view returns (string[] memory) {
        return parentAppsList[parent];
    }

    function getAppsByCategory(
        address parent,
        AppCategory category
    ) external view returns (string[] memory) {
        string[] memory allApps = parentAppsList[parent];
        uint256 count = 0;

        // Count apps in category
        for (uint256 i = 0; i < allApps.length; i++) {
            if (
                parentApps[parent][allApps[i]].category == category &&
                parentApps[parent][allApps[i]].isActive
            ) {
                count++;
            }
        }

        // Create result array
        string[] memory result = new string[](count);
        uint256 index = 0;

        for (uint256 i = 0; i < allApps.length; i++) {
            if (
                parentApps[parent][allApps[i]].category == category &&
                parentApps[parent][allApps[i]].isActive
            ) {
                result[index] = allApps[i];
                index++;
            }
        }

        return result;
    }

    function isAppEducational(
        address parent,
        string calldata packageName
    ) external view returns (bool) {
        if (!appExists[parent][packageName]) {
            return false;
        }
        return
            parentApps[parent][packageName].category == AppCategory.EDUCATIONAL;
    }

    function isAppEntertainment(
        address parent,
        string calldata packageName
    ) external view returns (bool) {
        if (!appExists[parent][packageName]) {
            return false;
        }
        return
            parentApps[parent][packageName].category ==
            AppCategory.ENTERTAINMENT;
    }
}
