import { Component, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { PixelRatio, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { colors } from '../theme/theme';
import type { CharacterState } from './machine';
import type { CharacterRendererProps } from './StandIn';
import { clipForState, expressionFor } from './clipMap';
import { loadBundledGlb } from './loadGlb';
import { blinkAmount, earTwitchRadians, wantsHover, wantsLook } from './motion';

type HitTest = (x: number, y: number, width: number, height: number) => boolean;

type Props = CharacterRendererProps & {
  source: number;
  onFailed: () => void;
};

type Twist = { bone: THREE.Object3D; quat: THREE.Quaternion };

export function GltfCharacter({
  source,
  onFailed,
  onPress,
  modelAccessibilityLabel,
  size,
  state,
  reducedMotion,
  paused,
}: Props) {
  const onFailedRef = useRef(onFailed);
  onFailedRef.current = onFailed;
  const bridge = useRef<HitTest | null>(null);
  const layout = useRef({ width: size, height: size * 1.05 });
  const gltf = useLoadedGlb(source, () => onFailedRef.current());

  const onLayout = (event: LayoutChangeEvent) => {
    layout.current = { width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height };
  };
  const onRelease = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent;
    const { width, height } = layout.current;
    if (bridge.current?.(locationX, locationY, width, height)) onPress?.();
  };

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={modelAccessibilityLabel || 'Kusja'}
      onAccessibilityTap={onPress}
      onLayout={onLayout}
      onStartShouldSetResponder={() => true}
      onResponderRelease={onRelease}
      style={{ width: size, height: size * 1.05, backgroundColor: colors.background }}
    >
      {gltf ? (
        <GlErrorBoundary onFailed={() => onFailedRef.current()}>
          <Canvas
            style={{ flex: 1, backgroundColor: colors.background }}
            frameloop={paused ? 'never' : reducedMotion ? 'demand' : 'always'}
            gl={{ antialias: true, alpha: false }}
            camera={{ fov: 32, near: 0.05, far: 40, position: [0, 0.55, 3] }}
            onCreated={({ gl }) => {
              gl.setPixelRatio(Math.min(PixelRatio.get(), 2));
              gl.setClearColor(colors.background, 1);
              gl.outputColorSpace = THREE.SRGBColorSpace;
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.05;
            }}
          >
            <Stage gltf={gltf} state={state} reducedMotion={reducedMotion} paused={paused} bridge={bridge} />
          </Canvas>
        </GlErrorBoundary>
      ) : null}
    </View>
  );
}

function useLoadedGlb(source: number, onFailed: () => void): GLTF | null {
  const onFailedRef = useRef(onFailed);
  onFailedRef.current = onFailed;
  const [gltf, setGltf] = useState<GLTF | null>(null);

  useEffect(() => {
    let live = true;
    setGltf(null);
    loadBundledGlb(source).then(
      (next) => {
        if (!live) return;
        softenMaterials(next.scene);
        setGltf(next);
      },
      () => {
        if (live) onFailedRef.current();
      },
    );
    return () => {
      live = false;
    };
  }, [source]);

  return gltf;
}

function softenMaterials(scene: THREE.Object3D): void {
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) material.side = THREE.DoubleSide;
  });
}

function Stage({
  gltf,
  state,
  reducedMotion,
  paused,
  bridge,
}: {
  gltf: GLTF;
  state: CharacterState;
  reducedMotion: boolean;
  paused: boolean;
  bridge: RefObject<HitTest | null>;
}) {
  const scene = gltf.scene;
  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const bob = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const current = useRef<THREE.AnimationAction | null>(null);
  const applied = useRef<Twist[]>([]);
  const elapsed = useRef(0);
  const invalidate = useThree((item) => item.invalidate);
  const bones = useMemo(() => {
    const map = new Map<string, THREE.Object3D>();
    scene.traverse((object) => {
      if (object.name) map.set(object.name, object);
    });
    return map;
  }, [scene]);

  useEffect(() => {
    return () => {
      mixer.stopAllAction();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of list) material.dispose();
      });
    };
  }, [mixer, scene]);

  useEffect(() => {
    const plan = clipForState(state);
    const clip = THREE.AnimationClip.findByName(gltf.animations, plan.clip);
    undoTwists(applied.current);
    applied.current = [];
    if (!clip) {
      writeExpression(scene, expressionFor(state), 0);
      invalidate();
      return;
    }
    const next = mixer.clipAction(clip);
    next.enabled = true;
    next.setLoop(plan.loop ? THREE.LoopRepeat : THREE.LoopOnce, plan.loop ? Infinity : 1);
    next.clampWhenFinished = !plan.loop;
    const previous = current.current;
    if (reducedMotion) {
      mixer.stopAllAction();
      next.reset().play();
      next.paused = true;
      next.time = 0;
      mixer.update(0);
      if (bob.current) bob.current.position.y = 0;
    } else if (previous && previous !== next) {
      next.paused = false;
      previous.fadeOut(plan.crossfadeSeconds);
      next.reset().fadeIn(plan.crossfadeSeconds).play();
    } else {
      next.paused = false;
      next.reset().fadeIn(plan.crossfadeSeconds).play();
    }
    current.current = next;
    writeExpression(scene, expressionFor(state), 0);
    invalidate();
  }, [gltf.animations, invalidate, mixer, reducedMotion, scene, state]);

  useFrame((_, delta) => {
    if (paused || reducedMotion) return;
    const step = Math.min(delta, 0.05);
    elapsed.current += step;
    undoTwists(applied.current);
    applied.current = [];
    mixer.update(step);
    const time = elapsed.current;
    if (bob.current) bob.current.position.y = wantsHover(state) ? Math.sin(time * 1.7) * 0.02 : 0;
    const expression = expressionFor(state);
    const blink = expression.blink_L === undefined && expression.blink_R === undefined ? blinkAmount(time) : 0;
    if (wantsLook(state)) {
      addTwist(applied.current, bones.get('head'), Math.sin(time * 0.23) * 0.04, Math.sin(time * 0.35) * 0.08, 0);
      addTwist(applied.current, bones.get('eye_L'), Math.sin(time * 0.5) * 0.05, Math.sin(time * 0.4) * 0.08, 0);
      addTwist(applied.current, bones.get('eye_R'), Math.sin(time * 0.5) * 0.05, Math.sin(time * 0.4) * 0.08, 0);
      if (state === 'idle' || state === 'thinking' || state === 'ideaFound') {
        const flick = earTwitchRadians(time);
        addTwist(applied.current, bones.get('ear_L_01'), 0, 0, flick);
        addTwist(applied.current, bones.get('ear_R_01'), 0, 0, -flick * 0.85);
      }
    }
    writeExpression(scene, expression, blink);
    const glow = state === 'ideaFound' || state === 'completed' ? 1 + Math.sin(time * 4) * 0.35 : 1;
    pulseGlow(scene, glow);
  });

  return (
    <>
      <ambientLight intensity={0.62} color="#fff4e8" />
      <directionalLight position={[2.4, 3.6, 4.2]} intensity={1.25} color="#fffaf4" />
      <directionalLight position={[-2.6, 1.4, 2.4]} intensity={0.45} color="#efe4ff" />
      <directionalLight position={[0.4, 2.2, -3.2]} intensity={0.38} color="#ffd5e0" />
      <group ref={bob}>
        <primitive object={scene} />
      </group>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1, 32]} />
        <meshBasicMaterial color="#e7c9a4" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <Frame scene={scene} shadow={shadow} />
      <HitBinder bridge={bridge} target={scene} />
    </>
  );
}

function Frame({ scene, shadow }: { scene: THREE.Object3D; shadow: RefObject<THREE.Mesh | null> }) {
  const camera = useThree((item) => item.camera);
  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const perspective = camera as THREE.PerspectiveCamera;
    const fov = (perspective.fov * Math.PI) / 180;
    const distance = (sphere.radius / Math.sin(fov / 2)) * 1.2;
    perspective.position.set(sphere.center.x, sphere.center.y, sphere.center.z + distance);
    perspective.near = Math.max(0.01, distance / 100);
    perspective.far = distance * 12;
    perspective.lookAt(sphere.center);
    perspective.updateProjectionMatrix();
    if (shadow.current) {
      shadow.current.position.set(sphere.center.x, box.min.y - 0.001, sphere.center.z);
      const scale = Math.max(sphere.radius * 0.7, 0.15);
      shadow.current.scale.set(scale, scale, 1);
    }
  }, [camera, scene, shadow]);
  return null;
}

function HitBinder({ bridge, target }: { bridge: RefObject<HitTest | null>; target: THREE.Object3D }) {
  const camera = useThree((item) => item.camera);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  useEffect(() => {
    bridge.current = (x, y, width, height) => {
      if (width <= 0 || height <= 0) return false;
      raycaster.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1), camera);
      return raycaster.intersectObject(target, true).length > 0;
    };
    return () => {
      bridge.current = null;
    };
  }, [bridge, camera, raycaster, target]);
  return null;
}

function undoTwists(applied: Twist[]): void {
  for (const item of applied) item.bone.quaternion.multiply(item.quat.clone().invert());
}

function addTwist(applied: Twist[], bone: THREE.Object3D | undefined, x: number, y: number, z: number): void {
  if (!bone || (x === 0 && y === 0 && z === 0)) return;
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  bone.quaternion.multiply(quat);
  applied.push({ bone, quat });
}

function writeExpression(root: THREE.Object3D, weights: Readonly<Record<string, number>>, blink: number): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
    const influences = mesh.morphTargetInfluences;
    for (let index = 0; index < influences.length; index += 1) influences[index] = 0;
    for (const [name, value] of Object.entries(weights)) {
      const slot = mesh.morphTargetDictionary[name];
      if (slot !== undefined) influences[slot] = value;
    }
    if (blink <= 0) return;
    const left = mesh.morphTargetDictionary.blink_L;
    const right = mesh.morphTargetDictionary.blink_R;
    if (left !== undefined && weights.blink_L === undefined) influences[left] = blink;
    if (right !== undefined && weights.blink_R === undefined) influences[right] = blink;
  });
}

function pulseGlow(root: THREE.Object3D, factor: number): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (material.name !== 'emissive_raspberry') continue;
      const standard = material as THREE.MeshStandardMaterial;
      const stored = standard.userData.baseEmissive;
      const base = typeof stored === 'number' ? stored : standard.emissiveIntensity;
      if (typeof stored !== 'number') standard.userData.baseEmissive = base;
      standard.emissiveIntensity = base * factor;
    }
  });
}

class GlErrorBoundary extends Component<{ onFailed: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onFailed();
  }

  render(): ReactNode {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
