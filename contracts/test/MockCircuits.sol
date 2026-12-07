// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Test stand-in for a TapeOut processor: stores netlists and evaluates them per TAP-02
///         (NAND records only, combinational). Used to run the real Syn Guard bytes locally.
contract MockCircuits {
    struct C { bytes nl; uint32 nIn; uint32 nOut; uint32 gates; }
    mapping(uint256 => C) internal cs;
    uint256 public nextId = 1;

    uint256 public constant TAPEOUT_FEE = 0;

    function tapeout(bytes calldata nl, uint32 nIn, uint32 nOut) external payable returns (uint256 id) {
        require(nl.length % 7 == 0, "only NAND");
        for (uint256 i = 0; i < nl.length; i += 7) require(nl[i] == 0x00, "only NAND");
        id = nextId++;
        cs[id] = C(nl, nIn, nOut, uint32(nl.length / 7));
    }

    function netlist(uint256 id) external view returns (bytes memory) { return cs[id].nl; }

    function circuitInfo(uint256 id) external view returns (uint32, uint32, uint32, uint32) {
        C storage c = cs[id];
        require(c.nOut > 0, "no circuit");
        return (c.nIn, c.nOut, 0, c.gates);
    }

    function eval(uint256 id, bytes calldata inputs) external view returns (bytes memory out) {
        C storage c = cs[id];
        require(c.nOut > 0, "no circuit");
        bytes memory nl = c.nl;
        uint256 nIn = c.nIn;
        uint256 S = 2 + nIn + nl.length / 7;
        bytes memory s = new bytes(S);
        s[1] = 0x01;
        for (uint256 i = 0; i < nIn; i++) {
            uint256 byteI = i / 8;
            if (byteI < inputs.length && (uint8(inputs[byteI]) >> (i % 8)) & 1 == 1) s[2 + i] = 0x01;
        }
        uint256 k = 2 + nIn;
        for (uint256 p = 0; p < nl.length; p += 7) {
            uint256 a = (uint256(uint8(nl[p + 1])) << 16) | (uint256(uint8(nl[p + 2])) << 8) | uint256(uint8(nl[p + 3]));
            uint256 b = (uint256(uint8(nl[p + 4])) << 16) | (uint256(uint8(nl[p + 5])) << 8) | uint256(uint8(nl[p + 6]));
            require(a < k && b < k, "NAND: future signal");
            s[k++] = (s[a] == 0x01 && s[b] == 0x01) ? bytes1(0x00) : bytes1(0x01);
        }
        uint256 nOut = c.nOut;
        out = new bytes((nOut + 7) / 8);
        for (uint256 j = 0; j < nOut; j++) {
            if (s[S - nOut + j] == 0x01) out[j / 8] = bytes1(uint8(out[j / 8]) | uint8(1 << (j % 8)));
        }
    }
}
