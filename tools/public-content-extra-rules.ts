// More rules for the public-content check (public-content-rules.ts holds the
// rest and exports the list these join). They are shape rules: they read names,
// values, and addresses, so they are marked `heuristic` (not run on binary
// content). The two that look for key material are never excusable.

import type { ContentRule } from "./public-content-rules.ts";

const HASH_CONTEXT =
  /\b(?:hash|digest|tx|txid|transaction|merkle|root|commitment|block|checksum|sha\d*|keccak|topic|selector|event|log|vector)\b/iu;

const OCTET = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";

// Not public: "this network", private (RFC 1918), loopback, carrier-grade NAT,
// link-local, the documentation ranges (192.0.2, 198.51.100, 203.0.113),
// benchmarking, and multicast, reserved, and broadcast addresses.
const NON_PUBLIC_IPV4: readonly RegExp[] = [
  /^0\./u,
  /^10\./u,
  /^127\./u,
  /^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./u,
  /^169\.254\./u,
  /^172\.(?:1[6-9]|2\d|3[01])\./u,
  /^192\.168\./u,
  /^192\.0\.0\./u,
  /^192\.0\.2\./u,
  /^198\.1[89]\./u,
  /^198\.51\.100\./u,
  /^203\.0\.113\./u,
  /^(?:22[4-9]|2[3-5]\d)\./u,
];

export const extraRules: readonly ContentRule[] = [
  {
    id: "private-key-hex-bare",
    description:
      "a 32-byte value written as 0x-prefixed hex (the shape of a private key; a hash is fine when the line says so)",
    pattern: /(?<![0-9a-fA-Fx])0x[0-9a-fA-F]{64}(?![0-9a-fA-F])/u,
    ignore: match => HASH_CONTEXT.test(match.input ?? ""),
    heuristic: true,
  },
  {
    id: "mnemonic-phrase",
    description:
      "a recovery phrase: twelve or more short lowercase words after a word such as mnemonic or seed phrase",
    pattern:
      /\b(?:mnemonic|seed[ _-]?phrase|seed[ _-]?words?|recovery[ _-]?phrase|secret[ _-]?recovery[ _-]?phrase|backup[ _-]?phrase|wallet[ _-]?phrase)\b[^a-z\n]{0,24}(?:[a-z]{3,8}[ \t]+){11}[a-z]{3,8}(?![a-z])/iu,
    heuristic: true,
  },
  {
    id: "public-ip",
    description:
      "a public IPv4 address (use a documentation address: 192.0.2.x, 198.51.100.x, 203.0.113.x)",
    pattern: new RegExp(
      `(?<![\\w.@~^-])(${OCTET}\\.${OCTET}\\.${OCTET}\\.${OCTET})(?![\\w-]|\\.\\d)`,
      "u",
    ),
    ignore: match => {
      const address = match[1] ?? "";
      if (NON_PUBLIC_IPV4.some(range => range.test(address))) return true;
      // A version number is not an address.
      const before = (match.input ?? "").slice(0, match.index ?? 0);
      return /\b(?:version|ver|release|v)\s*[:=@]?\s*$/iu.test(before);
    },
    heuristic: true,
  },
];

/**
 * Rules that are never excusable (see NEVER_ALLOWED in
 * public-content-rules.ts).
 */
export const extraNeverAllowed: readonly string[] = [
  "private-key-hex-bare",
  "mnemonic-phrase",
];
