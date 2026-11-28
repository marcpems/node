// Copyright 2026 the V8 project authors. All rights reserved.
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

for (const n of [7, 8, 9, 15, 16, 17]) {
  const prefix = 'a'.repeat(n) + '\u0100'.repeat(32);
  for (const [value, encoded] of [
    ['"', '\\"'], ['\\', '\\\\'], ['\n', '\\n'],
    ['\ud800', '\\ud800'], ['\udfff', '\\udfff'], ['\ud83d\ude00', '\ud83d\ude00'],
  ]) {
    const text = prefix + value + '\u0101'.repeat(5);
    const json = '"' + prefix + encoded + '\u0101'.repeat(5) + '"';
    assertEquals(json, JSON.stringify(text));
    assertEquals(text, JSON.parse(json));
  }
  assertThrows(() => JSON.parse('"' + prefix + '\n"'), SyntaxError);
}

// Exercise the transition from adjacent escapes back to an unescaped run.
for (let n = 0; n < 16; n++) {
  const head = '\u0100'.repeat(32 + n);
  const tail = '\u0101'.repeat(32);
  const text = head + '\n"\\\u000b\ud83d\ude00\udfff' + tail;
  assertEquals('"' + head + '\\n\\"\\\\\\u000b\ud83d\ude00\\udfff' + tail + '"',
               JSON.stringify(text));
}

for (let offset = 0; offset < 16; ++offset) {
  const head = '\u0100'.repeat(offset);
  for (const tail of ['', '\u0101', '\u0101'.repeat(31)]) {
    const encoded = head + '\\u4e2d\\n\\"\\\\\\ud800\\ud83d\\ude00' + tail;
    const decoded = head + '\u4e2d\n"\\\ud800\ud83d\ude00' + tail;
    assertEquals(decoded, JSON.parse('"' + encoded + '"'));
    assertEquals({[decoded]: 1}, JSON.parse('{"' + encoded + '":1}'));
  }
}
