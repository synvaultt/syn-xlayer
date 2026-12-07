// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ISynCircuits, IERC20Min} from "./ISynCircuits.sol";

/// @title Syn Vault — the vault that says no.
/// @notice A company treasury whose spend policy is not code in this contract but a NAND circuit
///         taped out on TapeOut (X Layer). Every payment is sent to the circuit first; the vault
///         only moves money when the circuit answers ALLOW. A stolen operator key gets BLOCK.
/// @dev    Circuit I/O (TAP-02 packing, LSB first), see circuit/build_guard.py:
///         in:  in_list, frozen, elapsed, amount[16], spent[16], limit[16], big[16]   (67 bits)
///         out: ALLOW, WAIT   (both zero = BLOCK)
contract SynVault {
    // ---------------------------------------------------------------- types
    enum Status { None, Paid, Queued, Blocked, Cancelled }

    struct Payment {
        address to;
        uint128 amount;
        uint40 createdAt;
        uint40 eta;          // queued payments only
        Status status;
        string memo;
    }

    // ---------------------------------------------------------------- config
    IERC20Min public immutable token;
    ISynCircuits public immutable circuits;   // TapeOut processor contract
    uint256 public immutable guardId;         // Syn Guard circuit id on that processor
    uint256 public immutable unit;            // token base units per policy unit (1 token)
    string public name;

    address public owner;                     // the company (should be a multisig)
    mapping(address => bool) public isOperator;
    mapping(address => bool) public isAllowed;
    mapping(address => string) public label;
    address[] public payees;

    bool public frozen;
    uint16 public dailyLimit;                 // policy units per UTC day
    uint16 public bigPayment;                 // above this, a payment waits out the timelock
    uint32 public timelock;                   // seconds

    uint64 public day;                        // UTC day of `spentToday`
    uint16 public spentToday;                 // policy units

    Payment[] public payments;

    // ---------------------------------------------------------------- events
    event Paid(uint256 indexed id, address indexed to, uint256 amount, string memo);
    event Queued(uint256 indexed id, address indexed to, uint256 amount, uint256 eta, string memo);
    event Blocked(uint256 indexed id, address indexed to, uint256 amount, address indexed by, uint8 reasons, string memo);
    event Cancelled(uint256 indexed id);
    event PolicyChanged(uint16 dailyLimit, uint16 bigPayment, uint32 timelock);
    event PayeeChanged(address indexed who, bool allowed, string label);
    event OperatorChanged(address indexed who, bool enabled);
    event FrozenChanged(bool frozen);
    event OwnerChanged(address indexed owner);

    error NotOwner();
    error NotOperator();
    error BadPayment();
    error TooEarly();
    error TransferFailed();

    // reason bits, for people reading the log; the decision itself comes from the circuit
    uint8 public constant R_NOT_ALLOWED = 1;
    uint8 public constant R_FROZEN = 2;
    uint8 public constant R_OVER_LIMIT = 4;

    modifier onlyOwner() { if (msg.sender != owner) revert NotOwner(); _; }
    modifier onlyOperator() { if (!isOperator[msg.sender] && msg.sender != owner) revert NotOperator(); _; }

    constructor(
        string memory name_,
        IERC20Min token_,
        ISynCircuits circuits_,
        uint256 guardId_,
        uint16 dailyLimit_,
        uint16 bigPayment_,
        uint32 timelock_
    ) {
        (uint32 nIn, uint32 nOut, uint32 nState,) = circuits_.circuitInfo(guardId_);
        require(nIn == 67 && nOut == 2 && nState == 0, "not a Syn Guard circuit");
        name = name_;
        token = token_;
        circuits = circuits_;
        guardId = guardId_;
        unit = 10 ** uint256(token_.decimals());
        owner = msg.sender;
        isOperator[msg.sender] = true;
        dailyLimit = dailyLimit_;
        bigPayment = bigPayment_;
        timelock = timelock_;
        emit OwnerChanged(msg.sender);
        emit OperatorChanged(msg.sender, true);
        emit PolicyChanged(dailyLimit_, bigPayment_, timelock_);
    }

    // ---------------------------------------------------------------- the circuit

    /// @notice Pack the circuit inputs exactly as TAP-02 §5 (bit i = bit i%8 of byte i/8).
    function packInputs(bool inList, bool isFrozen, bool elapsed, uint16 amountU, uint16 spentU, uint16 limitU, uint16 bigU)
        public pure returns (bytes memory)
    {
        uint256 v = (inList ? 1 : 0) | (isFrozen ? 2 : 0) | (elapsed ? 4 : 0);
        v |= uint256(amountU) << 3;
        v |= uint256(spentU) << 19;
        v |= uint256(limitU) << 35;
        v |= uint256(bigU) << 51;
        bytes memory b = new bytes(9);
        for (uint256 i = 0; i < 9; i++) b[i] = bytes1(uint8(v >> (8 * i)));
        return b;
    }

    /// @notice Ask the taped-out circuit. Returns (allow, wait); both false means BLOCK.
    function ask(address to, uint256 amount, bool elapsed) public view returns (bool allow, bool wait) {
        bytes memory out = circuits.eval(
            guardId,
            packInputs(isAllowed[to], frozen, elapsed, toUnits(amount), _spentNow(), dailyLimit, bigPayment)
        );
        uint8 o = uint8(out[0]);
        return (o & 1 == 1, o & 2 == 2);
    }

    function toUnits(uint256 amount) public view returns (uint16) {
        uint256 u = (amount + unit - 1) / unit; // round up: never under-count a payment
        return u > type(uint16).max ? type(uint16).max : uint16(u);
    }

    // ---------------------------------------------------------------- payments

    /// @notice Request a payment. The circuit decides: pay now, queue behind the timelock, or block.
    ///         A blocked attempt does not revert: it is recorded on chain as evidence.
    function pay(address to, uint256 amount, string calldata memo) external onlyOperator returns (uint256 id, Status s) {
        if (to == address(0) || amount == 0 || amount > type(uint128).max) revert BadPayment();
        _roll();
        id = payments.length;
        (bool allow, bool wait) = ask(to, amount, false);
        if (allow) {
            payments.push(Payment(to, uint128(amount), uint40(block.timestamp), 0, Status.Paid, memo));
            _spend(amount);
            _send(to, amount);
            emit Paid(id, to, amount, memo);
            return (id, Status.Paid);
        }
        if (wait) {
            uint40 eta = uint40(block.timestamp + timelock);
            payments.push(Payment(to, uint128(amount), uint40(block.timestamp), eta, Status.Queued, memo));
            emit Queued(id, to, amount, eta, memo);
            return (id, Status.Queued);
        }
        payments.push(Payment(to, uint128(amount), uint40(block.timestamp), 0, Status.Blocked, memo));
        emit Blocked(id, to, amount, msg.sender, reasons(to, amount), memo);
        return (id, Status.Blocked);
    }

    /// @notice Release a queued payment after its timelock. The circuit is asked again with
    ///         elapsed = 1, against today's spend, the current allowlist and the freeze flag.
    function release(uint256 id) external onlyOperator returns (Status s) {
        Payment storage p = payments[id];
        if (p.status != Status.Queued) revert BadPayment();
        if (block.timestamp < p.eta) revert TooEarly();
        _roll();
        (bool allow,) = ask(p.to, p.amount, true);
        if (allow) {
            p.status = Status.Paid;
            _spend(p.amount);
            _send(p.to, p.amount);
            emit Paid(id, p.to, p.amount, p.memo);
            return Status.Paid;
        }
        p.status = Status.Blocked;
        emit Blocked(id, p.to, p.amount, msg.sender, reasons(p.to, p.amount), p.memo);
        return Status.Blocked;
    }

    function cancel(uint256 id) external onlyOwner {
        Payment storage p = payments[id];
        if (p.status != Status.Queued) revert BadPayment();
        p.status = Status.Cancelled;
        emit Cancelled(id);
    }

    /// @notice Human-readable reasons for a BLOCK (informational; the circuit is the authority).
    function reasons(address to, uint256 amount) public view returns (uint8 r) {
        if (!isAllowed[to]) r |= R_NOT_ALLOWED;
        if (frozen) r |= R_FROZEN;
        if (uint256(toUnits(amount)) + _spentNow() > dailyLimit) r |= R_OVER_LIMIT;
    }

    // ---------------------------------------------------------------- owner

    function setPayee(address who, bool allowed, string calldata label_) public onlyOwner {
        if (bytes(label[who]).length == 0 && !isAllowed[who]) payees.push(who);
        isAllowed[who] = allowed;
        label[who] = label_;
        emit PayeeChanged(who, allowed, label_);
    }

    function setPayees(address[] calldata who, string[] calldata labels) external onlyOwner {
        require(who.length == labels.length, "length");
        for (uint256 i = 0; i < who.length; i++) setPayee(who[i], true, labels[i]);
    }

    function setOperator(address who, bool enabled) external onlyOwner {
        isOperator[who] = enabled;
        emit OperatorChanged(who, enabled);
    }

    function setPolicy(uint16 dailyLimit_, uint16 bigPayment_, uint32 timelock_) external onlyOwner {
        dailyLimit = dailyLimit_;
        bigPayment = bigPayment_;
        timelock = timelock_;
        emit PolicyChanged(dailyLimit_, bigPayment_, timelock_);
    }

    function setFrozen(bool f) external onlyOwner {
        frozen = f;
        emit FrozenChanged(f);
    }

    function setOwner(address o) external onlyOwner {
        owner = o;
        emit OwnerChanged(o);
    }

    // ---------------------------------------------------------------- views

    function paymentCount() external view returns (uint256) { return payments.length; }
    function payeeCount() external view returns (uint256) { return payees.length; }
    function balance() external view returns (uint256) { return token.balanceOf(address(this)); }
    function spentNow() external view returns (uint16) { return _spentNow(); }

    function getPayments(uint256 from, uint256 n) external view returns (Payment[] memory out) {
        uint256 end = from + n > payments.length ? payments.length : from + n;
        out = new Payment[](end > from ? end - from : 0);
        for (uint256 i = from; i < end; i++) out[i - from] = payments[i];
    }

    // ---------------------------------------------------------------- internal

    function _spentNow() internal view returns (uint16) {
        return uint64(block.timestamp / 1 days) == day ? spentToday : 0;
    }

    function _roll() internal {
        uint64 d = uint64(block.timestamp / 1 days);
        if (d != day) { day = d; spentToday = 0; }
    }

    function _spend(uint256 amount) internal {
        uint256 s = uint256(spentToday) + toUnits(amount);
        spentToday = s > type(uint16).max ? type(uint16).max : uint16(s);
    }

    function _send(address to, uint256 amount) internal {
        if (!token.transfer(to, amount)) revert TransferFailed();
    }
}
