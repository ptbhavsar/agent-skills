# Supply Chain Blocker - Usage Guide

Complete guide for installing and using the Supply Chain Blocker skill.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Agent Setup](#agent-setup)
- [Using the Skill](#using-the-skill)
- [Examples](#examples)
- [Troubleshooting](#troubleshooting)
- [Manual Installation](#manual-installation)

---

## Prerequisites

### 1. Cloudsmith Account

- Active Cloudsmith account
- At least one repository configured
- API key with write permissions

### 2. Cloudsmith MCP Server

Configure the MCP server for your agent:

**Claude Code** (`~/.claude/mcp.json`):
```json
{
  "mcpServers": {
    "cloudsmith": {
      "command": "npx",
      "args": ["@cloudsmith/mcp-server"],
      "env": {
        "CLOUDSMITH_API_KEY": "your-api-key"
      }
    }
  }
}
```

**Cursor** (`.cursor/mcp.json`):
```json
{
  "mcpServers": {
    "cloudsmith": {
      "command": "npx",
      "args": ["@cloudsmith/mcp-server"],
      "env": {
        "CLOUDSMITH_API_KEY": "your-api-key"
      }
    }
  }
}
```

### 3. Required MCP Tools

Verify these tools are exposed:

| Tool | Required |
|------|----------|
| `cloudsmith_package_search` | Yes |
| `cloudsmith_create_package_deny_policy` | Yes |
| `cloudsmith_list_package_deny_policies` | Optional |
| `cloudsmith_quarantine_package` | Optional |

---

## Installation

### Via skills.sh (Recommended)

Install for all agents with one command:

```bash
npx skills add your-username/supply-chain-blocker
```

**What happens:**
- Skill is downloaded from GitHub
- Installed to correct location for each configured agent
- Ready to use immediately

### Verify Installation

```bash
npx skills list
```

Should show:
```
supply-chain-blocker    your-username/supply-chain-blocker
```

### Update

```bash
npx skills update supply-chain-blocker
```

### Remove

```bash
npx skills remove supply-chain-blocker
```

---

## Agent Setup

### Claude Code

**Installation location:** `~/.claude/skills/` or project `.claude/skills/`

**Verify:**
```bash
ls ~/.claude/skills/
```

**Test:**
Open Claude Code and ask:
```
Block packages from https://github.com/advisories/GHSA-xxxx-yyyy-zzzz
```

**Expected behavior:**
1. Claude fetches the advisory
2. Parses package details
3. Asks for Cloudsmith org/repo
4. Creates deny policy
5. Reports results

### GitHub Copilot

**Installation location:** `.github/copilot-instructions.md` or VS Code settings

**Verify in Copilot Chat:**
```
What skills do you have for blocking packages?
```

**Test:**
```
@workspace Block npm package lodash versions below 4.17.21
```

### Cursor

**Installation location:** `.cursor/skills/`

**Verify:**
```bash
ls .cursor/skills/
```

**Test:**
In Cursor chat:
```
Block event-stream 3.3.6 - it contains malware
```

### Cline

**Installation location:** `.cline/skills/`

**Test:**
```
CVE-2021-44228 affects log4j, block versions <2.17.0
```

### Windsurf

**Installation location:** `.windsurf/skills/`

**Test:**
```
Block this vulnerability: https://snyk.io/vuln/SNYK-JS-LODASH-567746
```

---

## Using the Skill

### Basic Commands

**Block from advisory URL:**
```
Block packages from this advisory: [URL]
```

**Block specific package:**
```
Block [ecosystem] package [name] version [version] in [org]/[repo]
```

**Block version range:**
```
Block [package] versions [range] - [reason/CVE]
```

**Block by hash:**
```
Block any package with SHA256 [hash]
```

### Workflow

1. **You provide:** Advisory URL or package details
2. **Agent parses:** Extracts package info, versions, CVE
3. **Agent confirms:** Shows what will be blocked
4. **You confirm:** Provide Cloudsmith org/repo
5. **Agent blocks:** Creates deny policies
6. **Agent reports:** Summary of actions taken

### Output Format

```
## Supply Chain Block Complete

**Incident:** CVE-2021-23337
**Severity:** High

| Package | Version | Policy ID | Status |
|---------|---------|-----------|--------|
| lodash  | <4.17.21 | pol_abc123 | ✅ Blocked |

**Repository:** my-org/prod

These packages can no longer be downloaded.
```

---

## Examples

### Example 1: GitHub Advisory

**Input:**
```
Block packages from https://github.com/advisories/GHSA-jfh8-c2jp-5v3q
```

**Agent actions:**
1. Fetches advisory
2. Extracts: `lodash`, npm, `<4.17.21`, CVE-2021-23337, high
3. Shows confirmation
4. Asks: "Which repository? (org/repo)"
5. Searches Cloudsmith
6. Creates deny policy
7. Reports success

---

### Example 2: Snyk Vulnerability

**Input:**
```
Block https://snyk.io/vuln/SNYK-JS-EVENTSTREAM-72638
```

**Agent actions:**
1. Fetches Snyk page
2. Extracts: `event-stream`, npm, `3.3.6`, malicious code
3. Confirms with user
4. Creates policy

---

### Example 3: Direct Package Block

**Input:**
```
Block npm package colors versions 1.4.1 and 1.4.2 in acme-corp/npm-mirror
```

**Agent actions:**
1. Confirms: colors, npm, [1.4.1, 1.4.2], acme-corp/npm-mirror
2. Creates two policies (one per version)
3. Reports both blocked

---

### Example 4: Version Range

**Input:**
```
CVE-2021-44228 affects log4j. Block all versions before 2.17.0 in our maven repo.
```

**Agent actions:**
1. Confirms: log4j, maven, `<2.17.0`, CVE-2021-44228
2. Asks for org/repo if not specified
3. Creates policy: `name:log4j AND version:<2.17.0`
4. Reports blocked

---

### Example 5: Block by Hash

**Input:**
```
Block any binary with SHA256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
```

**Agent actions:**
1. Confirms hash and asks for repository
2. Creates policy: `sha256:e3b0c44298fc1c149...`
3. Reports success

---

## Troubleshooting

### "Skill not found"

**Problem:** Agent doesn't recognize the skill.

**Solutions:**
1. Verify installation: `npx skills list`
2. Reinstall: `npx skills add your-username/supply-chain-blocker`
3. Restart your agent/IDE

---

### "MCP tool not found"

**Problem:** Agent can't access Cloudsmith tools.

**Solutions:**
1. Verify MCP config file exists
2. Check API key is valid
3. Restart agent to reload MCP servers
4. Test MCP connection: `npx @cloudsmith/mcp-server --test`

---

### "Permission denied"

**Problem:** Cloudsmith returns 403.

**Solutions:**
1. Verify API key has write permissions
2. Check organization name is correct
3. Ensure you have access to the repository

---

### "Package not found"

**Problem:** No packages match in Cloudsmith.

**Solutions:**
- Package may not be cached yet
- Create preventive policy anyway:
  ```
  Create deny policy for lodash <4.17.21 even though not cached
  ```

---

### "Cannot parse advisory"

**Problem:** Agent can't extract info from URL.

**Solutions:**
Provide details manually:
```
Block npm package [name] version [version]
CVE: [CVE-ID]
Reason: [description]
Repository: [org]/[repo]
```

---

## Manual Installation

If you cannot use skills.sh, see `archive/manual-installation/README.md` for:

- Claude Code: Copy `claude-skill.md` to `CLAUDE.md`
- GitHub Copilot (global): Reference `copilot-skill.md` in VS Code settings
- GitHub Copilot (per-repo): Copy `.github/` folder to repository

---

## Best Practices

1. **Preview first** - Ask "What would be blocked?" before confirming
2. **Verify details** - Review extracted package info
3. **Test in staging** - Try on non-production repos first
4. **Document** - Include CVE/source in policy descriptions
5. **Audit** - Periodically review deny policies

---

## Next Steps

- [README.md](./README.md) - Quick reference
- [PUBLISHING_GUIDE.md](./PUBLISHING_GUIDE.md) - Create your own skills
- [skills.sh](https://skills.sh/) - Browse more skills
