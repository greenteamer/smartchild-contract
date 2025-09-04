// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SmartChild is Ownable, ReentrancyGuard {
    mapping(address => uint256) public balances;
    mapping(address => bool) public authorized;
    
    uint256 public totalSupply;
    uint256 public constant MAX_SUPPLY = 1000000 * 10**18;
    
    event Deposit(address indexed user, uint256 amount);
    event Withdrawal(address indexed user, uint256 amount);
    event AuthorizedUser(address indexed user);
    event RevokedUser(address indexed user);
    
    constructor() Ownable(msg.sender) {
        totalSupply = 0;
    }
    
    function deposit() external payable nonReentrant {
        require(msg.value > 0, "Deposit must be greater than 0");
        require(totalSupply + msg.value <= MAX_SUPPLY, "Would exceed max supply");
        
        balances[msg.sender] += msg.value;
        totalSupply += msg.value;
        
        emit Deposit(msg.sender, msg.value);
    }
    
    function withdraw(uint256 amount) external nonReentrant {
        require(balances[msg.sender] >= amount, "Insufficient balance");
        require(address(this).balance >= amount, "Insufficient contract balance");
        
        balances[msg.sender] -= amount;
        totalSupply -= amount;
        
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdrawal failed");
        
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
    
    receive() external payable {
        revert("Use deposit() function");
    }
}