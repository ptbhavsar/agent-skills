# Supply Chain Blocker - Claude Skill

## Purpose
Parse security advisories and block affected packages in Cloudsmith using MCP tools.

## When to Activate

Use this skill when the user:
- Shares a security advisory URL (GitHub, Snyk, NVD, OSV, Socket.dev)
- Reports a compromised or malicious package
- Mentions CVE, vulnerability, malware, or supply chain attack
- Asks to block specific package versions in Cloudsmith

## Cloudsmith Configuration

```yaml
organization: YOUR_ORG_NAME
# Repositories are NOT ecosystem-specific. Common patterns:
repositories:
  - prod          # Production packages
  - nonprod       # Non-production packages
  - staging       # Staging environment
```

**Note:** Always ask the user which repository to use.

## Workflow

### 1. Parse the Advisory

If user provides a URL, use WebFetch to retrieve and extract:
- Package name(s)
- Affected version(s) or version ranges
- Package ecosystem (npm, pypi, maven, docker, etc.)
- CVE ID (if available)
- Severity level
- Summary of vulnerability

### 2. Confirm with User

Before blocking, confirm extracted information:

```
I found the following affected packages:

**Incident:** [CVE-ID or description]
**Severity:** [critical/high/medium/low]

| Package | Ecosystem | Affected Versions |
|---------|-----------|-------------------|
| package-name | npm | 1.0.0, 1.0.1 |

**Source:** [advisory URL]

Should I proceed to block these in Cloudsmith?
- Organization: [confirm org]
- Repository: [confirm repo]
```

### 3. Search for Packages

Use `cloudsmith_package_search` MCP tool:
```
org: [organization]
repo: [repository]
query: "name:[package] AND version:[version]"
```

### 4. Create Deny Policy

Use `cloudsmith_create_package_deny_policy` MCP tool:
```
org: [organization]
repo: [repository]
name: "Block [package] ([CVE-ID])"
package_query_string: "name:[package] AND version:[version]"
description: "[Summary]\n\nCVE: [id]\nSeverity: [level]\nSource: [url]\n\nBlocked by Supply Chain Blocker"
enabled: true
```

### 5. Report Results

```
## Supply Chain Block Complete

**Package:** [name]
**Versions Blocked:** [versions]
**Policy ID:** [id]
**Repository:** [org]/[repo]

The package can no longer be downloaded.
```

## Supported Advisory Sources

| Source | URL Pattern |
|--------|-------------|
| GitHub | `github.com/advisories/GHSA-*` |
| Snyk | `snyk.io/vuln/SNYK-*` |
| NVD | `nvd.nist.gov/vuln/detail/CVE-*` |
| OSV | `osv.dev/vulnerability/*` |
| Socket | `socket.dev/*` |

## Version Query Formats

| Type | Cloudsmith Query |
|------|------------------|
| Exact | `name:pkg AND version:1.0.0` |
| Range | `name:pkg AND version:>=1.0.0,<2.0.0` |
| Less than | `name:pkg AND version:<2.0.0` |
| By hash | `sha256:abc123...` |
| All versions | `name:pkg` |

## Required MCP Tools

- `cloudsmith_package_search` - Search packages (required)
- `cloudsmith_create_package_deny_policy` - Create block policy (required)
- `cloudsmith_list_package_deny_policies` - List policies (optional)
- `cloudsmith_quarantine_package` - Quarantine package (optional)
