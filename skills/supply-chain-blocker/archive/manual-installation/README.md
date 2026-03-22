# Manual Installation Files (Archive)

These files are for **manual installation only** - when you cannot or prefer not to use skills.sh.

> **Recommended:** Use `npx skills add` with the main `SKILL.md` instead. It works with all agents automatically.

## When to Use These Files

Use these files only if:
- You don't have access to npx/npm
- Your organization blocks skills.sh
- You need custom modifications per agent
- You're working in an air-gapped environment

## Files

| File | Agent | How to Use |
|------|-------|------------|
| `claude-skill.md` | Claude Code | Copy to `CLAUDE.md` or `~/.claude/CLAUDE.md` |
| `copilot-skill.md` | GitHub Copilot | Reference in VS Code `settings.json` |
| `.github/copilot-instructions.md` | GitHub Copilot | Copy `.github/` folder to your repository |

## Installation Instructions

### Claude Code

**Option 1: Project-level**
```bash
cat claude-skill.md >> /path/to/your/project/CLAUDE.md
```

**Option 2: Global**
```bash
cat claude-skill.md >> ~/.claude/CLAUDE.md
```

### GitHub Copilot (Global via VS Code)

Add to VS Code `settings.json`:
```json
{
  "github.copilot.chat.codeGeneration.instructions": [
    {
      "file": "/absolute/path/to/copilot-skill.md"
    }
  ]
}
```

### GitHub Copilot (Per-Repository)

```bash
cp -r .github /path/to/your/repository/
```

Copilot automatically reads `.github/copilot-instructions.md`.

## Comparison: Manual vs skills.sh

| Aspect | Manual | skills.sh |
|--------|--------|-----------|
| Setup | Copy files manually | `npx skills add` |
| Updates | Manual re-copy | `npx skills update` |
| Multi-agent | Separate file per agent | Single SKILL.md |
| Discovery | None | Marketplace search |

## Recommendation

Unless you have specific requirements, use the main `SKILL.md` with skills.sh:

```bash
npx skills add owner/supply-chain-blocker
```

This automatically installs for all your configured agents.
