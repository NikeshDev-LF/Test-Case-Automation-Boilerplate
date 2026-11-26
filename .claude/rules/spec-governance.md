# Spec Governance Rules

## Read / Write Boundaries

- **Read-only** against registered source codebases (`Glob`/`Grep`/`Read` only).
  Never `Write`, `Edit`, or run a modifying command inside a source codebase path.
- **Write** only inside this repo: `specs/`, `test_cases/`, `schemas/`, `scripts/`.

## Spec Authoring Rules

1. **Server validation wins** when frontend and backend express conflicting constraints for the same field.
2. **Every date-typed interactive field must carry `temporal_constraint`** (`past-only`, `future-only`, or `any`). Never leave it absent.
3. **Never guess backend logic** from variable names, comments, or response shapes — record as an open question instead.
4. **Module-wide requirements live once**, in `specs/modules/common/<family>/`. Sub-modules `map_ref` them and hold only deltas. No repeated requirement, no contradiction between layers.
5. **Component rules are inherited, not restated.** If a rule is in a `.component.yaml` file, the sub-module spec must NOT copy it — only declare `component_inheritance` and `depends_on_components`.
6. **`depends_on_components` must exactly match `component_inheritance` keys** — the validator enforces this.
7. **No duplicate BR/FL/NG/ED IDs** within a single spec file — the validator enforces this.

## Test Scenario Groups

- Split by surface: summary/list page vs. details page.
- One group per named UI widget or workflow area.
- `covers` lists the BR/FL/NG/ED IDs whose test cases export to that CSV file.
- An ID may appear in more than one group.

## Spec Audit Retry Limit

When the post-write audit hook fails:
1. Claude attempts an auto-fix and re-saves. (Retry 1)
2. If that fails, Claude attempts one more fix. (Retry 2)
3. If the file still fails after 2 retries, Claude stops, posts the full error list in chat,
   and asks for human review. Claude does NOT make a third auto-fix attempt.
