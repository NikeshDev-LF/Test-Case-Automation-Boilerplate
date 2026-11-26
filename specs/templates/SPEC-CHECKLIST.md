# Spec Completeness Checklist

Use this checklist before marking a spec `status: review` or `status: approved`.

## Required Fields

- [ ] `id` present and matches pattern `SUB_[A-Z0-9_]+`
- [ ] `module`, `sub_module`, `owner`, `version`, `status`, `purpose` all present and non-empty
- [ ] `version` follows semver (`major.minor.patch`)
- [ ] `status` is `draft`, `review`, or `approved`

## Component Inheritance

- [ ] `component_inheritance` keys exactly match `depends_on_components` entries (no extras, no missing)
- [ ] Every `inherit_from` path points to an existing `.component.yaml` file under `specs/components/`
- [ ] `module_defines` lists what this module contributes (not copies from the component spec)

## Fields

- [ ] Every interactive date field has `temporal_constraint` declared (`past-only` | `future-only` | `any`)
- [ ] Every interactive date field has `variant` declared (`strict-date` | `date-range` | `month-year`)
- [ ] Display-only date columns are marked `display_only: true` (no `temporal_constraint` required)
- [ ] All `required: true` fields have validation rules or a note explaining server-side enforcement
- [ ] No field constraint is copied from a component spec (inherit, don't restate)

## Business Rules / Flows / Scenarios

- [ ] No duplicate BR/FL/NG/ED IDs within the file
- [ ] All `test_scenario_groups[].covers` IDs exist in `business_rules`, `flows`, `negative_scenarios`, or `edge_scenarios`
- [ ] At least one negative scenario per required field
- [ ] At least one edge scenario per boundary constraint (max length, date boundary, etc.)

## Module-Wide Rules

- [ ] Any rule shared with sibling sub-modules lives in `specs/modules/common/<family>/` and is `map_ref`-ed here, not duplicated

## Open Questions

- [ ] All open questions are explicitly noted (e.g. `# OPEN: not confirmed from source`)
  rather than silently omitted or guessed

## Validation

Run before PR:
```
npm run validate
```
