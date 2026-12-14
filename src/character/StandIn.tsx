import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import type { CharacterState } from './machine';
import { colors, fonts } from '../theme/theme';

export type CharacterRendererProps = {
  state: CharacterState;
  reducedMotion: boolean;
  paused: boolean;
  size: number;
  standInLabel: string;
  accessibilityLabel: string;
  onPress?: () => void;
  /** Spoken when the real model is on screen. The stand-in keeps accessibilityLabel. */
  modelAccessibilityLabel?: string;
};

/**
 * Phase 6 replaces this module with a GLB renderer (react-native-filament first,
 * or R3F / expo-gl if filament is not viable). Keep this props shape.
 * The stand-in label lives here so this view cannot be mistaken for the final Kusja.
 */
export function StandInRenderer({
  state,
  reducedMotion,
  paused,
  size,
  standInLabel,
  accessibilityLabel,
  onPress,
}: CharacterRendererProps) {
  const lift = useSharedValue(0);
  const turn = useSharedValue(0);
  const scale = useSharedValue(1);
  const calm = reducedMotion || paused;

  useEffect(() => {
    cancelAnimation(lift);
    cancelAnimation(turn);
    cancelAnimation(scale);
    lift.value = 0;
    turn.value = 0;
    scale.value = 1;
    if (calm) return;
    if (state === 'idle' || state === 'thinking') {
      lift.value = withRepeat(withSequence(withTiming(-10, { duration: 1700 }), withTiming(0, { duration: 1700 })), -1, false);
    } else if (state === 'tap' || state === 'completed' || state === 'wake') {
      lift.value = withSequence(withTiming(-28, { duration: 180 }), withTiming(0, { duration: 260 }));
      scale.value = withSequence(withTiming(1.05, { duration: 160 }), withTiming(1, { duration: 220 }));
    } else if (state === 'shake') {
      turn.value = withSequence(withTiming(-8, { duration: 70 }), withTiming(8, { duration: 90 }), withTiming(0, { duration: 90 }));
    } else if (state === 'ideaFound') {
      lift.value = withSequence(withTiming(-14, { duration: 180 }), withTiming(0, { duration: 240 }));
    } else if (state === 'drowsy' || state === 'sleeping') {
      scale.value = withRepeat(withSequence(withTiming(0.97, { duration: 2000 }), withTiming(1, { duration: 2000 })), -1, false);
    }
  }, [calm, lift, scale, state, turn]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.value }, { rotate: `${turn.value}deg` }, { scale: scale.value }],
  }));

  const eyes = state === 'sleeping' ? 'closed' : state === 'drowsy' ? 'heavy' : 'open';
  const showSparkles = state === 'ideaFound';

  const graphic = (
    <View
      style={styles.wrap}
      accessible={!onPress}
      accessibilityRole={onPress ? undefined : 'image'}
      accessibilityLabel={onPress ? undefined : accessibilityLabel}
    >
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{standInLabel}</Text>
      </View>
      <Animated.View style={style}>
        <Svg width={size} height={size * 1.05} viewBox="0 0 200 210">
          <Ellipse cx="100" cy="188" rx="46" ry="10" fill="#F6DCE0" />
          <Ellipse cx="100" cy="118" rx="78" ry="70" fill="#FFE4EA" opacity={0.55} />
          <Path d="M58 78 L78 18 L108 70 Z" fill="#FFFEF5" />
          <Path d="M142 78 L122 18 L92 70 Z" fill="#FFFEF5" />
          <Path d="M66 72 L80 32 L100 66 Z" fill="#F4A4B5" />
          <Path d="M134 72 L120 32 L100 66 Z" fill="#F4A4B5" />
          <Ellipse cx="100" cy="112" rx="62" ry="58" fill="#FFFEF5" />
          <Ellipse cx="100" cy="58" rx="10" ry="7" fill="#E25B78" />
          <Circle cx="74" cy="112" r="24" fill="#F7C3CE" />
          <Circle cx="126" cy="112" r="24" fill="#F7C3CE" />
          {eyes === 'closed' ? (
            <>
              <Path d="M58 112 Q74 124 90 112" stroke="#3A2428" strokeWidth="4" fill="none" />
              <Path d="M110 112 Q126 124 142 112" stroke="#3A2428" strokeWidth="4" fill="none" />
            </>
          ) : (
            <>
              <Circle cx="74" cy="112" r={eyes === 'heavy' ? 10 : 16} fill="#3A2428" />
              <Circle cx="126" cy="112" r={eyes === 'heavy' ? 10 : 16} fill="#3A2428" />
              <Circle cx="74" cy="112" r={eyes === 'heavy' ? 4 : 7} fill="#C44B6A" />
              <Circle cx="126" cy="112" r={eyes === 'heavy' ? 4 : 7} fill="#C44B6A" />
              <Circle cx="79" cy="107" r="3" fill="#FFFEF5" />
              <Circle cx="131" cy="107" r="3" fill="#FFFEF5" />
            </>
          )}
          <Ellipse cx="52" cy="132" rx="12" ry="8" fill="#F6DCE0" />
          <Ellipse cx="148" cy="132" rx="12" ry="8" fill="#F6DCE0" />
          <Path d="M90 138 Q100 146 110 138" stroke="#CC4A66" strokeWidth="3" fill="none" strokeLinecap="round" />
          <Ellipse cx="78" cy="176" rx="16" ry="10" fill="#FFFEF5" />
          <Ellipse cx="122" cy="176" rx="16" ry="10" fill="#FFFEF5" />
          <Path d="M150 150 C176 150 184 176 168 188" stroke="#FFFEF5" strokeWidth="14" fill="none" strokeLinecap="round" />
        </Svg>
        {showSparkles ? (
          <>
            <View style={[styles.spark, { top: 18, left: 8 }]} />
            <View style={[styles.spark, { top: 36, right: 6 }]} />
            <View style={[styles.sparkSmall, { bottom: 30, left: 18 }]} />
          </>
        ) : null}
      </Animated.View>
    </View>
  );
  if (!onPress) return graphic;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {graphic}
    </Pressable>
  );
}

export const standInRenderer = {
  id: 'stand-in' as const,
  isStandIn: true,
  Renderer: StandInRenderer,
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  badge: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.raspberry,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  badgeText: {
    color: colors.raspberry,
    fontFamily: fonts.uiSemi,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  spark: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.raspberry,
  },
  sparkSmall: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.mousse,
  },
});
