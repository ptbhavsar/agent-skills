# Supply Chain Blocker Skill

Parse security advisories and automatically block affected packages in Cloudsmith.

## Overview

This skill enables AI agents to:
1. Parse security advisories from trusted sources (GitHub, Snyk, NVD, OSV, Socket.dev)
2. Extract affected package information (name, versions, ecosystem, CVE)
3. Block vulnerable packages using Cloudsmith MCP tools

## Quick Start

### Installation

```bash
npx skills add your-username/supply-chain-blocker
```

This installs the skill for all supported agents automatically.

### Usage

```
Block packages from this advisory: https://github.com/advisories/GHSA-xxxx-yyyy-zzzz
```

Or directly:

```
Block npm package lodash versions <4.17.21 in my-org/prod
```

## Prerequisites

### Cloudsmith MCP Server

You need the Cloudsmith MCP server configured with these tools:

| Tool | Required | Purpose |
|------|----------|---------|
| `cloudsmith_package_search` | Yes | Search for packages |
| `cloudsmith_create_package_deny_policy` | Yes | Create deny policies |
| `cloudsmith_list_package_deny_policies` | No | List existing policies |
| `cloudsmith_quarantine_package` | No | Quarantine packages |

### MCP Configuration

Example for Claude Code (`~/.claude/mcp.json`):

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

## Files

```
skills/supply-chain-blocker/
├── SKILL.md                 # Skill definition (primary)
├── README.md                # This file
├── USAGE_GUIDE.md           # Detailed usage instructions
├── PUBLISHING_GUIDE.md      # How to publish skills
└── archive/
    └── manual-installation/ # Agent-specific files for manual setup
```

## Agent-Specific Usage

### Via skills.sh (Recommended)

Works with **all agents** - Claude Code, Cursor, GitHub Copilot, Cline, Windsurf, and more:

```bash
npx skills add your-username/supply-chain-blocker
```

The skill is automatically installed to the correct location for each agent.

### Claude Code

**Verify installation:**
```bash
npx skills list
```

**Test:**
```
Block packages from https://github.com/advisories/GHSA-xxxx-yyyy-zzzz
```

**Manual setup (if needed):** See `archive/manual-installation/README.md`

### GitHub Copilot

**After skills.sh installation**, the skill is available in Copilot Chat.

**Test in VS Code:**
```
@workspace Block the vulnerable package lodash <4.17.21
```

**Manual setup options:**
- Per-repository: Copy `.github/copilot-instructions.md` to your repo
- Global: Reference `copilot-skill.md` in VS Code settings

See `archive/manual-installation/README.md` for details.

### Cursor

**After skills.sh installation**, skill is in `.cursor/skills/`.

**Test:**
```
Block npm package event-stream version 3.3.6
```

### Cline

**After skills.sh installation**, skill is in `.cline/skills/`.

**Test:**
```
CVE-2021-44228 affects log4j <2.17.0, block it
```

## Examples

### Block from Advisory URL

```
User: Block packages from https://github.com/advisories/GHSA-jfh8-c2jp-5v3q

Agent:
1. Fetches advisory
2. Extracts: lodash, npm, <4.17.21, CVE-2021-23337
3. Confirms with user
4. Creates deny policy in Cloudsmith
5. Reports success
```

### Block Specific Package

```
User: Block npm package event-stream version 3.3.6 in acme/prod - malware

Agent:
1. Confirms details
2. Searches for package
3. Creates deny policy
4. Reports blocked
```

### Block by Hash

```
User: Block SHA256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855

Agent:
1. Confirms hash
2. Creates policy with hash query
3. Reports success
```

### Block Version Range

```
User: Block all log4j versions below 2.17.0 - CVE-2021-44228

Agent:
1. Confirms: log4j, maven, <2.17.0
2. Creates policy: name:log4j AND version:<2.17.0
3. Reports blocked
```

## Supported Advisory Sources

| Source | URL Pattern |
|--------|-------------|
| GitHub Security | `github.com/advisories/GHSA-*` |
| Snyk | `snyk.io/vuln/SNYK-*` |
| NVD | `nvd.nist.gov/vuln/detail/CVE-*` |
| OSV | `osv.dev/vulnerability/*` |
| Socket.dev | `socket.dev/*` |

## Cloudsmith Query Reference

| Type | Query Format |
|------|--------------|
| Exact version | `name:pkg AND version:1.0.0` |
| Version range | `name:pkg AND version:>=1.0.0,<2.0.0` |
| Less than | `name:pkg AND version:<2.0.0` |
| All versions | `name:pkg` |
| By SHA256 | `sha256:hash...` |
| Docker tag | `name:image AND tag:latest` |

## Documentation

- [USAGE_GUIDE.md](./USAGE_GUIDE.md) - Detailed installation and usage
- [PUBLISHING_GUIDE.md](./PUBLISHING_GUIDE.md) - How to publish your own skills
- [archive/manual-installation/](./archive/manual-installation/) - Manual setup files

## Publishing

To publish this skill to skills.sh:

```bash
git init
git add .
git commit -m "Supply chain blocker skill"
gh repo create supply-chain-blocker --public --push
```

Users can then install with:
```bash
npx skills add your-username/supply-chain-blocker
```

## License

MIT
