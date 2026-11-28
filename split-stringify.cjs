'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const seeds = {
  clean: '中文', mixed: '中文\n"\\', quote8: '文'.repeat(7) + '"',
  dense: '文"', latin1: 'café', ascii: 'node',
};
if (process.argv[2] === 'sample') {
  const [, , , op, shape] = process.argv;
  const value = seeds[shape].repeat(4096).slice(0, 4096);
  const json = JSON.stringify(value);
  assert.equal(JSON.parse(json), value);
  const run = op === 'parse' ? () => JSON.parse(json) : () => JSON.stringify(value);
  const expected = op === 'parse' ? value : json;
  let total = 0;
  for (let n = 0; n < 512; ++n) assert.equal(run(), expected);
  const start = process.hrtime.bigint();
  let count = 0, ns;
  do {
    for (let i = 0; i < 64; ++i) total += run().length;
    count += 64;
    ns = Number(process.hrtime.bigint() - start);
  } while (ns < 250e6);
  assert.equal(total, expected.length * count);
  console.log(count * 1e9 / ns);
} else {
  const [, , stock, candidate, out] = process.argv;
  const rows = [];
  for (let round = 0; round < 8; ++round) {
    for (const [op, shapes] of [['stringify', Object.keys(seeds)], ['parse', ['dense']]]) {
      for (const shape of shapes) {
        const row = { round, op, shape };
        for (const [key, exe] of round % 2 ? [['candidate', candidate], ['stock', stock]] :
          [['stock', stock], ['candidate', candidate]]) {
          row[key] = Number(execFileSync(exe, [__filename, 'sample', op, shape], { encoding: 'utf8' }));
          assert.ok(Number.isFinite(row[key]) && row[key] > 0);
        }
        rows.push(row);
      }
    }
  }
  fs.writeFileSync(out, JSON.stringify(rows), { flag: 'wx' });
}
