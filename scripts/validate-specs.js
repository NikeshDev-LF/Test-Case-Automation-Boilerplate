#!/usr/bin/env node
/**
 * Validates every specs/modules/**\/*.yaml (excluding common/) against
 * schemas/spec-schema.json, then cross-checks:
 *   - test_scenario_groups[].covers IDs exist in this spec's own BR/FL/NG/ED lists
 *   - depends_on_components keys match component_inheritance keys
 *   - No duplicate BR/FL/NG/ED IDs within a single spec
 *
 * Usage:
 *   node scripts/validate-specs.js                             # all module specs
 *   node scripts/validate-specs.js specs/modules/foo/bar.yaml # single file
 *   node scripts/validate-specs.js --verbose
 */

import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { readFileSync, existsSync } from 'fs';
import { globSync } from 'glob';
import { load as yamlLoad } from 'js-yaml';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

const schema = JSON.parse(readFileSync(join(ROOT, 'schemas', 'spec-schema.json'), 'utf8'));
const validate = ajv.compile(schema);

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const verbose = process.argv.includes('--verbose');

const files = args.length > 0
  ? args.map(f => resolve(f))
  : globSync('specs/modules/**/*.yaml', { cwd: ROOT, absolute: true })
      .filter(f => !f.replace(/\\/g, '/').includes('/specs/modules/common/'));

let totalErrors = 0;

for (const file of files) {
  const rel = file.replace(ROOT + '\\', '').replace(ROOT + '/', '');
  let doc;
  try {
    doc = yamlLoad(readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`[PARSE ERROR] ${rel}: ${e.message}`);
    totalErrors++;
    continue;
  }

  const errors = [];

  // JSON Schema validation
  if (!validate(doc)) {
    for (const e of validate.errors) {
      errors.push(`Schema: ${e.instancePath || '(root)'} ${e.message}`);
    }
  }

  // Cross-reference: no duplicate IDs
  const allIds = [
    ...(doc.business_rules || []).map(r => r.id),
    ...(doc.flows || []).map(f => f.id),
    ...(doc.negative_scenarios || []).map(n => n.id),
    ...(doc.edge_scenarios || []).map(e => e.id),
  ];
  const seen = new Set();
  for (const id of allIds) {
    if (seen.has(id)) errors.push(`Duplicate ID: ${id}`);
    seen.add(id);
  }

  // Cross-reference: test_scenario_groups covers must reference known IDs
  const knownIds = new Set(allIds);
  for (const grp of doc.test_scenario_groups || []) {
    for (const coverId of grp.covers || []) {
      if (!knownIds.has(coverId)) {
        errors.push(`test_scenario_groups["${grp.prefix}"].covers references unknown ID: ${coverId}`);
      }
    }
  }

  // Cross-reference: depends_on_components vs component_inheritance keys
  const inheritKeys = new Set(Object.keys(doc.component_inheritance || {}));
  const depKeys = new Set(doc.depends_on_components || []);
  for (const k of inheritKeys) {
    if (!depKeys.has(k)) errors.push(`component_inheritance has "${k}" but depends_on_components does not`);
  }
  for (const k of depKeys) {
    if (!inheritKeys.has(k)) errors.push(`depends_on_components has "${k}" but component_inheritance does not`);
  }

  if (errors.length === 0) {
    if (verbose) console.log(`[OK] ${rel}`);
  } else {
    console.error(`[FAIL] ${rel}`);
    for (const e of errors) console.error(`  • ${e}`);
    totalErrors += errors.length;
  }
}

if (totalErrors > 0) {
  console.error(`\n${totalErrors} error(s) found across ${files.length} file(s).`);
  process.exit(1);
} else {
  console.log(`All ${files.length} spec(s) valid.`);
}
