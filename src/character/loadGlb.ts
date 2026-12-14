import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

function installLoaderGlobals(): void {
  const scope = globalThis as { self?: unknown };
  if (scope.self === undefined) scope.self = globalThis;
}

/** Reads a Metro asset id (the number `require()` returns for a .glb). */
export async function loadBundledGlb(moduleId: number): Promise<GLTF> {
  installLoaderGlobals();
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  if (!uri) throw new Error('The character file did not resolve to a local URI.');
  const bytes = await new File(uri).arrayBuffer();
  const loader = new GLTFLoader();
  return loader.parseAsync(bytes, '');
}
