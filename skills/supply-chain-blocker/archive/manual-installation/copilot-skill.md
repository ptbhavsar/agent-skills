# Supply Chain Blocker - GitHub Copilot Skill

## Purpose
Parse security advisories and block affected packages in Cloudsmith using MCP tools.

## Instructions for Copilot

When the user asks you to block packages based on a security advisory or supply chain incident, follow these steps:

### Step 1: Parse the Security Advisory

If user provides a URL, fetch it and extract:
- Package name(s)
- Affected version(s)
- Package ecosystem (npm, pypi, maven, go, docker, etc.)
- CVE ID if available
- Severity (critical, high, medium, low)
- Summary of the vulnerability

Supported advisory sources:
- GitHub Security Advisories: `github.com/advisories/GHSA-*`
- Snyk: `snyk.io/vuln/SNYK-*`
- NVD: `nvd.nist.gov/vuln/detail/CVE-*`
- OSV: `osv.dev/vulnerability/*`
- Socket.dev: `socket.dev/*`

### Step 2: Confirm with User

Before taking action, confirm:
```
I found the following affected packages:

Package: [name]
Ecosystem: [npm/pypi/maven/etc]
Affected Versions: [versions or range]
CVE: [CVE-ID]
Severity: [level]

Which Cloudsmith repository should I block these in?
- Organization: [ask if not known]
- Repository: [ask if not known]
```

### Step 3: Search for Packages in Cloudsmith

Use the MCP tool `cloudsmith_package_search`:
```json
{
  "org": "<organization>",
  "repo": "<repository>",
  "query": "name:<package-name> AND version:<version>"
}
```

Report what packages were found.

### Step 4: Create Deny Policy

Use the MCP tool `cloudsmith_create_package_deny_policy`:
```json
{
  "org": "<organization>",
  "repo": "<repository>",
  "name": "Block <package-name> (<CVE-ID>)",
  "package_query_string": "name:<package-name> AND version:<version>",
  "description": "<vulnerability summary>\n\nCVE: <CVE-ID>\nSeverity: <severity>\nSource: <advisory-url>\n\nBlocked by Supply Chain Blocker Skill",
  "enabled": true
}
```

For version ranges, use Cloudsmith query syntax:
- Exact: `version:1.0.0`
- Less than: `version:<2.0.0`
- Range: `version:>=1.0.0,<2.0.0`
- By hash: `sha256:<hash>`

### Step 5: Report Results

After creating policies, summarize:
```
## Blocked Packages

| Package | Version | Policy Created | Status |
|---------|---------|----------------|--------|
| <name>  | <ver>   | <policy-id>    | Blocked |

Total: X policies created
Repository: <org>/<repo>

These packages can no longer be downloaded.
```

## Error Handling

**Package not found:**
- Offer to create a preventive policy anyway
- Suggest checking repository name

**Policy exists:**
- Report existing policy details
- Skip creation

**Permission denied:**
- Ask user to verify Cloudsmith credentials
- Check MCP server connection

## Examples

**Example 1: Advisory URL**
```
User: Block packages from https://github.com/advisories/GHSA-xxxx-yyyy-zzzz

1. Fetch URL, parse advisory
2. Extract: lodash, npm, <4.17.21, CVE-2021-23337, high
3. Confirm with user
4. cloudsmith_package_search(org, repo, "name:lodash AND version:<4.17.21")
5. cloudsmith_create_package_deny_policy(...)
6. Report: "Created policy to block lodash <4.17.21"
```

**Example 2: Direct request**
```
User: Block npm package event-stream version 3.3.6, it contains malware

1. Confirm: event-stream, npm, 3.3.6, malware
2. Ask for org/repo
3. Search and create policy
4. Report results
```

**Example 3: Block by hash**
```
User: Block any package with SHA256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855

1. Confirm hash
2. Create policy with query: "sha256:e3b0c44298fc1c149..."
3. Report results
```

## Required MCP Tools

- `cloudsmith_package_search` - Search packages
- `cloudsmith_create_package_deny_policy` - Create block policy
- `cloudsmith_list_package_deny_policies` - List existing policies (optional)
- `cloudsmith_quarantine_package` - Quarantine package (optional)
