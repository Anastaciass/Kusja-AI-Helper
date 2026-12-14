/**
 * Builds the pipeline-test GLB and reads or writes GLB containers.
 * The blob is a rigged primitive. It is not Kusja.
 */
const contract = require('../../src/character/contract.json');

const FLOAT = 5126;
const USHORT = 5123;

const BONES = [
  { name: 'root', parent: null, t: [0, 0, 0] },
  { name: 'body', parent: 'root', t: [0, 0.42, 0] },
  { name: 'head', parent: 'body', t: [0, 0.3, 0.02] },
  { name: 'ear_L_01', parent: 'head', t: [-0.12, 0.16, -0.02] },
  { name: 'ear_L_02', parent: 'ear_L_01', t: [-0.04, 0.12, 0] },
  { name: 'ear_L_03', parent: 'ear_L_02', t: [-0.03, 0.1, 0] },
  { name: 'ear_R_01', parent: 'head', t: [0.12, 0.16, -0.02] },
  { name: 'ear_R_02', parent: 'ear_R_01', t: [0.04, 0.12, 0] },
  { name: 'ear_R_03', parent: 'ear_R_02', t: [0.03, 0.1, 0] },
  { name: 'tail_01', parent: 'body', t: [0, -0.06, -0.16] },
  { name: 'tail_02', parent: 'tail_01', t: [0.06, 0.04, -0.08] },
  { name: 'tail_03', parent: 'tail_02', t: [0.06, 0.06, -0.04] },
  { name: 'tail_04', parent: 'tail_03', t: [0.04, 0.07, 0] },
  { name: 'tail_05', parent: 'tail_04', t: [0.02, 0.06, 0.04] },
  { name: 'tail_06', parent: 'tail_05', t: [0, 0.04, 0.06] },
  { name: 'eye_L', parent: 'head', t: [-0.08, 0.02, 0.16] },
  { name: 'eye_R', parent: 'head', t: [0.08, 0.02, 0.16] },
  { name: 'earModule_L', parent: 'head', t: [-0.2, 0.02, 0.04] },
  { name: 'earModule_R', parent: 'head', t: [0.2, 0.02, 0.04] },
  { name: 'forehead', parent: 'head', t: [0, 0.14, 0.1] },
  { name: 'paw_FL', parent: 'body', t: [-0.1, -0.22, 0.1] },
  { name: 'paw_FR', parent: 'body', t: [0.1, -0.22, 0.1] },
  { name: 'paw_BL', parent: 'body', t: [-0.09, -0.24, -0.08] },
  { name: 'paw_BR', parent: 'body', t: [0.09, -0.24, -0.08] },
];

function assertContractBones() {
  const known = new Set(BONES.map((bone) => bone.name));
  for (const name of contract.bones) {
    if (!known.has(name)) throw new Error(`pipeline blob has no placement for bone ${name}`);
  }
  if (known.size !== contract.bones.length) {
    throw new Error('pipeline blob has a bone that is not in the contract');
  }
}

function boneIndex(name) {
  const index = BONES.findIndex((bone) => bone.name === name);
  if (index < 0) throw new Error(`missing bone ${name}`);
  return index;
}

function worldOf(name) {
  const bone = BONES[boneIndex(name)];
  if (!bone.parent) return bone.t.slice();
  const parent = worldOf(bone.parent);
  return [parent[0] + bone.t[0], parent[1] + bone.t[1], parent[2] + bone.t[2]];
}

function quatIdentity() {
  return [0, 0, 0, 1];
}

function quatAxisAngle(ax, ay, az, angle) {
  const half = angle * 0.5;
  const s = Math.sin(half);
  return [ax * s, ay * s, az * s, Math.cos(half)];
}

function uvSphere(radius, cx, cy, cz, widthSeg, heightSeg) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let y = 0; y <= heightSeg; y += 1) {
    const v = y / heightSeg;
    const theta = v * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let x = 0; x <= widthSeg; x += 1) {
      const phi = (x / widthSeg) * Math.PI * 2;
      const nx = Math.cos(phi) * sinT;
      const ny = cosT;
      const nz = Math.sin(phi) * sinT;
      normals.push(nx, ny, nz);
      positions.push(cx + nx * radius, cy + ny * radius, cz + nz * radius);
    }
  }
  const stride = widthSeg + 1;
  for (let y = 0; y < heightSeg; y += 1) {
    for (let x = 0; x < widthSeg; x += 1) {
      const a = y * stride + x;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { positions, normals, indices };
}

function ellipsoid(rx, ry, rz, cx, cy, cz, widthSeg, heightSeg) {
  const base = uvSphere(1, 0, 0, 0, widthSeg, heightSeg);
  const positions = [];
  const normals = [];
  for (let i = 0; i < base.positions.length; i += 3) {
    const nx = base.normals[i];
    const ny = base.normals[i + 1];
    const nz = base.normals[i + 2];
    positions.push(cx + nx * rx, cy + ny * ry, cz + nz * rz);
    const lx = nx / rx;
    const ly = ny / ry;
    const lz = nz / rz;
    const len = Math.hypot(lx, ly, lz) || 1;
    normals.push(lx / len, ly / len, lz / len);
  }
  return { positions, normals, indices: base.indices };
}

function octahedron(radius, cx, cy, cz) {
  const p = [
    [0, radius, 0],
    [radius, 0, 0],
    [0, 0, radius],
    [-radius, 0, 0],
    [0, 0, -radius],
    [0, -radius, 0],
  ].map(([x, y, z]) => [cx + x, cy + y, cz + z]);
  const faces = [
    [0, 2, 1],
    [0, 1, 4],
    [0, 4, 3],
    [0, 3, 2],
    [5, 1, 2],
    [5, 4, 1],
    [5, 3, 4],
    [5, 2, 3],
  ];
  const positions = [];
  const normals = [];
  const indices = [];
  faces.forEach((face, faceIndex) => {
    const a = p[face[0]];
    const b = p[face[1]];
    const c = p[face[2]];
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    for (const vertex of [a, b, c]) {
      positions.push(vertex[0], vertex[1], vertex[2]);
      normals.push(nx, ny, nz);
    }
    const base = faceIndex * 3;
    indices.push(base, base + 1, base + 2);
  });
  return { positions, normals, indices };
}

function mergeParts(parts) {
  const positions = [];
  const normals = [];
  const indices = [];
  const joints = [];
  const weights = [];
  for (const part of parts) {
    const base = positions.length / 3;
    positions.push(...part.positions);
    normals.push(...part.normals);
    for (const index of part.indices) indices.push(index + base);
    const count = part.positions.length / 3;
    for (let i = 0; i < count; i += 1) {
      joints.push(part.joint, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
  }
  return { positions, normals, indices, joints, weights };
}

function componentMinMax(values, stride) {
  const min = new Array(stride).fill(Infinity);
  const max = new Array(stride).fill(-Infinity);
  for (let i = 0; i < values.length; i += stride) {
    for (let k = 0; k < stride; k += 1) {
      const value = values[i + k];
      if (value < min[k]) min[k] = value;
      if (value > max[k]) max[k] = value;
    }
  }
  return { min, max };
}

class Bin {
  constructor() {
    this.parts = [];
    this.length = 0;
    this.accessors = [];
    this.bufferViews = [];
  }

  pad(alignment) {
    const extra = this.length % alignment;
    if (!extra) return;
    const bytes = Buffer.alloc(alignment - extra);
    this.parts.push(bytes);
    this.length += bytes.length;
  }

  view(arrayBuffer, componentType, type, stride, withMinMax) {
    this.pad(4);
    const offset = this.length;
    this.parts.push(arrayBuffer);
    this.length += arrayBuffer.length;
    const bufferView = this.bufferViews.length;
    this.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: arrayBuffer.length });
    const count = arrayBuffer.length / (componentType === USHORT ? 2 : 4) / stride;
    const accessor = {
      bufferView,
      byteOffset: 0,
      componentType,
      count,
      type,
    };
    if (withMinMax) {
      const values = [];
      if (componentType === FLOAT) {
        for (let i = 0; i < arrayBuffer.length; i += 4) values.push(arrayBuffer.readFloatLE(i));
      } else {
        for (let i = 0; i < arrayBuffer.length; i += 2) values.push(arrayBuffer.readUInt16LE(i));
      }
      const range = componentMinMax(values, stride);
      accessor.min = range.min;
      accessor.max = range.max;
    }
    const index = this.accessors.length;
    this.accessors.push(accessor);
    return index;
  }

  floats(values, type, withMinMax) {
    const stride = type === 'SCALAR' ? 1 : type === 'VEC3' ? 3 : type === 'VEC4' ? 4 : 16;
    const buf = Buffer.alloc(values.length * 4);
    for (let i = 0; i < values.length; i += 1) buf.writeFloatLE(values[i], i * 4);
    return this.view(buf, FLOAT, type, stride, withMinMax);
  }

  ushorts(values, type = 'SCALAR') {
    const stride = type === 'VEC4' ? 4 : 1;
    const buf = Buffer.alloc(values.length * 2);
    for (let i = 0; i < values.length; i += 1) buf.writeUInt16LE(values[i], i * 2);
    return this.view(buf, USHORT, type, stride, type === 'SCALAR');
  }

  toBuffer() {
    return Buffer.concat(this.parts);
  }
}

function colorFactor(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

function pbr(material) {
  return {
    name: material.name,
    pbrMetallicRoughness: {
      baseColorFactor: colorFactor(material.baseColor),
      metallicFactor: material.metallic,
      roughnessFactor: material.roughness,
    },
    emissiveFactor: colorFactor(material.emissive).slice(0, 3),
    alphaMode: 'OPAQUE',
    doubleSided: false,
  };
}

function clipSeconds(name) {
  const clip = contract.clips.find((item) => item.name === name);
  if (!clip) throw new Error(`missing clip ${name}`);
  return clip.seconds;
}

function channel(bin, node, path, times, values) {
  const element = path === 'rotation' ? 4 : 3;
  const type = element === 4 ? 'VEC4' : 'VEC3';
  return {
    sampler: {
      input: bin.floats(times, 'SCALAR', true),
      output: bin.floats(values, type, false),
      interpolation: 'LINEAR',
    },
    target: { node, path },
  };
}

function morphDeltas(totalVerts, bodyPositions, bodyCenter, kind) {
  const delta = new Array(totalVerts * 3).fill(0);
  const count = bodyPositions.length / 3;
  for (let i = 0; i < count; i += 1) {
    const x = bodyPositions[i * 3];
    const y = bodyPositions[i * 3 + 1];
    const z = bodyPositions[i * 3 + 2];
    const dx = x - bodyCenter[0];
    const dy = y - bodyCenter[1];
    const dz = z - bodyCenter[2];
    let ox = 0;
    let oy = 0;
    let oz = 0;
    if (kind === 'blink_L' && dx < -0.02 && dy > 0) oy = -0.04;
    if (kind === 'blink_R' && dx > 0.02 && dy > 0) oy = -0.04;
    if (kind === 'happy') {
      ox = dx * 0.04;
      oy = dy > 0 ? 0.02 : -0.01;
    }
    if (kind === 'surprised') {
      ox = dx * 0.06;
      oy = dy * 0.06;
      oz = dz * 0.04;
    }
    if (kind === 'sleepy' && dy > 0) oy = -0.05;
    if (kind === 'thinking' && dy > 0) ox = 0.02;
    if (kind === 'curious' && dy > 0) oz = 0.03;
    delta[i * 3] = ox;
    delta[i * 3 + 1] = oy;
    delta[i * 3 + 2] = oz;
  }
  return delta;
}

function buildPipelineBlob() {
  assertContractBones();
  const bin = new Bin();
  const nodes = BONES.map((bone) => {
    const node = { name: bone.name };
    if (bone.t[0] || bone.t[1] || bone.t[2]) node.translation = bone.t.slice();
    return node;
  });
  BONES.forEach((bone, index) => {
    if (!bone.parent) return;
    const parent = boneIndex(bone.parent);
    nodes[parent].children = nodes[parent].children || [];
    nodes[parent].children.push(index);
  });

  const bodyCenter = worldOf('body');
  const headCenter = worldOf('head');
  const part = (geometry, jointName) => ({ ...geometry, joint: boneIndex(jointName) });
  const bodySphere = uvSphere(0.22, bodyCenter[0], bodyCenter[1], bodyCenter[2], 12, 8);
  const milk = mergeParts([
    part(bodySphere, 'body'),
    part(uvSphere(0.22, headCenter[0], headCenter[1], headCenter[2], 12, 8), 'head'),
    part(ellipsoid(0.06, 0.16, 0.04, ...worldOf('ear_L_02'), 8, 6), 'ear_L_01'),
    part(ellipsoid(0.06, 0.16, 0.04, ...worldOf('ear_R_02'), 8, 6), 'ear_R_01'),
    part(uvSphere(0.045, ...worldOf('paw_FL'), 6, 4), 'paw_FL'),
    part(uvSphere(0.045, ...worldOf('paw_FR'), 6, 4), 'paw_FR'),
    part(uvSphere(0.04, ...worldOf('paw_BL'), 6, 4), 'paw_BL'),
    part(uvSphere(0.04, ...worldOf('paw_BR'), 6, 4), 'paw_BR'),
    ...['tail_01', 'tail_02', 'tail_03', 'tail_04', 'tail_05', 'tail_06'].map((name) =>
      part(uvSphere(0.035, ...worldOf(name), 6, 4), name),
    ),
  ]);
  const accent = mergeParts([
    part(uvSphere(0.055, ...worldOf('earModule_L'), 8, 6), 'earModule_L'),
    part(uvSphere(0.055, ...worldOf('earModule_R'), 8, 6), 'earModule_R'),
  ]);
  const glow = mergeParts([part(octahedron(0.055, ...worldOf('forehead')), 'forehead')]);
  const eyes = mergeParts([
    part(uvSphere(0.045, ...worldOf('eye_L'), 8, 6), 'eye_L'),
    part(uvSphere(0.045, ...worldOf('eye_R'), 8, 6), 'eye_R'),
  ]);

  const targets = contract.morphs.map((name) => ({
    POSITION: bin.floats(morphDeltas(milk.positions.length / 3, bodySphere.positions, bodyCenter, name), 'VEC3', true),
  }));

  function primitive(geometry, material) {
    return {
      attributes: {
        POSITION: bin.floats(geometry.positions, 'VEC3', true),
        NORMAL: bin.floats(geometry.normals, 'VEC3', false),
        JOINTS_0: bin.ushorts(geometry.joints, 'VEC4'),
        WEIGHTS_0: bin.floats(geometry.weights, 'VEC4', false),
      },
      indices: bin.ushorts(geometry.indices),
      material,
      mode: 4,
    };
  }

  const milkPrim = primitive(milk, 0);
  milkPrim.targets = targets;
  const meshes = [
    { name: 'pipeline_body', primitives: [milkPrim], extras: { targetNames: contract.morphs.slice() } },
    { name: 'pipeline_accent', primitives: [primitive(accent, 1)] },
    { name: 'pipeline_glow', primitives: [primitive(glow, 2)] },
    { name: 'pipeline_eyes', primitives: [primitive(eyes, 3)] },
  ];

  const inverseBind = [];
  for (const bone of BONES) {
    const world = worldOf(bone.name);
    inverseBind.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -world[0], -world[1], -world[2], 1);
  }
  const skin = {
    name: 'pipeline',
    inverseBindMatrices: bin.floats(inverseBind, 'MAT4', false),
    joints: BONES.map((_, index) => index),
    skeleton: 0,
  };

  const meshNodeStart = nodes.length;
  meshes.forEach((mesh, index) => {
    nodes.push({ name: mesh.name, mesh: index, skin: 0 });
  });

  const animations = [];
  function addClip(name, channels) {
    const samplers = [];
    const outChannels = [];
    for (const item of channels) {
      const built = channel(bin, item.node, item.path, item.times, item.values);
      outChannels.push({ sampler: samplers.length, target: built.target });
      samplers.push(built.sampler);
    }
    animations.push({ name, samplers, channels: outChannels });
  }

  const root = boneIndex('root');
  const head = boneIndex('head');
  const tail = boneIndex('tail_01');
  const idle = clipSeconds('idle_loop');
  addClip('idle_loop', [
    {
      node: root,
      path: 'translation',
      times: [0, idle / 2, idle],
      values: [0, 0, 0, 0, 0.03, 0, 0, 0, 0],
    },
    {
      node: tail,
      path: 'rotation',
      times: [0, idle / 2, idle],
      values: [...quatIdentity(), ...quatAxisAngle(0, 0, 1, 0.35), ...quatIdentity()],
    },
  ]);
  const tap = clipSeconds('tap_jump');
  addClip('tap_jump', [
    {
      node: root,
      path: 'translation',
      times: [0, tap * 0.36, tap],
      values: [0, 0, 0, 0, 0.12, 0, 0, 0, 0],
    },
  ]);
  const shake = clipSeconds('shake_spin');
  addClip('shake_spin', [
    {
      node: root,
      path: 'rotation',
      times: [0, shake * 0.25, shake * 0.5, shake * 0.75, shake],
      values: [
        ...quatAxisAngle(0, 1, 0, 0),
        ...quatAxisAngle(0, 1, 0, Math.PI * 0.5),
        ...quatAxisAngle(0, 1, 0, Math.PI),
        ...quatAxisAngle(0, 1, 0, Math.PI * 1.5),
        ...quatAxisAngle(0, 1, 0, Math.PI * 1.98),
      ],
    },
  ]);
  const thinking = clipSeconds('thinking_loop');
  addClip('thinking_loop', [
    {
      node: head,
      path: 'rotation',
      times: [0, thinking / 2, thinking],
      values: [...quatIdentity(), ...quatAxisAngle(0, 0, 1, 0.18), ...quatIdentity()],
    },
  ]);
  const idea = clipSeconds('idea_found');
  addClip('idea_found', [
    {
      node: root,
      path: 'translation',
      times: [0, idea * 0.35, idea],
      values: [0, 0, 0, 0, 0.1, 0, 0, 0.02, 0],
    },
    {
      node: boneIndex('ear_L_01'),
      path: 'rotation',
      times: [0, idea],
      values: [...quatIdentity(), ...quatAxisAngle(0, 0, 1, -0.2)],
    },
    {
      node: boneIndex('ear_R_01'),
      path: 'rotation',
      times: [0, idea],
      values: [...quatIdentity(), ...quatAxisAngle(0, 0, 1, 0.2)],
    },
  ]);
  const celebrate = clipSeconds('celebrate');
  addClip('celebrate', [
    {
      node: root,
      path: 'translation',
      times: [0, 0.4, 0.8, 1.4, 1.8, celebrate],
      values: [0, 0, 0, 0, 0.08, 0, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, 0, 0, 0],
    },
  ]);
  const drowsy = clipSeconds('drowsy');
  const droop = quatAxisAngle(1, 0, 0, 0.45);
  addClip('drowsy', [
    {
      node: head,
      path: 'rotation',
      times: [0, drowsy * 0.5, drowsy],
      values: [...quatIdentity(), ...droop, ...droop],
    },
  ]);
  const sleep = clipSeconds('sleep_loop');
  addClip('sleep_loop', [
    {
      node: root,
      path: 'translation',
      times: [0, sleep / 2, sleep],
      values: [0, 0, 0, 0, 0.015, 0, 0, 0, 0],
    },
  ]);
  const wake = clipSeconds('wake');
  addClip('wake', [
    {
      node: head,
      path: 'rotation',
      times: [0, wake],
      values: [...droop, ...quatIdentity()],
    },
  ]);

  const expected = new Set(contract.clips.map((clip) => clip.name));
  for (const clip of animations) {
    if (!expected.has(clip.name)) throw new Error(`unexpected clip ${clip.name}`);
    expected.delete(clip.name);
  }
  if (expected.size) throw new Error(`pipeline blob missed clips ${[...expected].join(', ')}`);

  const binBuffer = bin.toBuffer();
  const json = {
    asset: {
      version: '2.0',
      generator: 'kusja-pipeline-blob',
      extras: {
        kusjaRole: contract.pipelineMarker,
        note: 'Not Kusja. A rigged blob that satisfies the asset contract so the renderer and the validator can be tested.',
      },
    },
    scene: 0,
    scenes: [{ name: 'pipeline', nodes: [0, ...meshes.map((_, index) => meshNodeStart + index)] }],
    nodes,
    meshes,
    skins: [skin],
    materials: contract.materials.map(pbr),
    animations,
    accessors: bin.accessors,
    bufferViews: bin.bufferViews,
    buffers: [{ byteLength: binBuffer.length }],
  };
  return writeGlb(json, binBuffer);
}

function readGlb(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) {
    throw new Error('not a glb file');
  }
  const length = buf.readUInt32LE(8);
  let offset = 12;
  let jsonChunk = null;
  let binChunk = null;
  while (offset + 8 <= buf.length && offset < length) {
    const chunkLength = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const data = buf.subarray(offset + 8, offset + 8 + chunkLength);
    if (chunkType === 0x4e4f534a) jsonChunk = data;
    if (chunkType === 0x004e4942) binChunk = data;
    offset += 8 + chunkLength;
  }
  if (!jsonChunk) throw new Error('glb is missing the JSON chunk');
  const json = JSON.parse(jsonChunk.toString('utf8'));
  const byteLength = json.buffers && json.buffers[0] ? json.buffers[0].byteLength : 0;
  const bin = binChunk ? Buffer.from(binChunk.subarray(0, byteLength)) : Buffer.alloc(0);
  return { json, bin };
}

function writeGlb(json, bin) {
  const copy = { ...json, buffers: [{ byteLength: bin.length }] };
  const jsonBuf = Buffer.from(JSON.stringify(copy));
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  const binPad = (4 - (bin.length % 4)) % 4;
  const total = 12 + 8 + jsonBuf.length + jsonPad + 8 + bin.length + binPad;
  const out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  let cursor = 12;
  out.writeUInt32LE(jsonBuf.length + jsonPad, cursor);
  out.writeUInt32LE(0x4e4f534a, cursor + 4);
  jsonBuf.copy(out, cursor + 8);
  out.fill(0x20, cursor + 8 + jsonBuf.length, cursor + 8 + jsonBuf.length + jsonPad);
  cursor += 8 + jsonBuf.length + jsonPad;
  out.writeUInt32LE(bin.length + binPad, cursor);
  out.writeUInt32LE(0x004e4942, cursor + 4);
  bin.copy(out, cursor + 8);
  return out;
}

module.exports = { buildPipelineBlob, readGlb, writeGlb };
