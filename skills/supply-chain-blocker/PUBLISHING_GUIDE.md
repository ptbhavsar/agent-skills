# Publishing Skills to skills.sh

This guide explains how to create and publish AI agent skills to [skills.sh](https://skills.sh/), the open marketplace for agent skills.

## Table of Contents

- [Overview](#overview)
- [Skill Format](#skill-format)
- [Creating a Skill](#creating-a-skill)
- [Publishing to skills.sh](#publishing-to-skillssh)
- [Best Practices](#best-practices)
- [Updating Skills](#updating-skills)
- [Skill Discovery](#skill-discovery)

---

## Overview

### What is skills.sh?

[skills.sh](https://skills.sh/) is an open ecosystem for AI agent skills created by Vercel. It provides:

- **Standardized format** for defining agent capabilities
- **One-command installation** across 20+ AI agents
- **Community marketplace** for sharing and discovering skills
- **Cross-agent compatibility** (Claude Code, Cursor, Copilot, Cline, etc.)

### How It Works

```
1. Create SKILL.md     →  Define your skill in markdown
2. Push to GitHub      →  Host in a public repository
3. Auto-discovery      →  skills.sh indexes your skill
4. Users install       →  npx skills add owner/repo
```

---

## Skill Format

### SKILL.md Structure

Every skill is defined in a `SKILL.md` file with YAML frontmatter:

```markdown
---
name: my-skill-name
description: A brief description of what this skill does
tags:
  - category1
  - category2
agents:
  - claude-code
  - cursor
  - github-copilot
---

# Skill Title

Instructions for the AI agent to follow.

## When to Use

Describe when this skill should activate.

## Steps

1. First step
2. Second step
3. Third step
```

### Required Fields

| Field | Description | Example |
|-------|-------------|---------|
| `name` | Unique identifier (lowercase, hyphens) | `supply-chain-blocker` |
| `description` | Brief explanation (1-2 sentences) | `Block vulnerable packages in Cloudsmith` |

### Optional Fields

| Field | Description | Example |
|-------|-------------|---------|
| `tags` | Categories for discovery | `[security, npm, vulnerability]` |
| `agents` | Supported AI agents | `[claude-code, cursor]` |
| `version` | Skill version | `1.0.0` |
| `author` | Creator name/handle | `your-username` |
| `license` | License type | `MIT` |
| `metadata.internal` | Hide from discovery | `true` |

### Supported Agents

```yaml
agents:
  - claude-code
  - cursor
  - github-copilot
  - cline
  - windsurf
  - aider
  - continue
  - zed
  - codex
  # ... and more
```

---

## Creating a Skill

### Step 1: Initialize

Use the skills CLI to scaffold:

```bash
npx skills init my-skill-name
```

This creates:
```
my-skill-name/
└── SKILL.md
```

Or create manually:

```bash
mkdir my-skill-name
touch my-skill-name/SKILL.md
```

### Step 2: Define Frontmatter

```yaml
---
name: my-skill-name
description: What your skill does in one sentence
tags:
  - relevant
  - categories
agents:
  - claude-code
  - cursor
  - github-copilot
---
```

### Step 3: Write Instructions

Structure your skill with clear sections:

```markdown
# Skill Name

Brief overview of the skill.

## When to Use

Describe triggers:
- User asks to...
- User mentions...
- User wants to...

## Prerequisites

List requirements:
- Required MCP tools
- API keys needed
- Permissions required

## Workflow

### Step 1: [Action Name]

Detailed instructions for the agent.

### Step 2: [Action Name]

More instructions...

## Examples

### Example 1: [Scenario]

```
User: [example input]
Agent: [expected behavior]
```

## Error Handling

Describe how to handle common errors.
```

### Step 4: Test Locally

Install your skill locally:

```bash
npx skills add ./my-skill-name
```

Verify it works:

```bash
npx skills list
```

Test with your AI agent to ensure it follows instructions correctly.

---

## Publishing to skills.sh

### Step 1: Create GitHub Repository

```bash
cd my-skill-name
git init
git add .
git commit -m "Initial skill"
gh repo create my-skill-name --public --push
```

### Step 2: Repository Structure

Recommended structure:

```
my-skill-name/
├── SKILL.md              # Required: Skill definition
├── README.md             # Optional: Documentation
├── LICENSE               # Optional: License file
├── USAGE_GUIDE.md        # Optional: Detailed usage
└── examples/             # Optional: Example files
    └── ...
```

### Step 3: Auto-Discovery

skills.sh automatically discovers skills by:

1. Crawling GitHub for `SKILL.md` files
2. Indexing based on frontmatter
3. Adding to searchable directory

**No manual submission required** - once your repo is public with a valid `SKILL.md`, it will be indexed.

### Step 4: Verify Publication

Check if your skill appears:

```bash
npx skills search my-skill-name
```

Or visit: `https://skills.sh/?q=my-skill-name`

### Step 5: Installation Test

Verify users can install:

```bash
npx skills add your-username/my-skill-name
```

---

## Best Practices

### Naming

- Use lowercase with hyphens: `supply-chain-blocker`
- Be descriptive but concise: `git-commit-helper`
- Avoid generic names: `helper` ❌, `npm-audit-fixer` ✅

### Description

- One sentence, action-oriented
- Include key capability
- Mention primary use case

```yaml
# Good
description: Block vulnerable packages in Cloudsmith based on security advisories

# Bad
description: A skill for doing security stuff
```

### Instructions

- Be specific and unambiguous
- Use numbered steps
- Include example inputs/outputs
- Handle edge cases

### Error Handling

Always include error handling instructions:

```markdown
## Error Handling

### [Error Name]

**When:** Describe when this occurs
**Response:** What the agent should do
**User message:** What to tell the user
```

### Examples

Include 3-5 realistic examples:

```markdown
## Examples

### Example 1: [Common Use Case]
User: [realistic input]
Agent: [step-by-step behavior]

### Example 2: [Edge Case]
...
```

### Testing

Before publishing:

1. Test with multiple AI agents
2. Verify MCP tool calls work
3. Check error handling
4. Get feedback from others

---

## Updating Skills

### Version Updates

Update the frontmatter version:

```yaml
---
name: my-skill
version: 1.1.0
---
```

### Push Changes

```bash
git add SKILL.md
git commit -m "Update skill to v1.1.0"
git push
```

### Re-indexing

skills.sh periodically re-indexes. For immediate update:

```bash
npx skills refresh your-username/my-skill-name
```

### Deprecation

To deprecate a skill, add to frontmatter:

```yaml
---
name: my-skill
deprecated: true
deprecated_message: "Use new-skill instead"
---
```

---

## Skill Discovery

### Search Locations

The skills CLI searches these directories:

```
./SKILL.md                    # Root
./skills/                     # Skills folder
./.agents/skills/             # Agents folder
./.claude/skills/             # Claude-specific
./.cursor/skills/             # Cursor-specific
./.cline/skills/              # Cline-specific
~/.skills/                    # Global user skills
```

### SEO for Discovery

Optimize for search:

1. **Clear name** - Match what users search for
2. **Descriptive tags** - Include relevant categories
3. **Keywords in description** - Natural language
4. **Quality README** - Explains use cases

### Leaderboard

skills.sh ranks skills by:

- Install count
- Recent installs
- User ratings
- Quality audits

---

## Example: Complete Skill

Here's a complete example:

```markdown
---
name: npm-audit-fixer
description: Automatically fix npm audit vulnerabilities with guided remediation
version: 1.0.0
tags:
  - npm
  - security
  - vulnerabilities
  - audit
agents:
  - claude-code
  - cursor
  - github-copilot
  - cline
author: your-username
license: MIT
---

# NPM Audit Fixer

Automatically analyze and fix npm security vulnerabilities.

## When to Use

Activate when the user:
- Runs `npm audit` and has vulnerabilities
- Asks to fix security issues in package.json
- Mentions CVE or vulnerability in npm packages

## Prerequisites

- Node.js and npm installed
- Access to modify package.json and package-lock.json

## Workflow

### Step 1: Run Audit

Execute `npm audit --json` to get vulnerability data.

### Step 2: Analyze Results

Parse the JSON output to identify:
- Vulnerability severity (critical, high, medium, low)
- Affected packages
- Available fixes

### Step 3: Propose Fixes

Present options to user:
1. Auto-fix with `npm audit fix`
2. Force fix with `npm audit fix --force`
3. Manual update of specific packages

### Step 4: Apply Fixes

Based on user choice, execute the appropriate command.

### Step 5: Verify

Re-run `npm audit` to confirm fixes.

## Examples

### Example 1: Basic Audit Fix

```
User: Fix my npm vulnerabilities

Agent:
1. Runs: npm audit --json
2. Reports: "Found 5 vulnerabilities (2 critical, 3 high)"
3. Asks: "Should I auto-fix or show details first?"
4. User: "Auto-fix"
5. Runs: npm audit fix
6. Reports: "Fixed 4 vulnerabilities. 1 requires manual review."
```

## Error Handling

### Breaking Changes

If `npm audit fix --force` would cause breaking changes:
- Warn user about potential issues
- List affected packages
- Ask for confirmation

### Unfixable Vulnerabilities

If no fix is available:
- Explain why
- Suggest alternatives (different package, ignore, etc.)
```

---

## Resources

- [skills.sh](https://skills.sh/) - Skill marketplace
- [skills CLI](https://github.com/vercel-labs/skills) - CLI tool
- [Skill Examples](https://github.com/vercel-labs/agent-skills) - Official examples
- [MCP Documentation](https://modelcontextprotocol.io/) - MCP reference

---

## Getting Help

- **CLI issues:** `npx skills --help`
- **Publishing issues:** Open issue on GitHub
- **Skill format:** Check official examples
- **Discovery:** Contact skills.sh team
