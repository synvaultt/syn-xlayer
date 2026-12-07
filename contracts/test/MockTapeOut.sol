// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {MockCircuits} from "./MockCircuits.sol";

/// @notice Local stand-ins for the TapeOut factory / transistor token, with the same ABI the
///         setup page uses on X Layer. For end-to-end tests of setup.html only.
contract MockTransistors {
    mapping(address => uint256) public minted;
    uint256 public mintPrice;
    uint256 public protocolFee = 0.0001 ether;
    function mint(uint256, uint256 amount) external payable { require(msg.value == mintPrice * amount + protocolFee, "fee"); minted[msg.sender] += amount; }
}

contract MockFactory {
    address[] public cpus;
    uint256 public deployFee = 0.001 ether;
    function createCPU(string calldata, string calldata, string calldata, uint256, uint256) external payable returns (address transistors, address circuits) {
        require(msg.value == deployFee, "fee");
        transistors = address(new MockTransistors());
        circuits = address(new MockCircuits());
        cpus.push(circuits);
    }
    function cpuCount() external view returns (uint256) { return cpus.length; }
    function cpuAt(uint256 i) external view returns (address) { return cpus[i]; }
}
