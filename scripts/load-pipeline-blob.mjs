/**
 * Loads the pipeline blob with three.js the same way the app does.
 * Fails if the skin, morph names, or clip names would not survive GLTFLoader.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import contract from '../src/character/contract.json' with { type: 'json' };

const file = fileURLToPath(new URL('../assets/character/test/pipeline-blob.glb', import.meta.url));
const bytes = readFileSync(file);
const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const loader = new GLTFLoader();
const gltf = await new Promise((resolve, reject) => {
  loader.parse(arrayBuffer, '', resolve, reject);
});

const names = new Set();
gltf.scene.traverse((object) => {
  if (object.name) names.add(object.name);
  if (object.morphTargetDictionary) {
    for (const name of Object.keys(object.morphTargetDictionary)) names.add(`morph:${name}`);
  }
});
const missingBones = contract.bones.filter((bone) => !names.has(bone));
const missingMorphs = contract.morphs.filter((morph) => !names.has(`morph:${morph}`));
const clipNames = new Set(gltf.animations.map((clip) => clip.name));
const missingClips = contract.clips.map((clip) => clip.name).filter((name) => !clipNames.has(name));
const problems = [];
if (missingBones.length) problems.push(`bones: ${missingBones.join(', ')}`);
if (missingMorphs.length) problems.push(`morphs: ${missingMorphs.join(', ')}`);
if (missingClips.length) problems.push(`clips: ${missingClips.join(', ')}`);
if (!gltf.scene) problems.push('no scene');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`three loaded ${contract.bones.length} bones, ${contract.morphs.length} morphs, ${gltf.animations.length} clips`);
