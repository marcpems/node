'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function measure(gap, layout, kind) {
  const raw = [], expected = [];
  for (let i = 0; i < 4096; ++i) {
    const marked = layout === 'front' ? i < 4096 / gap :
      layout === 'back' ? i >= 4096 - 4096 / gap : i % gap === 0;
    raw.push(!marked ? '中' : kind === 'quote' ? '\\"' : '\\u4e01');
    expected.push(!marked ? '中' : kind === 'quote' ? '"' : '丁');
  }
  const input = '"' + raw.join('') + '"';
  assert.equal(JSON.parse(input), expected.join(''));
  let sum = 0;
  for (let i = 0; i < 512; ++i) sum += JSON.parse(input).length;
  let n = 0;
  const start = process.hrtime.bigint();
  let elapsed;
  do {
    for (let i = 0; i < 64; ++i) sum += JSON.parse(input).length;
    n += 64;
    elapsed = Number(process.hrtime.bigint() - start);
  } while (elapsed < 150e6);
  assert.equal(sum, (512 + n) * 4096);
  return n * 1e9 / elapsed;
}

if (process.argv[2] === '--kernel') {
  console.log(measure(Number(process.argv[3]), process.argv[4], process.argv[5]));
} else {
  const variants = ['stock', 'draft', 'fused', 'selector'];
  const orders = [[0, 1, 3, 2], [1, 2, 0, 3], [2, 3, 1, 0], [3, 0, 2, 1]];
  const rows = [];
  for (let round = 0; round < 8; ++round) {
    for (const kind of ['quote', 'unicode']) for (const gap of [2, 4, 8, 16, 64]) {
      for (const layout of ['regular', 'front', 'back']) {
        const row = { round, kind, gap, layout };
        for (const index of orders[round < 4 ? round : 7 - round]) {
          const v = variants[index];
          const exe = path.resolve(process.argv[2], v, 'node.exe');
          const rate = Number(execFileSync(exe, [__filename, '--kernel', gap, layout, kind], { encoding: 'utf8' }));
          assert.ok(Number.isFinite(rate) && rate > 0);
          row[v] = rate;
        }
        rows.push(row);
      }
    }
  }
  fs.writeFileSync(process.argv[3], JSON.stringify({ units: 'parses/s', rows }));
}
