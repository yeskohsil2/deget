pragma solidity 0.9.0;

interface Token {
    function balanceOf(address user) external view returns (uint256);
    function transfer(address user, uint256 value) external returns (bool);
}

contract Check {
    Token constant token = Token(0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238);
    address private creator;
    uint256 private amount;
    uint256 private total;
    uint256 private remaining;
    mapping(address => bool) private activated;

    constructor(uint256 units, uint256 count) {
        require(block.chainid == 11155111 && units > 0 && units <= 1e12 && count > 0 && count <= 1000);
        creator = msg.sender;
        amount = units;
        total = count;
        remaining = count;
    }

    function details(address user) external view returns (address, uint256, uint256, uint256, uint256, bool) {
        return (creator, amount, total, remaining, token.balanceOf(address(this)), activated[user]);
    }

    function claim() external {
        require(remaining > 0 && !activated[msg.sender] && msg.sender != creator);
        require(token.balanceOf(address(this)) >= amount * remaining);
        activated[msg.sender] = true;
        remaining--;
        require(token.transfer(msg.sender, amount));
    }

    function close() external {
        require(msg.sender == creator);
        remaining = 0;
        uint256 balance = token.balanceOf(address(this));
        if (balance > 0) require(token.transfer(creator, balance));
    }
}
