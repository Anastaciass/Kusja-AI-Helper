import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { SHAKE_COOLDOWN_MS, SHAKE_DELTA_THRESHOLD } from './timing';

/** Listens only while enabled, focused, and the app is in the foreground. */
export function useShake(enabled: boolean, onShake: () => void) {
  const onShakeRef = useRef(onShake);
  onShakeRef.current = onShake;

  useEffect(() => {
    if (!enabled) return;
    let last = { x: 0, y: 0, z: 0 };
    let primed = false;
    let lastTrigger = 0;
    Accelerometer.setUpdateInterval(100);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      if (AppState.currentState !== 'active') return;
      if (!primed) {
        last = { x, y, z };
        primed = true;
        return;
      }
      const delta = Math.hypot(x - last.x, y - last.y, z - last.z);
      last = { x, y, z };
      const now = Date.now();
      if (delta > SHAKE_DELTA_THRESHOLD && now - lastTrigger > SHAKE_COOLDOWN_MS) {
        lastTrigger = now;
        onShakeRef.current();
      }
    });
    return () => subscription.remove();
  }, [enabled]);
}
