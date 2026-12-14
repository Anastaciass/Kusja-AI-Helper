import { KusjaRenderer } from './KusjaRenderer';

/**
 * The home screen draws this. It is the GLB renderer. `isStandIn` stays
 * false. When the character file is missing or fails to load, KusjaRenderer
 * mounts the labelled stand-in itself.
 *
 * react-native-filament 1.11.0 does not build on React Native 0.88
 * (RCTCxxBridge was removed; see margelo/react-native-filament#362) and it
 * peers react-native-worklets-core, which fights the Reanimated 4 worklets
 * package this app already uses. The view is @react-three/fiber/native on
 * expo-gl instead.
 */
export const activeCharacterRenderer = {
  id: 'gltf' as const,
  isStandIn: false,
  Renderer: KusjaRenderer,
};
