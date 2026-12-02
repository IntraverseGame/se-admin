// The rules for hostnames of cloud resources, deployment platforms, and the
// organization's own domains (specs/security/public-content.md). Each is a
// list of the domains it refuses, built by hostnameWithin.

import { hostnameWithin } from "./public-content-hosts.ts";
import type { ContentRule } from "./public-content-rules.ts";

export const hostRules: readonly ContentRule[] = [
  {
    id: "cloud-resource-hostname",
    description: "a cloud resource hostname",
    pattern: hostnameWithin(
      [
        ["amazonaws", "com"],
        ["cloudfront", "net"],
      ],
      {
        requireSubdomain: true,
      },
    ),
  },
  {
    id: "edge-platform-hostname",
    description: "a deployment hostname (Pages, Workers)",
    pattern: hostnameWithin(
      [
        ["pages", "dev"],
        ["workers", "dev"],
      ],
      {
        requireSubdomain: true,
      },
    ),
  },
  {
    id: "organization-hostname",
    description: "a hostname of the organization's own domains",
    pattern: hostnameWithin([["intraverse", "io"]], {
      requireSubdomain: false,
    }),
  },
];
