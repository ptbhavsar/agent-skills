---
name: supply-chain-blocker
description: Parse security advisories and block affected packages in Cloudsmith using MCP tools. Supports GitHub, Snyk, NVD, OSV, and Socket.dev advisories.
tags:
  - security
  - supply-chain
  - cloudsmith
  - vulnerability
  - cve
agents:
  - claude-code
  - cursor
  - github-copilot
  - cline
  - windsurf
---

# Supply Chain Blocker

Block malicious or vulnerable packages in Cloudsmith based on security advisories.

## When to Use

Activate this skill when the user:
- Shares a security advisory URL (GitHub, Snyk, NVD, OSV, Socket.dev)
- Reports a compromised or malicious package
- Mentions CVE, vulnerability, malware, or supply chain attack
- Asks to block specific package versions in a package registry

## Required MCP Tools

This skill requires the Cloudsmith MCP server with these tools:
- `cloudsmith_package_search` - Search for packages (required)
- `cloudsmith_create_package_deny_policy` - Create deny policies (required)
- `cloudsmith_list_package_deny_policies` - List existing policies (optional)
- `cloudsmith_quarantine_package` - Quarantine packages (optional)

## Workflow

### Step 1: Parse the Security Advisory

If the user provides a URL, fetch and extract:
- Package name(s)
- Affected version(s) or version ranges
- Package ecosystem (npm, pypi, maven, docker, go, etc.)
- CVE ID (if available)
- Severity level (critical, high, medium, low)
- Summary of the vulnerability

Supported advisory sources:
| Source | URL Pattern |
|--------|-------------|
| GitHub Security | `github.com/advisories/GHSA-*` |
| Snyk | `snyk.io/vuln/SNYK-*` |
| NVD | `nvd.nist.gov/vuln/detail/CVE-*` |
| OSV | `osv.dev/vulnerability/*` |
| Socket.dev | `socket.dev/*` |

### Step 2: Confirm with User

Before taking action, confirm the extracted information and ask for the target repository:

```
I found the following affected packages:

**Incident:** [CVE-ID or description]
**Severity:** [critical/high/medium/low]

| Package | Ecosystem | Affected Versions |
|---------|-----------|-------------------|
| package-name | npm | 1.0.0, 1.0.1 |

**Source:** [advisory URL]

To block these packages, I need to know:
- **Organization:** [ask - e.g., "acme-corp"]
- **Repository:** [ask - e.g., "prod", "nonprod", "staging"]

Which repository should I create the deny policy in?
```

**Important:** Always ask for the repository. Cloudsmith repositories are not ecosystem-specific and may be organized by environment (prod/nonprod), team, or other criteria.

### Step 3: Search for Packages

Use the `cloudsmith_package_search` MCP tool:

```
org: [organization]
repo: [repository]
query: "name:[package-name] AND version:[version]"
```

Report what packages were found in the repository.

### Step 4: Create Deny Policy

Use the `cloudsmith_create_package_deny_policy` MCP tool:

```
org: [organization]
repo: [repository]
name: "Block [package-name] ([CVE-ID])"
package_query_string: "name:[package-name] AND version:[version]"
description: |
  [Vulnerability summary]

  CVE: [CVE-ID]
  Severity: [severity]
  Source: [advisory-url]

  Blocked by Supply Chain Blocker Skill
enabled: true
```

### Step 5: Report Results

Provide a clear summary:

```
## Supply Chain Block Complete

**Package:** [name]
**Versions Blocked:** [versions]
**CVE:** [CVE-ID]
**Policy ID:** [policy-id]
**Repository:** [org]/[repo]

These packages can no longer be downloaded from your Cloudsmith repository.
```

## Version Query Formats

Convert version specifiers to Cloudsmith query format:

| Type | Cloudsmith Query |
|------|------------------|
| Exact version | `name:lodash AND version:4.17.20` |
| Version range | `name:lodash AND version:>=4.0.0,<4.17.21` |
| Less than | `name:lodash AND version:<4.17.21` |
| All versions | `name:lodash` |
| By SHA256 hash | `sha256:e3b0c44298fc1c149...` |
| Docker tag | `name:nginx AND tag:1.19` |

## Ecosystem Formats

Map advisory ecosystem names to Cloudsmith package formats:

| Advisory Ecosystem | Cloudsmith Format |
|-------------------|-------------------|
| npm, node | npm |
| pypi, pip, python | python |
| maven, java | maven |
| nuget, dotnet | nuget |
| go, golang | go |
| cargo, rust | cargo |
| rubygems, ruby | ruby |
| docker, container | docker |

**Note:** Cloudsmith repositories are not ecosystem-specific. Always ask the user which repository to use.

## Error Handling

### Package Not Found
```
No packages matching "[package-name]" found in [org]/[repo].

This could mean:
1. The package was never cached in your repository
2. The package name differs in your registry
3. The repository name is incorrect

Would you like me to create a preventive deny policy anyway?
```

### Policy Already Exists
```
A deny policy already exists for [package-name]:
- Policy: [existing policy name]
- Rule: [existing rule]

No action needed - this package is already blocked.
```

### Permission Denied
```
Failed to create deny policy: Permission denied

Please verify:
1. Cloudsmith MCP server is connected
2. API credentials have write permissions
3. Organization and repository names are correct
```

## Examples

### Example 1: Block from Advisory URL
```
User: Block packages from https://github.com/advisories/GHSA-xxxx-yyyy-zzzz

Agent:
1. Fetch advisory URL
2. Extract: lodash, npm, <4.17.21, CVE-2021-23337, high severity
3. Confirm with user, ask for Cloudsmith org/repo
4. Search: cloudsmith_package_search(org, repo, "name:lodash AND version:<4.17.21")
5. Create policy: cloudsmith_create_package_deny_policy(...)
6. Report: "Created policy to block lodash <4.17.21"
```

### Example 2: Direct Package Block
```
User: Block npm package event-stream version 3.3.6, it contains malware

Agent:
1. Confirm: event-stream, npm, 3.3.6, malware
2. Ask for Cloudsmith org/repo
3. Search and create deny policy
4. Report results
```

### Example 3: Block by Hash
```
User: Block any binary with SHA256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855

Agent:
1. Confirm hash value and repository
2. Create policy with query: "sha256:e3b0c44298fc1c149..."
3. Report results
```

### Example 4: Block Version Range
```
User: CVE-2021-44228 affects log4j versions <2.17.0, block them all

Agent:
1. Confirm: log4j, maven, <2.17.0, CVE-2021-44228
2. Ask for Cloudsmith org/repo
3. Create policy with range query
4. Report all blocked versions
```

## Configuration

Cloudsmith repositories can be organized in different ways. Configure your defaults in your agent config (CLAUDE.md, .cursorrules, etc.):

### Option 1: Environment-based repositories

```yaml
cloudsmith:
  organization: your-org-name
  repositories:
    - prod
    - nonprod
    - staging
```

### Option 2: Team-based repositories

```yaml
cloudsmith:
  organization: your-org-name
  repositories:
    - platform
    - frontend
    - backend
    - data
```

### Option 3: Purpose-based repositories

```yaml
cloudsmith:
  organization: your-org-name
  repositories:
    - internal
    - external
    - mirror
```

### Asking for Repository

If no default is configured, always ask the user:

```
Which Cloudsmith repository should I block this package in?
- Organization: [org name]
- Repository: [repo name]
```

If the user wants to block across multiple repositories, create policies in each one.
