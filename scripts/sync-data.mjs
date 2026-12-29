#!/usr/bin/env node
// Copy exported research data into src/data/ (see DATA_CONTRACT.md).
//
//   node scripts/sync-data.mjs <export-dir> [<export-dir> ...] [--strict]
//
// Each export dir holds envelope files written by a source repo's
// scripts/export_site_data.py. A dataset is copied only if its envelope is
// valid and its `data` has the same shape as the committed snapshot in
// src/data/<name>.json; otherwise the snapshot is kept and a warning is
// printed (and added to the GitHub job summary). --strict turns warnings into
// a non-zero exit.
import { existsSync, readdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCHEMA_VERSION = 1;
export const DATASETS = {
  tradebot: 'jerry0815/trade_bot',
  lowrisk: 'jerry0815/trade_bot',
  risk_dashboard: 'jerry0815/trade_bot',
  fire: 'jerry0815/fire_plan_simulation',
  fire_allocation: 'jerry0815/fire_plan_simulation',
};

const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** Return the first path where `got` doesn't match the shape of `want`, or null. */
export function shapeMismatch(want, got, path = 'data') {
  const kw = kind(want);
  const kg = kind(got);
  if (kw === 'null') return null; // snapshot has no type info here
  if (kw !== kg) return `${path}: expected ${kw}, got ${kg}`;
  if (kw === 'array') {
    if (want.length === 0) return null;
    if (got.length === 0) return `${path}: empty array`;
    // Elements may be optional-keyed (e.g. `best: true` only on some rows):
    // compare each exported element against the intersection of keys present
    // in every snapshot row (skipping keys that are null in any row).
    const proto = arrayProto(want);
    for (let i = 0; i < got.length; i++) {
      const m = shapeMismatch(proto, got[i], `${path}[${i}]`);
      if (m) return m;
    }
    return null;
  }
  if (kw === 'object') {
    for (const k of Object.keys(want)) {
      if (!(k in got)) return `${path}.${k}: missing`;
      const m = shapeMismatch(want[k], got[k], `${path}.${k}`);
      if (m) return m;
    }
  }
  return null;
}

/** Shape shared by all elements of a snapshot array. */
function arrayProto(arr) {
  if (!arr.every((e) => kind(e) === 'object')) return arr[0];
  const common = Object.keys(arr[0]).filter((k) => arr.every((e) => k in e));
  // A key that is null in any snapshot row is nullable: skip its type check.
  return Object.fromEntries(common.map((k) => [k, arr.some((e) => e[k] === null) ? null : arr[0][k]]));
}

function loadJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Canonical deep-equality serialization so formatting / trailing .0 diffs don't trigger false (changed). */
function canonicalJson(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(',')}}`;
}

export function syncDirs(dirs, { dataDir, strict = false, expectAll = dirs.length > 0 } = {}) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const targetDir = dataDir ?? join(root, 'src', 'data');
  const sourcesFile = join(targetDir, 'sources.json');

  const warnings = [];
  const updated = [];
  const syncedNames = new Set();
  const warn = (msg) => { warnings.push(msg); console.warn(`warning: ${msg}`); };

  const sources = existsSync(sourcesFile) ? loadJson(sourcesFile) : {};

  for (const dir of dirs) {
    if (!existsSync(dir)) { warn(`${dir}: export directory not found (exporter failed?)`); continue; }
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    if (files.length === 0) warn(`${dir}: no exported files`);
    for (const f of files) {
      const file = join(dir, f);
      let env;
      try { env = loadJson(file); } catch (e) { warn(`${file}: invalid JSON (${e.message})`); continue; }
      const name = env?.name;
      if (env?.schema_version !== SCHEMA_VERSION) { warn(`${file}: schema_version ${env?.schema_version}, expected ${SCHEMA_VERSION}`); continue; }
      if (!(name in DATASETS)) { warn(`${file}: unknown dataset "${name}"`); continue; }
      if (f !== `${name}.json`) { warn(`${file}: file name does not match dataset "${name}"`); continue; }
      if (env.source?.repo !== DATASETS[name]) { warn(`${name}: source.repo is "${env.source?.repo}", expected "${DATASETS[name]}"`); continue; }
      if (typeof env.source?.commit !== 'string' || !env.source.commit.trim()) { warn(`${name}: missing source.commit`); continue; }
      if (typeof env.source?.generated_at !== 'string' || !env.source.generated_at.trim()) { warn(`${name}: missing source.generated_at`); continue; }
      if (kind(env.data) !== 'object') { warn(`${name}: data must be an object`); continue; }
      const target = join(targetDir, `${name}.json`);
      const snapshot = loadJson(target);
      const mismatch = shapeMismatch(snapshot, env.data);
      if (mismatch) { warn(`${name}: shape mismatch, keeping snapshot (${mismatch})`); continue; }
      const changed = canonicalJson(snapshot) !== canonicalJson(env.data);
      writeFileSync(target, `${JSON.stringify(env.data, null, 2)}\n`);
      sources[name] = { repo: env.source.repo, commit: env.source.commit, generated_at: env.source.generated_at };
      syncedNames.add(name);
      const shaLabel = /^[0-9a-f]{7,40}$/i.test(env.source.commit) ? env.source.commit.slice(0, 7) : env.source.commit;
      updated.push(`${name} ← ${env.source.repo}@${shaLabel}${changed ? ' (changed)' : ''}`);
      console.log(`synced ${name} from ${env.source.repo}@${env.source.commit}${changed ? ' (changed)' : ' (unchanged)'}`);
    }
  }

  if (expectAll) {
    for (const name of Object.keys(DATASETS)) {
      if (!syncedNames.has(name)) {
        warn(`${name}: missing from export directories, keeping snapshot`);
      }
    }
  }

  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);
  return { updated, warnings, failed: strict && warnings.length > 0 };
}

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const dirs = args.filter((a) => !a.startsWith('--'));
  const { updated, warnings, failed } = syncDirs(dirs, { strict });

  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = ['### Research data sync', ''];
    for (const u of updated) lines.push(`- ✅ ${u}`);
    for (const w of warnings) lines.push(`- ⚠️ ${w}`);
    if (!updated.length && !warnings.length) lines.push('- nothing to sync');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
  }
  if (warnings.length) {
    for (const w of warnings) console.log(`::warning title=data sync::${w}`);
    if (failed) process.exit(1);
  }
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  main();
}
