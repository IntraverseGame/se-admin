# Security policy

`se-admin` is the internal staff and admin panel of SuperEngine, a real-money
game engine. A vulnerability here can expose staff sessions or let someone act
on the platform, so please report it privately and give us time to fix it before
you disclose it.

## Reporting a vulnerability

Use **GitHub private vulnerability reporting**: open the **Security** tab of
this repository and choose **Report a vulnerability**. Only the maintainers see
it.

**Do not** put exploit details, proof-of-concept code, keys, tokens, session
cookies, or personal data in a public issue, pull request, discussion, or
comment. This repository is public: what is posted cannot be taken back.

If you found a **secret or private data committed to this repository**, report
it the same way and do not copy it into the report; say where it is. We treat it
as leaked and rotate it.

## What to include

- What you found and where (file, route, commit, or version).
- How to reproduce it, and what an attacker could do.
- Whether it needs a signed-in staff account, and with which role.
- Your preferred credit (name or handle), or that you want none.

## What to expect

- Acknowledgement within **3 business days**.
- An assessment and severity within **10 business days**.
- Regular updates, a fix by severity, and a coordinated disclosure date agreed
  with you. We credit reporters who want it.
- No legal action against good-faith research that follows this policy: you test
  only your own accounts and data, avoid privacy harm and disruption, do not
  access or modify other people's data, and report promptly.

## Scope

In scope: the code, configuration, build, and workflows in this repository, and
what is built from it (cross-site scripting, header and CSP weaknesses, unsafe
storage of credentials, authorization handled wrongly in the client,
supply-chain weaknesses in dependencies or workflows, secrets or private data in
the repository or its history).

Out of scope: the SuperEngine backend and any deployment, host, or third-party
service (if a finding crosses into them, tell us and we will pass it on); social
engineering; denial of service by traffic volume; findings that need a
compromised device; and reports from automated scanners with no demonstrated
impact.

## Supported versions

The project is pre-release. Only the latest commit on `main` is supported.

## Our own safeguards

Secret scanning with push protection, a content scanner in CI and in a git hook,
CodeQL, dependency review, pinned and least-privilege workflows, and a strict
Content Security Policy are described in
[`specs/security.md`](./specs/security.md).
