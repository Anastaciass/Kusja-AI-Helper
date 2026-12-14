/**
 * Checks a GLB against src/character/contract.json.
 * role "pipeline" requires the test-blob marker. role "character" rejects it.
 */
const contract = require('../../src/character/contract.json');

const FLOAT = 5126;

function validateGlb(buffer, options = {}) {
  const role = options.role === 'pipeline' ? 'pipeline' : 'character';
  const errors = [];
  const warnings = [];
  let json;
  let bin;
  try {
    const parsed = readChunks(buffer);
    json = parsed.json;
    bin = parsed.bin;
  } catch (error) {
    return { ok: false, errors: [error instanceof Error ? error.message : String(error)], warnings };
  }

  if (!json.asset || String(json.asset.version || '').indexOf('2') !== 0) {
    errors.push('asset.version must be glTF 2.x');
  }
  const marker = json.asset && json.asset.extras && json.asset.extras.kusjaRole;
  if (role === 'pipeline' && marker !== contract.pipelineMarker) {
    errors.push(`pipeline GLB must set asset.extras.kusjaRole to "${contract.pipelineMarker}"`);
  }
  if (role === 'character' && marker === contract.pipelineMarker) {
    errors.push('this file is the pipeline test blob, not the Kusja character');
  }

  const foundExtensions = new Set();
  collectExtensions(json, foundExtensions);
  for (const name of contract.forbiddenExtensions) {
    if (foundExtensions.has(name)) {
      errors.push(`${name} is not supported by the iPhone renderer. Export without Draco and without meshopt.`);
    }
  }

  const nodeNames = new Set((json.nodes || []).map((node) => node.name).filter(Boolean));
  for (const bone of contract.bones) {
    if (!nodeNames.has(bone)) errors.push(`missing bone node ${bone}`);
  }
  for (const name of nodeNames) {
    if (!contract.bones.includes(name) && !(json.nodes || []).some((node) => node.name === name && node.mesh !== undefined)) {
      if (!String(name).startsWith('pipeline_')) warnings.push(`extra node ${name}`);
    }
  }

  const morphs = new Set();
  for (const mesh of json.meshes || []) {
    const names = mesh.extras && mesh.extras.targetNames;
    if (Array.isArray(names)) names.forEach((name) => morphs.add(name));
    for (const primitive of mesh.primitives || []) {
      const targetCount = primitive.targets ? primitive.targets.length : 0;
      if (Array.isArray(names) && targetCount && targetCount !== names.length) {
        errors.push(`mesh ${mesh.name || '(unnamed)'} targetNames do not match its morph targets`);
      }
      if (primitive.mode !== undefined && primitive.mode !== 4) {
        errors.push('only TRIANGLE primitives are supported');
      }
    }
  }
  for (const name of contract.morphs) {
    if (!morphs.has(name)) errors.push(`missing shape key ${name}`);
  }
  for (const name of morphs) {
    if (!contract.morphs.includes(name)) warnings.push(`extra shape key ${name}`);
  }

  const clips = new Map();
  for (const animation of json.animations || []) {
    if (!animation.name) {
      errors.push('an animation clip has no name');
      continue;
    }
    if (clips.has(animation.name)) errors.push(`duplicate animation ${animation.name}`);
    clips.set(animation.name, animation);
  }
  for (const clip of contract.clips) {
    const animation = clips.get(clip.name);
    if (!animation) {
      errors.push(`missing animation ${clip.name}`);
      continue;
    }
    let duration = 0;
    try {
      duration = animationDuration(json, bin, animation);
    } catch (error) {
      errors.push(`${clip.name}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    const slack = 1 / contract.fps;
    if (Math.abs(duration - clip.seconds) > slack) {
      errors.push(`${clip.name} lasts ${duration.toFixed(3)}s; the contract says ${clip.seconds}s at ${contract.fps} fps`);
    }
  }
  for (const name of clips.keys()) {
    if (!contract.clips.some((clip) => clip.name === name)) warnings.push(`extra animation ${name}`);
  }

  const materials = json.materials || [];
  const materialNames = materials.map((material) => material.name);
  for (const material of contract.materials) {
    if (!materialNames.includes(material.name)) errors.push(`missing material ${material.name}`);
  }
  const used = new Set();
  for (const mesh of json.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      if (primitive.material === undefined) continue;
      const material = materials[primitive.material];
      if (material && material.name) used.add(material.name);
    }
  }
  for (const material of contract.materials) {
    if (materialNames.includes(material.name) && !used.has(material.name)) {
      errors.push(`material ${material.name} is not used by any triangle`);
    }
  }

  try {
    const triangles = countTriangles(json);
    if (triangles > contract.budgets.maxTriangles) {
      errors.push(`${triangles} triangles exceeds the budget of ${contract.budgets.maxTriangles}`);
    }
    if (triangles < 1) errors.push('the file has no triangles');
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  const images = json.images || [];
  if (images.length > contract.budgets.maxTextures) {
    errors.push(`${images.length} images exceeds the budget of ${contract.budgets.maxTextures}`);
  }
  images.forEach((image, index) => {
    const mime = image.mimeType || '';
    if (!contract.budgets.allowedImageMimeTypes.includes(mime)) {
      errors.push(`image ${index} is ${mime || 'an unknown type'}. Use PNG or JPEG, not KTX2.`);
      return;
    }
    try {
      const bytes = imageBytes(json, bin, image);
      const size = imageSize(bytes, mime);
      if (size.width > contract.budgets.maxTextureSize || size.height > contract.budgets.maxTextureSize) {
        errors.push(`image ${index} is ${size.width}x${size.height}; the maximum is ${contract.budgets.maxTextureSize}`);
      }
    } catch (error) {
      errors.push(`image ${index}: ${error instanceof Error ? error.message : String(error)}`);
    }
  });

  try {
    const bounds = meshBounds(json);
    if (!bounds) {
      errors.push('the file has no vertex positions');
    } else {
      const height = bounds.max[1] - bounds.min[1];
      const centerX = (bounds.min[0] + bounds.max[0]) / 2;
      if (height < contract.bounds.heightMin || height > contract.bounds.heightMax) {
        errors.push(
          `bind-pose height is ${height.toFixed(3)} m; keep it between ${contract.bounds.heightMin} and ${contract.bounds.heightMax} (target ${contract.bounds.heightTarget})`,
        );
      }
      if (Math.abs(centerX) > contract.bounds.centerXMax) {
        errors.push(`the mesh is off to the side (center X ${centerX.toFixed(3)}). Put the origin between the ears.`);
      }
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  return { ok: errors.length === 0, errors, warnings };
}

function readChunks(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb file');
  if (buf.readUInt32LE(4) !== 2) throw new Error('glb version must be 2');
  const length = buf.readUInt32LE(8);
  if (length > buf.length) throw new Error('glb length is larger than the file');
  let offset = 12;
  let json = null;
  let bin = Buffer.alloc(0);
  while (offset + 8 <= length) {
    const chunkLength = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    if (offset + 8 + chunkLength > buf.length) throw new Error('glb chunk runs past the end of the file');
    const data = buf.subarray(offset + 8, offset + 8 + chunkLength);
    if (chunkType === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    if (chunkType === 0x004e4942) bin = Buffer.from(data);
    offset += 8 + chunkLength;
  }
  if (!json) throw new Error('glb is missing the JSON chunk');
  const byteLength = json.buffers && json.buffers[0] ? json.buffers[0].byteLength : 0;
  if (byteLength > bin.length) throw new Error('buffer.byteLength is larger than the BIN chunk');
  return { json, bin: bin.subarray(0, byteLength) };
}

function collectExtensions(value, found) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectExtensions(item, found));
    return;
  }
  if (value.extensions && typeof value.extensions === 'object') {
    Object.keys(value.extensions).forEach((key) => found.add(key));
  }
  for (const key of Object.keys(value)) {
    if (key === 'extensionsUsed' || key === 'extensionsRequired') {
      for (const name of value[key] || []) found.add(name);
    } else if (key !== 'extensions') {
      collectExtensions(value[key], found);
    }
  }
}

function animationDuration(json, bin, animation) {
  let max = 0;
  for (const sampler of animation.samplers || []) {
    max = Math.max(max, accessorMaxTime(json, bin, sampler.input));
  }
  return max;
}

function accessorMaxTime(json, bin, index) {
  const accessor = (json.accessors || [])[index];
  if (!accessor) throw new Error('animation sampler points at a missing accessor');
  if (accessor.componentType !== FLOAT || accessor.type !== 'SCALAR') {
    throw new Error('animation times must be float scalars');
  }
  const view = (json.bufferViews || [])[accessor.bufferView];
  if (!view) throw new Error('animation times are missing a buffer view');
  const stride = view.byteStride || 4;
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  let max = -Infinity;
  for (let i = 0; i < accessor.count; i += 1) {
    const offset = start + i * stride;
    if (offset < 0 || offset + 4 > bin.length) throw new Error('animation times read past the buffer');
    const value = bin.readFloatLE(offset);
    if (value > max) max = value;
  }
  if (!Number.isFinite(max)) throw new Error('animation has no time keys');
  return max;
}

function countTriangles(json) {
  let triangles = 0;
  for (const mesh of json.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      if (primitive.mode !== undefined && primitive.mode !== 4) continue;
      if (primitive.indices !== undefined) {
        const accessor = (json.accessors || [])[primitive.indices];
        if (!accessor) throw new Error('a primitive index accessor is missing');
        triangles += accessor.count / 3;
      } else if (primitive.attributes && primitive.attributes.POSITION !== undefined) {
        const accessor = json.accessors[primitive.attributes.POSITION];
        triangles += accessor.count / 3;
      }
    }
  }
  return triangles;
}

function imageBytes(json, bin, image) {
  if (image.bufferView === undefined) throw new Error('only embedded images are supported');
  const view = (json.bufferViews || [])[image.bufferView];
  if (!view) throw new Error('image buffer view is missing');
  const start = view.byteOffset || 0;
  const end = start + view.byteLength;
  if (end > bin.length) throw new Error('image reads past the buffer');
  return bin.subarray(start, end);
}

function imageSize(bytes, mime) {
  if (mime === 'image/png') {
    if (bytes.length < 24 || bytes.toString('ascii', 1, 4) !== 'PNG') throw new Error('not a PNG');
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    const size = bytes.readUInt16BE(offset + 2);
    offset += 2 + size;
  }
  throw new Error('could not read the JPEG size');
}

function meshBounds(json) {
  const worlds = nodeWorlds(json.nodes || []);
  let min = null;
  let max = null;
  (json.nodes || []).forEach((node, index) => {
    if (node.mesh === undefined) return;
    const mesh = (json.meshes || [])[node.mesh];
    if (!mesh) return;
    for (const primitive of mesh.primitives || []) {
      if (!primitive.attributes || primitive.attributes.POSITION === undefined) continue;
      const accessor = json.accessors[primitive.attributes.POSITION];
      if (!accessor || !accessor.min || !accessor.max) throw new Error('POSITION accessors need min and max');
      const corners = boxCorners(accessor.min, accessor.max);
      for (const corner of corners) {
        const point = transformPoint(worlds[index], corner);
        if (!min) {
          min = point.slice();
          max = point.slice();
        } else {
          for (let axis = 0; axis < 3; axis += 1) {
            if (point[axis] < min[axis]) min[axis] = point[axis];
            if (point[axis] > max[axis]) max[axis] = point[axis];
          }
        }
      }
    }
  });
  if (!min || !max) return null;
  return { min, max };
}

function boxCorners(min, max) {
  const corners = [];
  for (const x of [min[0], max[0]]) {
    for (const y of [min[1], max[1]]) {
      for (const z of [min[2], max[2]]) corners.push([x, y, z]);
    }
  }
  return corners;
}

function nodeWorlds(nodes) {
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((node, index) => {
    for (const child of node.children || []) parent[child] = index;
  });
  const memo = new Array(nodes.length);
  function world(index) {
    if (memo[index]) return memo[index];
    const local = nodeMatrix(nodes[index] || {});
    memo[index] = parent[index] === -1 ? local : multiply(world(parent[index]), local);
    return memo[index];
  }
  return nodes.map((_, index) => world(index));
}

function nodeMatrix(node) {
  if (Array.isArray(node.matrix) && node.matrix.length === 16) return node.matrix.slice();
  const t = node.translation || [0, 0, 0];
  const r = node.rotation || [0, 0, 0, 1];
  const s = node.scale || [1, 1, 1];
  const x = r[0];
  const y = r[1];
  const z = r[2];
  const w = r[3];
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0],
    (xy + wz) * s[0],
    (xz - wy) * s[0],
    0,
    (xy - wz) * s[1],
    (1 - (xx + zz)) * s[1],
    (yz + wx) * s[1],
    0,
    (xz + wy) * s[2],
    (yz - wx) * s[2],
    (1 - (xx + yy)) * s[2],
    0,
    t[0],
    t[1],
    t[2],
    1,
  ];
}

function multiply(a, b) {
  const out = new Array(16).fill(0);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row] * b[column * 4 + k];
      out[column * 4 + row] = sum;
    }
  }
  return out;
}

function transformPoint(matrix, point) {
  const x = point[0];
  const y = point[1];
  const z = point[2];
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
  ];
}

module.exports = { validateGlb };
