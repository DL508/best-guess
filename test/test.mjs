import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const PM = require('../src/pm-engine.js');
const Audio = require('../src/pm-audio.js');
const Spec = require('../src/spec.js');
const out = Spec.run(PM, Audio);
const groups = [...new Set(out.results.map(r => r.group))];
for (const g of groups) {
  console.log(`\n\x1b[1m${g}\x1b[0m`);
  out.results.filter(r => r.group === g).forEach(r => {
    console.log(`  ${r.ok ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m'}  ${r.name}`);
    if (r.info) console.log(`        ${r.info}`);
  });
}
console.log(`\n${out.fail ? '\x1b[31m' : '\x1b[32m'}${out.pass} passed, ${out.fail} failed  (${out.ms}ms)\x1b[0m\n`);
process.exit(out.fail ? 1 : 0);
