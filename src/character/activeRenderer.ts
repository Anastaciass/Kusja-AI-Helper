import { standInRenderer } from './StandIn';

/**
 * Phase 6: replace `standInRenderer` with a GLB renderer that implements
 * the same props (see StandIn.tsx). Prefer react-native-filament.
 * Fall back to React Three Fiber / expo-gl only if filament cannot ship
 * in this Expo SDK. Set `isStandIn` to false and do not draw the stand-in label.
 */
export const activeCharacterRenderer = standInRenderer;
