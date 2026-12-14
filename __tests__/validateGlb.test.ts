import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const nodeRequire = createRequire(__filename);
const { validateGlb } = nodeRequire('../scripts/lib/validate-glb.cjs') as {
  validateGlb: (buffer: Buffer, options: { role: string }) => { ok: boolean; errors: string[] };
};
const { readGlb, writeGlb } = nodeRequire('../scripts/lib/glb-pack.cjs') as {
  readGlb: (buffer: Buffer) => { json: GlbJson; bin: Buffer };
  writeGlb: (json: GlbJson, bin: Buffer) => Buffer;
};
const contract = nodeRequire('../src/character/contract.json') as {
  bones: string[];
  morphs: string[];
  materials: { name: string }[];
  clips: { name: string }[];
};

type GlbJson = {
  nodes: { name?: string }[];
  animations: { name: string }[];
  extensionsUsed?: string[];
};

const blobPath = path.join(__dirname, '..', 'assets', 'character', 'test', 'pipeline-blob.glb');

describe('glb validator', () => {
  const blob = () => readFileSync(blobPath);

  test('the pipeline blob passes and cannot ship as Kusja', () => {
    expect(validateGlb(blob(), { role: 'pipeline' }).ok).toBe(true);
    const asCharacter = validateGlb(blob(), { role: 'character' });
    expect(asCharacter.ok).toBe(false);
    expect(asCharacter.errors.join('\n')).toMatch(/pipeline test blob/);
  });

  test('a missing clip fails', () => {
    const parsed = readGlb(blob());
    parsed.json.animations = parsed.json.animations.filter((clip) => clip.name !== 'idle_loop');
    const result = validateGlb(writeGlb(parsed.json, parsed.bin), { role: 'pipeline' });
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toMatch(/idle_loop/);
  });

  test('a renamed bone fails', () => {
    const parsed = readGlb(blob());
    const root = parsed.json.nodes.find((node) => node.name === 'root');
    if (!root) throw new Error('root missing');
    root.name = 'hips';
    const result = validateGlb(writeGlb(parsed.json, parsed.bin), { role: 'pipeline' });
    expect(result.errors.join('\n')).toMatch(/missing bone node root/);
  });

  test('draco compression is rejected', () => {
    const parsed = readGlb(blob());
    parsed.json.extensionsUsed = ['KHR_draco_mesh_compression'];
    const result = validateGlb(writeGlb(parsed.json, parsed.bin), { role: 'pipeline' });
    expect(result.errors.join('\n')).toMatch(/Draco/);
  });

  test('the cli and three.js both accept the pipeline blob', () => {
    const validate = spawnSync(process.execPath, ['scripts/validate-glb.cjs', blobPath], { encoding: 'utf8' });
    expect(validate.status).toBe(0);
    const load = spawnSync(process.execPath, ['scripts/load-pipeline-blob.mjs'], { encoding: 'utf8' });
    expect(load.status).toBe(0);
    expect(load.stdout).toMatch(/24 bones/);
  });

  test('the stand-in stays linked while the character file is absent', () => {
    const source = readFileSync(path.join(__dirname, '..', 'src', 'character', 'kusjaModel.ts'), 'utf8');
    expect(source).toContain('return null');
    expect(source).not.toContain("require(");
  });

  test('the contract doc and the armature script use the same names', () => {
    const doc = readFileSync(path.join(__dirname, '..', 'docs', 'character', 'asset-contract.md'), 'utf8');
    const arm = readFileSync(path.join(__dirname, '..', 'tools', 'blender', 'create_armature.py'), 'utf8');
    for (const bone of contract.bones) {
      expect(doc).toContain(bone);
      expect(arm).toContain(`"${bone}"`);
    }
    for (const morph of contract.morphs) expect(doc).toContain(morph);
    for (const material of contract.materials) expect(doc).toContain(material.name);
    for (const clip of contract.clips) expect(doc).toContain(clip.name);
  });
});
