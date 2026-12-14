#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { buildPipelineBlob } = require('./lib/glb-pack.cjs');

const out = path.join(__dirname, '..', 'assets', 'character', 'test', 'pipeline-blob.glb');
fs.mkdirSync(path.dirname(out), { recursive: true });
const glb = buildPipelineBlob();
fs.writeFileSync(out, glb);
console.log(`wrote ${out} (${glb.length} bytes)`);
