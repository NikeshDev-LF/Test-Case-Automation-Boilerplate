# Test Case Automation Boilerplate

This repo generates and maintains module/sub-module specs and QA test cases.
Claude reads registered source codebases and produces structured YAML specs
that feed the test-case generation pipeline.

## Registered Source Codebases

Update these files when source paths or branches change.

| Source | Registration file |
|--------|-------------------|
| Frontend | `specs/mappings/frontend-source.yaml` |
| Backend  | `specs/mappings/backend-source.yaml` |

---

## Standard Workflow

```
1. Register source paths (once per codebase, re-run when paths change):
   /set-source --frontend <absolute-path-to-frontend>
   /set-source --backend  <absolute-path-to-backend>
   /set-source --fullstack <frontend-path> <backend-path>

2. Sync a module spec from source:
   /sync-spec-from-source --frontend  "Module Name" "Sub-Module Name"
   /sync-spec-from-source --backend   "Module Name" "Sub-Module Name"
   /sync-spec-from-source --fullstack "Module Name" "Sub-Module Name"

   Sync a whole module (all sub-modules + common specs):
   /sync-spec-from-source --fullstack --module "Module Name"

3. Audit the spec for completeness:
   /spec-checklist specs/modules/<family>/<sub-module>.yaml

4. Generate test cases once a Jira ticket exists:
   /generate-test-case <TICKET_ID>
```

---

## Commands Reference

| Command | Purpose |
|---------|---------|
| `/set-source --frontend\|--backend\|--fullstack` | Register source codebase path(s) |
| `/sync-spec-from-source` | Draft/update a sub-module spec from registered source code |
| `/onboard-module-spec` | Create/update a spec from screenshots and hand-typed notes (no source code) |
| `/spec-checklist` | Audit a spec for completeness |
| `/generate-test-case` | Generate functional test cases from a Jira ticket |
| `/update-business-rules` | Apply business-rule changes from a Jira ticket to spec file(s) |
| `/diff-with-main` | Pre-PR diff check |

---

## Key Governance Rules (quick reference)

- **Read-only against source codebases.** `Glob`/`Grep`/`Read` only. Never `Write`, `Edit`, or run commands that modify them.
- **Server validation wins** when frontend and backend conflict on the same field constraint.
- **Every date-typed interactive field must carry `temporal_constraint`** (`past-only`, `future-only`, or `any`). Never leave it absent.
- **Never guess backend logic** from names or comments — record as an open question.
- **Module-wide requirements live once** in `specs/modules/common/<family>/`. Sub-modules `map_ref` and hold only deltas.
- **Component rules are inherited, not restated.** Declare `component_inheritance` and `depends_on_components`; do not copy rules from `.component.yaml` files.
- **Spec audit:** every `Write`/`Edit` under `specs/modules/**` triggers `scripts/hooks/post-spec-audit.js`. Failures are auto-fixed at most **2** times; then Claude stops and asks for human review.

Full governance: `.claude/rules/spec-governance.md`

---

## Spec File Organization

```
specs/
  modules/
    <family>/
      <sub-module>.yaml         ← primary spec per sub-module
    common/
      <family>/
        *.yaml                  ← shared rules/data for the whole module family
  components/
    *.component.yaml            ← shared UI/behavior mechanics across all families
  mappings/
    frontend-source.yaml
    backend-source.yaml
  templates/
    submodule-spec.template.yaml
    component-spec.template.yaml

test_cases/
  <module>/
    <prefix-slug>.csv           ← generated test cases, one file per scenario group

schemas/
  spec-schema.json              ← JSON Schema for sub-module spec validation

scripts/
  validate-specs.js             ← validates all module specs
  hooks/
    post-spec-audit.js          ← post-write audit hook
```
