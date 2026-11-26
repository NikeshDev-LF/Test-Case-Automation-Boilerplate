#!/usr/bin/env node
/**
 * post-spec-audit.js  —  PostToolUse hook (Write | Edit)
 *
 * Runs `node scripts/validate-specs.js <file>` after every edit to a module
 * spec under specs/modules/ (excluding common/).
 *
 * Auto-fix loop (max 2 retries per file):
 *   - Failure  → decision:"block" so Claude fixes the file (attempt 1, 2).
 *   - Still failing on 3rd audit → budget spent: block + systemMessage for human review.
 *   - Clean audit clears the counter.
 *   - Counters live in OS temp dir, expire after 30 min of inactivity.
 */

import { execSync } from 'child_process';
import { createInterface } from 'readline';
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { tmpdir } from 'os';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MAX_RETRIES = 2;
const TTL_MS = 30 * 60 * 1000;

function trackerPath(fp) {
  return join(tmpdir(), `claude-spec-audit-${createHash('md5').update(fp).digest('hex').slice(0, 12)}.json`);
}
function getCount(fp) {
  try {
    const p = trackerPath(fp);
    if (!existsSync(p)) return 0;
    const t = JSON.parse(readFileSync(p, 'utf8'));
    return Date.now() - (t.at || 0) > TTL_MS ? 0 : t.count || 0;
  } catch (_) { return 0; }
}
function increment(fp) {
  const count = getCount(fp) + 1;
  try { writeFileSync(trackerPath(fp), JSON.stringify({ count, at: Date.now() }), 'utf8'); } catch (_) {}
  return count;
}
function clear(fp) {
  try { const p = trackerPath(fp); if (existsSync(p)) unlinkSync(p); } catch (_) {}
}

let raw = '';
const rl = createInterface({ input: process.stdin, terminal: false });
rl.on('line', l => (raw += l + '\n'));
rl.on('close', () => {
  try {
    const payload = JSON.parse(raw);
    const fp = (payload.tool_input || {}).file_path || '';
    const norm = fp.replace(/\\/g, '/');

    // Only audit module specs (not common/, not components)
    if (!/\/specs\/modules\/.+\.ya?ml$/.test(norm)) return;
    if (/\/specs\/modules\/common\//.test(norm)) return;
    if (!existsSync(fp)) return;

    let output = '';
    let failed = false;
    try {
      output = execSync(`node scripts/validate-specs.js "${fp}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
    } catch (e) {
      failed = true;
      output = (e.stdout?.toString() || '') + (e.stderr?.toString() || '') || 'Audit failed (no output).';
    }
    output = output.trim();

    if (!failed) {
      clear(fp);
      console.log(`[spec-audit] passed: ${fp}`);
      return;
    }

    const attempt = increment(fp);
    if (attempt <= MAX_RETRIES) {
      process.stdout.write(JSON.stringify({
        decision: 'block',
        reason:
          `[spec-audit] FAILED — auto-fix attempt ${attempt} of ${MAX_RETRIES}.\n\n` +
          `Errors in "${fp}":\n${output}\n\n` +
          `Fix every error (remove duplicates, sync component_inheritance with depends_on_components, ` +
          `ensure test_scenario_groups covers only known IDs). Rules: .claude/rules/spec-governance.md`,
      }));
    } else {
      clear(fp);
      process.stdout.write(JSON.stringify({
        decision: 'block',
        reason:
          `[spec-audit] Retry budget spent (${MAX_RETRIES} attempts) for "${fp}". ` +
          `STOP editing. Post the full error list in your reply and ask for human review.\n\n${output}`,
        systemMessage:
          `Spec audit still failing after ${MAX_RETRIES} auto-fix attempts — human review needed.\n\nFile: ${fp}\n\n${output}`,
      }));
    }
  } catch (_) {
    // Never block the agent on unexpected hook errors
  }
});
