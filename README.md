# Test Case Automation Boilerplate

A Claude-agent-powered framework for generating and maintaining structured QA test cases from source code. Claude reads your registered frontend and backend codebases, produces YAML spec files, and generates test case CSVs from Jira tickets — all governed by validation hooks that catch errors automatically.

---

## Table of Contents

1. [How It Works](#how-it-works)
2. [Prerequisites](#prerequisites)
3. [Project Structure](#project-structure)
4. [Step-by-Step Setup](#step-by-step-setup)
5. [Core Workflow](#core-workflow)
6. [Claude Commands Reference](#claude-commands-reference)
7. [Spec File Anatomy](#spec-file-anatomy)
8. [Shared Components](#shared-components)
9. [Validation & Hooks](#validation--hooks)
10. [Governance Rules](#governance-rules)
11. [Adding a New Module](#adding-a-new-module)
12. [Troubleshooting](#troubleshooting)

---

## How It Works

```
Source Code (Frontend / Backend)
        │
        │  Claude reads (Glob / Grep / Read — never writes)
        ▼
  YAML Spec Files  ──────────────────────────────────────────
  specs/modules/   ← business rules, fields, flows, scenarios  │
        │                                                        │
        │  /generate-test-case <TICKET_ID>                      │
        ▼                                                        │
  Test Case CSVs                              Jira Ticket ──────┘
  test_cases/<module>/<group>.csv
```

Claude acts as the author. It reads source code, writes specs, and generates test cases. You review and approve. Hooks validate every file Claude writes — if a spec has errors, Claude fixes them (up to 2 retries) before asking you for help.

---

## Prerequisites

| Requirement | Version | Notes |
|-------------|---------|-------|
| Node.js | 18+ | Required to run validation scripts |
| Claude Code CLI | Latest | `npm install -g @anthropic-ai/claude-code` |
| Atlassian account | — | For Jira/Confluence MCP integration |
| Git | Any | For tracking spec changes |

---

## Project Structure

```
.
├── .mcp.json                          ← MCP server config (Atlassian/Jira)
├── .gitignore
├── CLAUDE.md                          ← Claude's instruction file (auto-loaded)
├── README.md                          ← This file
├── package.json
│
├── .claude/
│   ├── settings.json                  ← Permissions + hook wiring
│   ├── hooks/
│   │   ├── guard-protected-paths.js   ← Blocks writes to source codebases
│   │   └── post-spec-audit.js         ← Validates spec after every edit
│   └── rules/
│       ├── spec-governance.md         ← Authoring rules Claude must follow
│       ├── test-scenario-grouping.md  ← How test_scenario_groups work
│       └── workspace-boundaries.md    ← Read/write boundary definitions
│
├── schemas/
│   └── spec-schema.json               ← JSON Schema for spec validation
│
├── scripts/
│   └── validate-specs.js              ← CLI validator (also called by hooks)
│
├── specs/
│   ├── INDEX.md                       ← Maturity registry of all spec files
│   ├── components/                    ← Shared UI/behavior component specs
│   │   ├── table.component.yaml
│   │   ├── left-hand-side-filter.component.yaml
│   │   └── date-field.component.yaml
│   ├── mappings/
│   │   ├── frontend-source.yaml       ← Registered frontend path (set by /set-source)
│   │   └── backend-source.yaml        ← Registered backend path (set by /set-source)
│   ├── modules/
│   │   ├── <module-family>/
│   │   │   └── <sub-module>.yaml      ← Primary spec per sub-module
│   │   └── common/
│   │       └── <module-family>/
│   │           └── common-*.yaml      ← Module-wide shared rules
│   └── templates/
│       ├── submodule-spec.template.yaml
│       ├── component-spec.template.yaml
│       └── SPEC-CHECKLIST.md
│
└── test_cases/
    └── <module>/
        └── <scenario-group>.csv       ← Generated test cases
```

---

## Step-by-Step Setup

### Step 1 — Clone and install dependencies

```bash
git clone <your-repo-url>
cd "Test Case Automation Boilerplate"
npm install
```

### Step 2 — Authorize the Atlassian MCP connection

The `.mcp.json` registers Jira and Confluence via the Atlassian MCP server.

1. Open Claude Code in this folder: `claude`
2. Run `/mcp` to see connected servers
3. If Atlassian shows as unauthorized, go to your [claude.ai connector settings](https://claude.ai) and authorize it, or run the OAuth flow in an interactive Claude Code session
4. Confirm the connection: Claude should be able to call `mcp__atlassian__atlassianUserInfo`

### Step 3 — Verify the validator works

```bash
npm run validate
# Expected: "All 1 spec(s) valid."
```

### Step 4 — Open the project in Claude Code

```bash
claude
```

Claude automatically loads `CLAUDE.md` and `.claude/rules/` on startup. The hooks in `.claude/settings.json` activate immediately — no extra configuration needed.

### Step 5 — Register your source codebases

Tell Claude where your frontend and backend repos live. This writes to `specs/mappings/` and is used by the guard hook to protect those paths from accidental writes.

```
/set-source --frontend "C:\path\to\your\frontend-repo"
/set-source --backend  "C:\path\to\your\backend-repo"
```

Or both at once:

```
/set-source --fullstack "C:\path\to\frontend" "C:\path\to\backend"
```

Verify by opening `specs/mappings/frontend-source.yaml` — it should now show your path, branch, and detected stack info.

---

## Core Workflow

Once setup is complete, the day-to-day flow has four steps:

### 1. Sync a spec from source code

Claude reads your source code (read-only) and writes a YAML spec capturing the module's fields, validation rules, business logic, flows, and test scenarios.

```
# Single sub-module — fullstack (recommended):
/sync-spec-from-source --fullstack "Module Name" "Sub-Module Name"

# Frontend only:
/sync-spec-from-source --frontend "Module Name" "Sub-Module Name"

# Backend only:
/sync-spec-from-source --backend "Module Name" "Sub-Module Name"

# Whole module (all sub-modules + shared common spec):
/sync-spec-from-source --fullstack --module "Module Name"
```

Output: `specs/modules/<module-family>/<sub-module>.yaml`

The post-write hook validates the file immediately. If there are errors, Claude auto-fixes them (up to 2 attempts) before returning control to you.

### 2. Audit the spec for completeness

```
/spec-checklist specs/modules/<family>/<sub-module>.yaml
```

Claude checks the spec against the checklist in `specs/templates/SPEC-CHECKLIST.md` and flags any missing sections, undeclared temporal constraints, unmatched component inheritance keys, etc.

### 3. Generate test cases from a Jira ticket

Once a spec exists and a Jira ticket is ready:

```
/generate-test-case PROJ-1234
```

Claude fetches the ticket from Jira (via MCP), reads the relevant spec, and generates test case rows grouped by `test_scenario_groups`. Output lands in:

```
test_cases/<module>/<scenario-group-slug>.csv
```

### 4. Update the spec when a ticket changes business rules

```
/update-business-rules PROJ-1234
```

Claude reads the ticket, identifies which spec files are affected, applies the rule changes, and re-audits.

---

## Claude Commands Reference

| Command | When to use |
|---------|------------|
| `/set-source --frontend\|--backend\|--fullstack` | First-time setup or when source paths change |
| `/sync-spec-from-source --frontend\|--backend\|--fullstack "Module" "Sub-Module"` | Create or refresh a spec from source code |
| `/sync-spec-from-source --fullstack --module "Module"` | Sync an entire module's sub-modules in one pass |
| `/onboard-module-spec` | Create a spec from screenshots/notes when source code is unavailable |
| `/spec-checklist <spec-file>` | Audit a spec for completeness before marking it `review` |
| `/generate-test-case <TICKET_ID>` | Generate test case CSVs from a Jira ticket |
| `/update-business-rules <TICKET_ID>` | Apply business rule changes from a Jira ticket to specs |
| `/diff-with-main` | Pre-PR check — shows spec changes vs. main branch |

---

## Spec File Anatomy

Every sub-module spec (`specs/modules/<family>/<sub-module>.yaml`) follows this structure:

```yaml
# ── Identity (all required) ───────────────────────────────────────────────────
id: SUB_MY_MODULE               # Must start with SUB_
module: My Module
sub_module: Dashboard
owner: QA
version: 1.0.0                  # Semver
status: draft                   # draft | review | approved

# ── Purpose ───────────────────────────────────────────────────────────────────
purpose: |
  Why this sub-module exists and what business outcome it supports.

# ── Data Population (omit if not applicable) ──────────────────────────────────
data_population_rules:
  source_systems:
    - name: db.some_view
      role: Primary data source
  eligibility_rules:
    - Rule that determines which records appear in this queue.

# ── Component Inheritance (must match depends_on_components exactly) ───────────
component_inheritance:
  table:
    inherit_from: specs/components/table.component.yaml
    module_defines:
      - Module-specific column exceptions

# ── Business Rules ────────────────────────────────────────────────────────────
business_rules:
  - id: BR-001
    statement: The rule.
    priority: High   # High | Medium | Low

# ── Fields ────────────────────────────────────────────────────────────────────
fields:
  - name: Status
    type: text           # text | number | date | boolean | select | multi-select | textarea
    required: true
  - name: Due Date
    type: date
    required: false
    variant: strict-date          # strict-date | date-range | month-year
    temporal_constraint: future-only  # past-only | future-only | any  ← NEVER omit on interactive dates
  - name: Created Date
    type: date
    display_only: true            # render-only columns: no temporal_constraint needed

# ── Flows (happy paths) ───────────────────────────────────────────────────────
flows:
  - id: FL-001
    name: Submit a record
    preconditions: [User has write access]
    steps: [Open form, fill required fields, submit]
    expected: [Save succeeds, record appears in list]

# ── Negative & Edge Scenarios ─────────────────────────────────────────────────
negative_scenarios:
  - id: NG-001
    condition: Required field empty
    expected: [Submission blocked, validation message shown]

edge_scenarios:
  - id: ED-001
    condition: Field at max length boundary
    expected: [Value accepted]

# ── Test Scenario Groups (controls CSV export) ────────────────────────────────
test_scenario_groups:
  - prefix: "Status Filter"
    covers: [BR-001, FL-001, NG-001]

# ── Component Dependencies (must match component_inheritance keys exactly) ─────
depends_on_components:
  - table
```

See `specs/templates/submodule-spec.template.yaml` for the full annotated template.

---

## Shared Components

Shared components live in `specs/components/`. They define behavior that is identical across multiple modules. Sub-module specs **inherit** these — they never copy rules from them.

| Component file | What it covers |
|----------------|---------------|
| `table.component.yaml` | Column display, row selection, sorting, empty-state |
| `left-hand-side-filter.component.yaml` | Filter panel variants: multi-select, date-range, keyword, numeric range |
| `date-field.component.yaml` | Temporal constraint rules, display-only vs. interactive date fields |

### How inheritance works

```yaml
# In your sub-module spec:
component_inheritance:
  table:
    inherit_from: specs/components/table.component.yaml
    module_defines:
      - Only what's specific to this module

depends_on_components:
  - table   # must match the key above exactly
```

The validator enforces that `component_inheritance` keys and `depends_on_components` entries are identical. Missing or extra entries fail validation.

### Adding a new shared component

1. Copy `specs/templates/component-spec.template.yaml`
2. Save as `specs/components/<name>.component.yaml`
3. Add an entry to `specs/INDEX.md`
4. Reference it in sub-module specs via `component_inheritance`

---

## Validation & Hooks

### Manual validation

```bash
npm run validate            # validate all module specs
npm run validate:verbose    # same, with per-file OK/FAIL output

# Validate a single file:
node scripts/validate-specs.js specs/modules/my-module/dashboard.yaml
```

### What the validator checks

| Check | Description |
|-------|-------------|
| JSON Schema | Required fields, ID patterns, semver format, status enum |
| Duplicate IDs | No two BR/FL/NG/ED items share the same ID in one file |
| `test_scenario_groups` cross-ref | Every ID in `covers` must exist in the same spec |
| Component sync | `depends_on_components` must exactly match `component_inheritance` keys |

### Hooks (automatic, fires on every Claude edit)

| Hook | Trigger | What it does |
|------|---------|--------------|
| `guard-protected-paths.js` | PreToolUse Write/Edit | Blocks writes to registered source codebases and `.claude/` config for non-owners |
| `post-spec-audit.js` | PostToolUse Write/Edit | Runs the validator; auto-blocks Claude and requests a fix (max 2 retries); escalates to human review if still failing |

The hooks are wired in `.claude/settings.json` and activate automatically when this project is open in Claude Code.

---

## Governance Rules

### The three golden rules

1. **Never write to source codebases.** Claude may only `Glob`, `Grep`, and `Read` inside registered source paths. The guard hook enforces this automatically.

2. **Server validation wins.** When frontend and backend express conflicting constraints for the same field, the backend constraint is authoritative.

3. **Every interactive date field needs `temporal_constraint`.** `past-only`, `future-only`, or `any` — never leave it absent.

### Where requirements live

```
specs/modules/<family>/<sub-module>.yaml     ← sub-module-specific rules only
specs/modules/common/<family>/               ← rules shared across the whole module family
specs/components/*.component.yaml            ← UI behavior shared across ALL modules
```

A rule must live in exactly one place. Sub-module specs `map_ref` common rules — they never duplicate them.

Full details: `.claude/rules/spec-governance.md`

---

## Adding a New Module

### 1. Create the folder structure

```
specs/modules/<new-module>/
specs/modules/common/<new-module>/
test_cases/<new-module>/
```

### 2. Sync the first sub-module spec

```
/sync-spec-from-source --fullstack "New Module" "Dashboard"
```

### 3. Create the common spec (if the module has multiple sub-modules)

```
specs/modules/common/<new-module>/common-<new-module>.yaml
```

Move any rules that apply to ALL sub-modules here. Sub-modules reference them with `map_ref`.

### 4. Audit

```
/spec-checklist specs/modules/<new-module>/dashboard.yaml
```

### 5. Update the index

Add an entry to `specs/INDEX.md` with the file path and current maturity status.

### 6. Generate test cases

```
/generate-test-case PROJ-1234
```

---

## Troubleshooting

### `npm run validate` fails with a parse error

The spec has invalid YAML. Common causes:
- Double-quoted strings containing special characters — use single quotes or plain strings instead
- Wrong indentation on list items (YAML uses 2-space indent)
- Missing colon after a key

Fix the YAML and re-run.

### Hook fires but Claude keeps editing a protected path

Check that `specs/mappings/frontend-source.yaml` or `backend-source.yaml` has the correct `path:` value. The guard hook reads those files at runtime — a blank `path:` means no source codebase is registered and the hook can't protect it.

### Atlassian MCP not connecting

1. Run `/mcp` inside Claude Code to see server status
2. If the Atlassian server shows as unauthorized, re-authorize via your [claude.ai connector settings](https://claude.ai)
3. The `.mcp.json` uses the v2 endpoint (`https://mcp.atlassian.com/v2/mcp`) — ensure your connector was added with that URL

### Spec audit keeps failing after 2 retries

The hook will post the full error list in chat and stop editing. Read the errors carefully:
- **Duplicate ID** — two rules share the same `BR-XXX` / `FL-XXX` id; rename one
- **Unknown ID in `covers`** — a `test_scenario_groups` entry references an ID that doesn't exist in this spec; fix the covers list
- **Component sync mismatch** — `component_inheritance` keys and `depends_on_components` entries don't match; make them identical

Run `npm run validate:verbose` to see the full error list locally.

### Validator says "component_inheritance has X but depends_on_components does not"

Add the missing key to `depends_on_components`, or remove it from `component_inheritance`. They must be identical sets.

---

## Contributing

1. Branch from `main`
2. Make spec or script changes
3. Run `npm run validate` — fix any errors before committing
4. Run `/diff-with-main` in Claude Code for a pre-PR review
5. Open a PR — the CI validator will re-run on the changed files
