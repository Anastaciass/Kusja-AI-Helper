#!/usr/bin/env node
/**
 * Points the app at assets/character/kusja.glb when that file exists.
 * When it does not, the renderer keeps the labelled stand-in.
 * Metro cannot require() a file that is not in the tree, so this rewrites
 * the small module instead of hiding a require() behind a runtime check.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const glb = path.join(root, 'assets', 'character', 'kusja.glb');
const target = path.join(root, 'src', 'character', 'kusjaModel.ts');
const present = fs.existsSync(glb);

const source = present
  ? `/* Rewritten by scripts/link-kusja-glb.cjs. The character GLB is in the repo. */
export function bundledKusjaModel(): number {
  return require('../../assets/character/kusja.glb') as number;
}
`
  : `/* Rewritten by scripts/link-kusja-glb.cjs. No character GLB yet, so the stand-in stays. */
export function bundledKusjaModel(): number | null {
  return null;
}
`;

fs.writeFileSync(target, source);
console.log(present ? 'linked assets/character/kusja.glb' : 'no assets/character/kusja.glb; stand-in stays');
