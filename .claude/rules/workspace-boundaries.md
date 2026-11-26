# Workspace Boundaries

## This Repo (read + write)

| Path | Purpose |
|------|---------|
| `specs/` | All spec files — the primary output of this repo |
| `schemas/` | JSON Schema for spec validation |
| `scripts/` | Validation and audit scripts |
| `test_cases/` | Generated test case CSV files |
| `.claude/` | Claude configuration, rules, and hooks |

## Registered Source Codebases (read-only)

Paths are declared in `specs/mappings/frontend-source.yaml` and `specs/mappings/backend-source.yaml`.

**Allowed operations against source codebases:**
- `Glob` — find files by pattern
- `Grep` — search for text
- `Read` — read file contents

**Forbidden operations against source codebases:**
- `Write`, `Edit`, `Bash` commands that modify files
- Running build tools, test runners, or package managers inside those paths
