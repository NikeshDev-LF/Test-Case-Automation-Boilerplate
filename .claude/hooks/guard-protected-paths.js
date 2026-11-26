#!/usr/bin/env node
/**
 * guard-protected-paths.js  —  PreToolUse hook (Write | Edit)
 *
 * TIER 1 — Source codebases: read-only for everyone.
 *   Paths come from specs/mappings/frontend-source.yaml and
 *   specs/mappings/backend-source.yaml. Update those files when paths change;
 *   this hook reads them at runtime so no code change is needed.
 *
 * TIER 2 — Workspace config (.claude/**, scripts/hooks/**):
 *   Only the owner (identified by git user.email) may modify these.
 *
 * To configure:
 *   1. Set OWNER_EMAIL below to match your git user.email.
 *   2. Register source paths via /set-source; they land in specs/mappings/*.yaml.
 */

import { createInterface } from 'readline';
import { execSync } from 'child_process';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { load as yamlLoad } from 'js-yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

// ── Configure owner identity ──────────────────────────────────────────────────
const OWNER_EMAIL = 'nikeshdevkota@lftechnology.com';  // ← update if needed

// ── Load registered source roots at runtime ───────────────────────────────────
function loadSourceRoots() {
  const roots = [];
  for (const f of ['specs/mappings/frontend-source.yaml', 'specs/mappings/backend-source.yaml']) {
    try {
      const doc = yamlLoad(readFileSync(resolve(ROOT, f), 'utf8')) || {};
      if (doc.path && doc.path.trim()) {
        roots.push(doc.path.trim().replace(/\\/g, '/').toLowerCase());
      }
    } catch (_) {}
  }
  return roots;
}

// ── Identity check ────────────────────────────────────────────────────────────
function isOwner() {
  try {
    const email = execSync('git config user.email', { stdio: 'pipe' }).toString().trim().toLowerCase();
    if (email === OWNER_EMAIL.toLowerCase()) return true;
  } catch (_) {}
  return false;
}

// ── Tier 1: registered source codebase check (blocks everyone) ───────────────
function sourceCodeReason(fp, sourceRoots) {
  const norm = fp.replace(/\\/g, '/').toLowerCase();
  for (const root of sourceRoots) {
    if (root && (norm === root || norm.startsWith(root + '/'))) {
      return `registered source codebase (${root}) — read-only for all users`;
    }
  }
  return null;
}

// ── Tier 2: workspace config check (blocks non-owners) ───────────────────────
function workspaceConfigReason(fp) {
  const norm = fp.replace(/\\/g, '/');
  if (norm.split('/').includes('.claude')) {
    return '.claude/ — workspace hooks, skills, settings, rules';
  }
  if (/(?:^|\/)scripts\/hooks\//.test(norm)) {
    return 'scripts/hooks/ — validation hook scripts';
  }
  return null;
}

// ── Main ──────────────────────────────────────────────────────────────────────
const sourceRoots = loadSourceRoots();

let raw = '';
const rl = createInterface({ input: process.stdin, terminal: false });
rl.on('line', line => (raw += line + '\n'));
rl.on('close', () => {
  try {
    const payload = JSON.parse(raw.trim() || '{}');
    const fp = ((payload.tool_input || {}).file_path || '').replace(/\\/g, '/');

    const srcReason = sourceCodeReason(fp, sourceRoots);
    if (srcReason) {
      process.stdout.write(JSON.stringify({
        continue: false,
        stopReason:
          `READ-ONLY SOURCE CODEBASE — ${srcReason}\n\n` +
          `This automation workspace must not modify application source code.\n` +
          `Use Glob / Grep / Read to inspect source files; never Write or Edit them.\n\n` +
          `To update registered source paths, edit specs/mappings/frontend-source.yaml\n` +
          `or specs/mappings/backend-source.yaml.`,
      }));
      return;
    }

    const cfgReason = workspaceConfigReason(fp);
    if (cfgReason) {
      if (isOwner()) { process.exit(0); return; }
      process.stdout.write(JSON.stringify({
        continue: false,
        stopReason:
          `PROTECTED PATH — ${cfgReason}\n\n` +
          `Only the workspace owner (${OWNER_EMAIL}) may modify files here.\n` +
          `Your git identity does not match. Check: git config user.email`,
      }));
      return;
    }
  } catch (_) {
    // Fail open — never silently block legitimate work
  }
  process.exit(0);
});
