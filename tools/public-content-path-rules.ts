// The path rules of the public-content check (specs/security/public-content.md):
// files that must never be tracked, whatever they contain.

export type PathRule = {
  readonly id: string;
  readonly description: string;
  readonly pattern: RegExp;
  readonly ignore?: (path: string) => boolean;
};

export const pathRules: readonly PathRule[] = [
  {
    id: "env-file",
    description: "an environment file (only .env.example may be tracked)",
    pattern: /(?:^|\/)(?:[^/]*\.)?env(?:\.[^/]*)?$/u,
    ignore: path => /(?:^|\/)\.env\.example$/u.test(path),
  },
  {
    id: "key-or-certificate-file",
    description: "a key, certificate, or keystore file",
    pattern:
      /\.(?:pem|key|p8|p12|pfx|jks|keystore|kdbx|crt|cer|der)$|(?:^|\/)id_(?:rsa|ed25519|ecdsa|dsa)(?:\.pub)?$/u,
  },
  {
    id: "capture-or-dump-file",
    description:
      "a network capture, database, state file, or dump (it can hold cookies and tokens)",
    pattern:
      /\.(?:har|pcap|pcapng|sqlite3?|db|dump|bak|tfstate|tfstate\.backup)$/u,
  },
  {
    id: "local-agent-state",
    description: "local agent, tool, or editor state",
    pattern:
      /(?:^|\/)(?:\.claude\/settings\.local\.json|\.claude\/worktrees\/|\.audit\/|\.wrangler\/|\.DS_Store)/u,
  },
  {
    id: "credentials-file",
    description: "a credentials file",
    pattern:
      /(?:^|\/)(?:\.netrc|\.dev\.vars(?:\.[^/]*)?|\.aws\/credentials|credentials(?:\.[^/]*)?\.json|service-account[^/]*\.json)$/u,
  },
];

/** Bytes above which a file is itself a finding: a dump hides in a large file. */
export const MAX_FILE_BYTES = 1_048_576;
