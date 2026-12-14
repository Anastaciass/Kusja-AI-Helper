#!/usr/bin/env node
/**
 * Validate a GLB against the Kusja asset contract.
 *
 *   node scripts/validate-glb.cjs assets/character/test/pipeline-blob.glb
 *   node scripts/validate-glb.cjs --if-present assets/character/kusja.glb
 *   node scripts/validate-glb.cjs --role character path/to/kusja.glb
 */
const fs = require('fs');
const { validateGlb } = require('./lib/validate-glb.cjs');

const args = process.argv.slice(2);
let ifPresent = false;
let role = null;
const files = [];
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--if-present') ifPresent = true;
  else if (arg === '--role') {
    role = args[i + 1];
    i += 1;
  } else if (arg === '--help') {
    console.log('node scripts/validate-glb.cjs [--if-present] [--role character|pipeline] <file.glb>...');
    process.exit(0);
  } else files.push(arg);
}

if (!files.length) {
  console.error('Pass a .glb path. Use --if-present to skip a character file that is not in the repo yet.');
  process.exit(2);
}

let failed = false;
for (const file of files) {
  if (!fs.existsSync(file)) {
    if (ifPresent) {
      console.log(`${file}: not present, skipped`);
      continue;
    }
    console.error(`${file}: file not found`);
    failed = true;
    continue;
  }
  const guessed = role || (file.replace(/\\/g, '/').includes('pipeline-blob') ? 'pipeline' : 'character');
  const result = validateGlb(fs.readFileSync(file), { role: guessed });
  if (result.warnings.length) {
    for (const warning of result.warnings) console.log(`${file}: warning: ${warning}`);
  }
  if (!result.ok) {
    failed = true;
    for (const error of result.errors) console.error(`${file}: ${error}`);
  } else {
    console.log(`${file}: ok (${guessed})`);
  }
}

process.exit(failed ? 1 : 0);
