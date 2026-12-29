import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { shapeMismatch, syncDirs } from './sync-data.mjs';

test('shapeMismatch accepts matching shape with extra keys and rejects missing/wrong types', () => {
  const snap = { a: 1, rows: [{ k: 'x', v: 1 }, { k: 'y', v: 2, best: true }] };
  assert.equal(shapeMismatch(snap, { a: 2, extra: true, rows: [{ k: 'z', v: 3 }] }), null);
  assert.match(shapeMismatch(snap, { a: 'bad', rows: [{ k: 'z', v: 3 }] }), /expected number, got string/);
  assert.match(shapeMismatch(snap, { a: 1, rows: [] }), /empty array/);
});

test('syncDirs warns on missing datasets and detects unchanged data canonically', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'site-data-'));
  const expDir = mkdtempSync(join(tmpdir(), 'site-exp-'));
  for (const name of ['tradebot', 'lowrisk', 'risk_dashboard', 'fire', 'fire_allocation']) {
    writeFileSync(join(dataDir, `${name}.json`), JSON.stringify({ x: 1 }) + '\n');
  }
  writeFileSync(join(dataDir, 'sources.json'), '{}\n');

  // Export only 1 of 5 datasets with identical value (different formatting)
  writeFileSync(
    join(expDir, 'tradebot.json'),
    JSON.stringify({
      schema_version: 1,
      name: 'tradebot',
      source: { repo: 'jerry0815/trade_bot', commit: '1234567890abcdef', generated_at: '2026-12-21T00:00:00Z' },
      data: { x: 1.0 },
    }),
  );

  const res = syncDirs([expDir], { dataDir, strict: true });
  assert.equal(res.updated.length, 1);
  assert.ok(!res.updated[0].includes('(changed)'));
  assert.equal(res.warnings.length, 4); // 4 missing datasets warned
  assert.equal(res.failed, true);
  const sources = JSON.parse(readFileSync(join(dataDir, 'sources.json'), 'utf8'));
  assert.equal(sources.tradebot.commit, '1234567890abcdef');
});
