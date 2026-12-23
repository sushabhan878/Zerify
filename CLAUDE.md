@AGENTS.md

## Claude Code

- Skills: `/verify` (full check before handing off), `/new-endpoint` (backend route checklist).
- Subagents: `code-reviewer`, `security-auditor` (`.claude/agents/`).
- `.claude/rules/` loads automatically for the files each rule covers.
- `.claude/settings.json` denies reading `.env` files and asks before pushes and database commands.
