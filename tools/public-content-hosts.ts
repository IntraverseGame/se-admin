// The hostname rules of the public-content check, built from a list of the
// domains each rule refuses.
//
// A rule here looks for a hostname anywhere in text: a URL, a config value, a
// sentence. It is a scanner pattern, not a URL check, so it is deliberately not
// anchored to a whole string: it must find `https://app.<domain>/path`, a bare
// `<domain>`, and `x.<domain>.example` alike. What it must not do is match a
// different domain that merely contains the name, so each label is bounded and
// the domain is matched on a word boundary at both ends. Building the pattern
// from a list keeps the domains in one place, and each dot is escaped once, here.

/** One DNS label: letters, digits, and hyphens, at most 63 long. */
const LABEL = "[a-z0-9-]{1,63}";

/**
 * At most this many labels in front of the domain (RFC 1035 allows more; no
 * real host here has).
 */
const MAX_PARENT_LABELS = 6;

export type HostnameOptions = {
  /** Match only a host with at least one label before the domain (a subdomain). */
  readonly requireSubdomain: boolean;
};

/** A domain as its labels, in order: `["example", "com"]` is `example.com`. */
export type Domain = readonly string[];

// The labels are joined by an escaped dot here, once. A domain is written as
// labels, not as `a.b` text, so the rule file holds no hostname of its own for
// the scanner to find.
const domainPattern = (domain: Domain): string => domain.join("\\.");

/**
 * A case-insensitive pattern for a hostname that ends in one of `domains`,
 * optionally with subdomains in front of it.
 */
export const hostnameWithin = (
  domains: readonly Domain[],
  options: HostnameOptions,
): RegExp => {
  const parents = `(?:${LABEL}\\.){0,${String(MAX_PARENT_LABELS)}}`;
  const subdomain = options.requireSubdomain
    ? `${LABEL}\\.${parents}`
    : parents;
  const suffix = `(?:${domains.map(domain => domainPattern(domain)).join("|")})`;
  return new RegExp(`\\b${subdomain}${suffix}\\b`, "iu");
};
