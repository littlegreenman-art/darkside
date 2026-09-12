#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path');

const only = process.argv[2];                       // 'unit' | 'integration' | undefined
const roots = only ? [only] : ['unit', 'integration'];
let pass = 0, fail = 0;
const failures = [];

function discover(dir) {
  const full = path.join(__dirname, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full)
    .filter(f => f.endsWith('.test.js'))
    .map(f => path.join(full, f));
}

(async () => {
  for (const root of roots) {
    for (const file of discover(root)) {
      const name = path.relative(__dirname, file);
      // A test file that throws at require time (a missing module, a syntax
      // error) used to take down the whole runner with a raw stack trace,
      // hiding every other result. Report it as a failure like anything else.
      let suite;
      try {
        suite = require(file);
      } catch (e) {
        fail++;
        failures.push(`${name} :: <could not load>\n       ${e.message.split('\n')[0]}`);
        console.log(`  FAIL ${name} :: could not load — ${e.message.split('\n')[0]}`);
        continue;
      }
      for (const [label, fn] of Object.entries(suite)) {
        try {
          await fn();
          pass++;
          console.log(`  ok   ${name} :: ${label}`);
        } catch (e) {
          fail++;
          failures.push(`${name} :: ${label}\n       ${e.message}`);
          console.log(`  FAIL ${name} :: ${label}`);
        }
      }
    }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map(f => '  - ' + f).join('\n')); }
  process.exit(fail ? 1 : 0);
})();
