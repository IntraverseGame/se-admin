// The rules of the public-content check (specs/security.md; ADR-004). This
// repository is public: what is committed here is world-readable, cached, and
// forked, and cannot be taken back. A rule names a class of thing that never
// belongs in it. A finding prints the rule, the file, and the line, never the
// matched text.

import { extraNeverAllowed, extraRules } from "./public-content-extra-rules.ts";

export type ContentRule = {
  readonly id: string;
  readonly description: string;
  readonly pattern: RegExp;
  /** Return true to drop a match (a placeholder, a documentation address). */
  readonly ignore?: (match: RegExpMatchArray) => boolean;
  /**
   * A shape rule, not a token format: it reads names and values, so it is not
   * run on binary content, where it would only find noise. A heuristic rule is
   * still never excusable.
   */
  readonly heuristic?: boolean;
};

const PLACEHOLDER =
  /^(?:<.*>|\$\{.*\}|\{\{.*\}\}|x{3,}|\*{3,}|\.{3,}|changeme|change-me|redacted|process\.env\..*|your[-_ ][A-Za-z_ -]*|(?:example|fake|dummy|sample|test|placeholder)(?:[-_ ]?(?:secret|token|key|password|value|here))?)$/iu;

const INTERNAL_HOST =
  "[a-z0-9][a-z0-9-]{0,62}(?:\\.[a-z0-9-]{1,63}){0,6}\\.(?:internal|corp|intranet|lan|local|localdomain)";

const ATTRIBUTION_TOOLS =
  "claude|anthropic|chatgpt|gpt|openai|copilot|github copilot|gemini|cursor|codex|aider|windsurf|devin|kiro|junie|cline|tabnine|replit|deepseek|grok|perplexity|mistral";
const ATTRIBUTION_VERBS =
  "generated|written|created|authored|drafted|co-authored|made|built|assisted|produced|composed|reviewed|suggested|refactored|rewritten|crafted|helped";
const ATTRIBUTION_TRAILERS =
  "signed-off|reviewed|assisted|generated|authored|created|written|suggested|tested|helped|developed|made";

const SAFE_EMAIL_DOMAIN =
  /(?:^|\.)(?:example\.(?:com|org|net)|users\.noreply\.github\.com|noreply\.github\.com)$|\.(?:invalid|test|example)$/iu;

const baseRules: readonly ContentRule[] = [
  {
    id: "private-key-block",
    description: "a private key block",
    pattern:
      /-----BEGIN\s{1,4}(?:(?:RSA|EC|DSA|OPENSSH|PGP|ENCRYPTED)\s{1,4})?PRIVATE\s{1,4}KEY(?:\s{1,4}BLOCK)?\s{0,4}-----/u,
  },
  {
    id: "aws-access-key-id",
    description: "an AWS access key id",
    pattern: /\b(?:AKIA|ASIA|AGPA|AIDA|AROA|ANPA|ANVA|AIPA)[A-Z0-9]{16}\b/u,
  },
  {
    id: "github-token",
    description: "a GitHub token",
    pattern:
      /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{50,255})\b/u,
  },
  {
    id: "npm-token",
    description: "an npm token",
    pattern: /\bnpm_[A-Za-z0-9]{36}\b/u,
  },
  {
    id: "slack-token",
    description: "a Slack token or webhook",
    pattern:
      /\bxox[abprs]-[A-Za-z0-9-]{10,}|hooks\.slack\.com\/services\/[A-Za-z0-9/]+/u,
  },
  {
    id: "chat-webhook-or-bot-token",
    description: "a Discord webhook or a Telegram bot token",
    pattern:
      /discord(?:app)?\.com\/api\/(?:v\d{1,2}\/)?webhooks\/\d{15,25}\/[A-Za-z0-9_-]{20,}|(?<![\d:])\d{8,10}:[A-Za-z0-9_-]{34,40}(?![\w-])/iu,
  },
  {
    id: "google-api-key",
    description: "a Google API key",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/u,
  },
  {
    id: "stripe-key",
    description: "a Stripe key",
    pattern: /\b[rs]k_(?:live|test)_[0-9A-Za-z]{16,}\b/u,
  },
  {
    id: "ai-provider-key",
    description: "an AI provider API key",
    pattern:
      /\bsk-(?:ant-)?(?:api\d{2}-|proj-|svcacct-|admin-)[A-Za-z0-9_-]{20,}|\bsk-[A-Za-z0-9]{40,}\b|\bhf_[A-Za-z0-9]{30,}\b/u,
  },
  {
    id: "provider-token",
    description: "a token with a well-known provider prefix",
    pattern:
      /\b(?:glpat-[A-Za-z0-9_-]{20,}|SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}|GOCSPX-[A-Za-z0-9_-]{20,}|shp(?:at|ca|pa)_[a-f0-9]{32}|dckr_pat_[A-Za-z0-9_-]{20,}|cf(?:ut|at|k)_[A-Za-z0-9]{30,}|pypi-AgEI[A-Za-z0-9_-]{50,}|dop_v1_[a-f0-9]{64})\b/u,
  },
  {
    id: "jwt",
    description: "a JSON Web Token",
    pattern:
      /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/u,
  },
  {
    id: "bearer-token",
    description: "a bearer credential",
    pattern: /\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*/u,
    heuristic: true,
  },
  {
    id: "basic-auth",
    description: "a Basic authorization credential",
    pattern:
      /\bAuthorization["']?\s{0,4}[:=]\s{0,4}["']?Basic\s+[A-Za-z0-9+/]{12,}={0,2}/iu,
    heuristic: true,
  },
  {
    id: "cookie-value",
    description: "a cookie header with a long value",
    pattern: /\b(?:Set-)?Cookie:\s*[A-Za-z0-9_.-]+=[A-Za-z0-9%_.+/=-]{24,}/iu,
    heuristic: true,
  },
  {
    id: "url-credentials",
    description: "a URL with a user and a password",
    pattern: /\b[a-z][a-z0-9+.-]{0,30}:\/\/[^\s/:@]{1,128}:([^\s/@]{1,256})@/iu,
    ignore: match => PLACEHOLDER.test(match[1] ?? ""),
    heuristic: true,
  },
  {
    id: "connection-string-password",
    description: "a password in a connection string (Server=...;Password=...;)",
    pattern:
      /;\s{0,4}(?:password|pwd)\s{0,4}=\s{0,4}["']?([^;\s'"]{4,100})["']?\s{0,4}(?:;|$)/iu,
    ignore: match => PLACEHOLDER.test(match[1] ?? ""),
    heuristic: true,
  },
  {
    id: "secret-assignment",
    description: "a secret assigned a quoted literal",
    pattern:
      /(?:password|passwd|secret|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret)[A-Za-z0-9_-]{0,24}["']?\s{0,4}[:=]\s{0,4}["']([^"'\s]{12,200})["']/iu,
    ignore: match => PLACEHOLDER.test(match[1] ?? ""),
    heuristic: true,
  },
  {
    id: "secret-assignment-bare",
    description: "a secret assigned an unquoted value (YAML, dotenv, shell)",
    pattern:
      /(?:password|passwd|secret|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret)[A-Za-z0-9_-]{0,24}\s{0,4}[:=]\s{0,4}([A-Za-z0-9/+_=.-]{16,200})(?=\s|$|[#;,)}\]])/iu,
    // A real secret has a digit; a type name or a path rarely does.
    ignore: match =>
      PLACEHOLDER.test(match[1] ?? "") || !/\d/u.test(match[1] ?? ""),
    heuristic: true,
  },
  {
    id: "env-secret-assignment",
    description: "an environment-style secret with a value",
    pattern:
      /\b[A-Z][A-Z0-9_]{0,60}(?:TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY|ACCESS_KEY|SECRET_KEY)[A-Z0-9_]{0,40}\b\s{0,4}=\s{0,4}['"]?([A-Za-z0-9/+_=.-]{16,200})/u,
    ignore: match => PLACEHOLDER.test(match[1] ?? ""),
    heuristic: true,
  },
  {
    id: "private-key-hex",
    description: "a private key written as hex",
    pattern: /(?:private|secret|priv)[_-]?key\W{0,6}(?:0x)?[0-9a-fA-F]{64}\b/iu,
  },
  {
    id: "npmrc-auth-token",
    description: "a registry auth token",
    pattern: /_authToken\s*=\s*[^\s$]/u,
  },
  {
    id: "aws-arn-account",
    description: "an AWS ARN with an account id",
    pattern: /\barn:aws[a-z-]*:[a-z0-9-]*:[a-z0-9-]*:\d{12}:/u,
  },
  {
    id: "cloud-account-id",
    description: "a cloud account or zone id",
    pattern:
      /\b(?:(?:aws[_ -]?)?account[_ -]?id|zone[_ -]?id|aws[_ -]?account)\b["']?\s{0,4}[:=]\s{0,4}["']?(?:\d{12}|[0-9a-f]{32})\b/iu,
  },
  {
    id: "cloud-resource-hostname",
    description: "a cloud resource hostname",
    pattern:
      /\b[a-z0-9-]{1,63}\.(?:[a-z0-9-]{1,63}\.){0,6}(?:amazonaws\.com|cloudfront\.net)\b/iu,
  },
  {
    id: "edge-platform-hostname",
    description: "a deployment hostname (Pages, Workers)",
    pattern:
      /\b[a-z0-9-]{1,63}\.(?:[a-z0-9-]{1,63}\.){0,6}(?:pages|workers)\.dev\b/iu,
  },
  {
    id: "organization-hostname",
    description: "a hostname of the organization's own domains",
    pattern: /\b(?:[a-z0-9-]{1,63}\.){0,6}intraverse\.io\b/iu,
  },
  {
    id: "internal-hostname",
    description: "an internal hostname",
    // A host in a URL, address, assignment, or string; after a `host:`-style key;
    // or with a port. Not a property access such as `error.internal`, and not a
    // file such as `settings.local.json`.
    pattern: new RegExp(
      [
        `(?<=["'\`@/=(])${INTERNAL_HOST}(?=[:/"'\`,)]|$)`,
        `(?<=\\b(?:host|hostname|server|endpoint|address|addr|url|uri)["']?\\s{0,4}[:=]\\s{0,4})${INTERNAL_HOST}(?=[\\s:/"'\`,)]|$)`,
        `(?<![\\w.-])${INTERNAL_HOST}(?=:\\d{2,5}\\b)`,
      ].join("|"),
      "iu",
    ),
  },
  {
    id: "private-ip",
    description: "a private or link-local IP address",
    pattern:
      /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3})\b/u,
  },
  {
    id: "private-repository-link",
    description: "a link to a private repository of the organization",
    pattern:
      /(?:github\.com[/:]|api\.github\.com\/repos\/|raw\.githubusercontent\.com\/|objects\.githubusercontent\.com\/|ghcr\.io\/)IntraverseGame\/(?!se-admin\b|se-client-kit\b)[A-Za-z0-9._-]+/iu,
  },
  {
    id: "email-address",
    description: "an email address (use example.com, or a noreply address)",
    pattern:
      /\b([A-Za-z0-9._%+-]{1,64})@([A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,6}\.[A-Za-z]{2,24})\b/u,
    ignore: match =>
      match[1] === "git" || SAFE_EMAIL_DOMAIN.test(match[2] ?? ""),
  },
  {
    id: "local-absolute-path",
    description: "a personal local path (it names a person)",
    pattern:
      /(?:\/Users\/(?!runner\/|Shared\/)[A-Za-z0-9._-]+\/|\/home\/(?!runner\/)[A-Za-z0-9._-]+\/|[A-Z]:\\Users\\[A-Za-z0-9._-]+\\|\/private\/(?:var|tmp)\/[A-Za-z0-9._-]+|(?<![\w.~-])\/var\/folders\/[A-Za-z0-9._-]+|(?<![\w.~-])\/root\/[A-Za-z0-9._-]+)/u,
  },
  {
    id: "ai-attribution",
    description: "attribution to an AI model or agent",
    // Anywhere in a line: a code comment, a quote, a list item, an HTML comment.
    pattern: new RegExp(
      [
        `\\b(?:${ATTRIBUTION_VERBS})\\s+(?:with|by|using|via|from|through)\\s+(?:the\\s+help\\s+of\\s+)?\\[?(?:${ATTRIBUTION_TOOLS}|an?\\s+(?:ai|llm|agent)|ai\\s+assistant)\\b`,
        `\\bwith\\s+(?:the\\s+)?(?:help|assistance|aid|support)\\s+(?:of|from)\\s+(?:an?\\s+)?(?:${ATTRIBUTION_TOOLS}|ai|llm|agent)\\b`,
        `\\bpowered\\s+by\\s+(?:${ATTRIBUTION_TOOLS})\\b`,
        `\\b(?:co-authored|${ATTRIBUTION_TRAILERS})-by\\s*:.{0,200}?(?:\\b(?:${ATTRIBUTION_TOOLS})\\b|\\[bot\\])`,
        "noreply@anthropic\\.com",
      ].join("|"),
      "iu",
    ),
  },
];

export const contentRules: readonly ContentRule[] = [
  ...baseRules,
  ...extraRules,
];

/**
 * Rules that no inline marker and no allowlist entry may excuse: a match is a
 * credential, or the shape of one (the rules marked `heuristic` read names and
 * values and can be wrong), or a path that must never be tracked. A false
 * positive here is fixed by changing the rule or the fixture (build a test
 * secret from pieces at run time), in review, never by an exception.
 */
export const NEVER_ALLOWED: ReadonlySet<string> = new Set([
  "private-key-block",
  "aws-access-key-id",
  "github-token",
  "npm-token",
  "slack-token",
  "google-api-key",
  "stripe-key",
  "ai-provider-key",
  "provider-token",
  "chat-webhook-or-bot-token",
  "jwt",
  "bearer-token",
  "basic-auth",
  "cookie-value",
  "url-credentials",
  "connection-string-password",
  "secret-assignment",
  "secret-assignment-bare",
  "env-secret-assignment",
  "private-key-hex",
  ...extraNeverAllowed,
  "npmrc-auth-token",
  "env-file",
  "key-or-certificate-file",
  "credentials-file",
]);
