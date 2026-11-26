# Test Scenario Grouping Rules

## Purpose

`test_scenario_groups` controls which CSV file each generated test case exports to.
The `prefix` becomes the CSV filename slug. Each group maps to one permanent file under
`test_cases/<module>/<prefix-slug>.csv`.

## Grouping Principles

1. **Split by surface** — list/summary page and details page get separate groups.
2. **One group per named widget or workflow area** — e.g. "Status Filter", "Due Date Validation", "Notes Field".
3. **Name the UI widget** when one exists; fall back to the shared component mechanic's generic name;
   fall back to the module-owned workflow or business logic.
4. A `covers` ID may appear in more than one group (e.g. a BR that affects both list and details views).
5. Omit `test_scenario_groups` entirely until a real ticket run defines the groups needed.
   The generator will ask for the group name live if it encounters a new feature area.

## Example

```yaml
test_scenario_groups:
  - prefix: "Status Filter"
    covers: [BR-001, FL-001, NG-001]
  - prefix: "Due Date Validation"
    covers: [BR-003, NG-002, ED-001, ED-002]
  - prefix: "Notes Field"
    covers: [NG-003, ED-002]
```
