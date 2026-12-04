// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract MockFactory {
    address public immutable pair;
    constructor(address pair_) { pair = pair_; }
    function createPair(address, address) external view returns (address) { return pair; }
}

contract MockRouter {
    address private immutable factoryAddress;
    address private immutable wrappedNative;
    constructor(address factory_, address wrappedNative_) {
        factoryAddress = factory_;
        wrappedNative = wrappedNative_;
    }
    function factory() external view returns (address) { return factoryAddress; }
    function WETH() external view returns (address) { return wrappedNative; }
    function getAmountsOut(uint amountIn, address[] calldata) external pure returns (uint[] memory amounts) {
        amounts = new uint[](2);
        amounts[0] = amountIn;
        amounts[1] = amountIn;
    }
    function fund() external payable {}
    function swapExactTokensForETHSupportingFeeOnTransferTokens(
        uint256, uint256, address[] calldata, address to, uint256
    ) external {
        (bool success, ) = payable(to).call{value: address(this).balance}("");
        require(success, "mock swap transfer failed");
    }
}
