import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, Vibration } from 'react-native';

/**
 * Tracks the OS reduced-motion accessibility setting so animations can
 * simplify or skip motion cleanly.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (active) {
          setReduced(Boolean(enabled));
        }
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      enabled => {
        if (active) {
          setReduced(Boolean(enabled));
        }
      },
    );

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return reduced;
}

export type HapticKind = 'selection' | 'impactLight' | 'success' | 'warning';

/**
 * Restrained haptic feedback wrapper safe across iOS, Android, and Jest.
 */
export function triggerHaptic(kind: HapticKind = 'selection', reduceMotion = false): void {
  if (reduceMotion) {
    return;
  }

  try {
    // Lazy require avoids crashing if native module isn't linked in unit tests
    const Haptic = require('react-native-haptic-feedback')?.default;
    if (Haptic && typeof Haptic.trigger === 'function') {
      const map: Record<HapticKind, string> = {
        selection: 'selection',
        impactLight: Platform.OS === 'ios' ? 'impactLight' : 'soft',
        success: 'notificationSuccess',
        warning: 'notificationWarning',
      };
      Haptic.trigger(map[kind], {
        enableVibrateFallback: false,
        ignoreAndroidSystemSettings: false,
      });
      return;
    }
  } catch {
    // Fall through gracefully
  }

  if (Platform.OS === 'android' && kind !== 'selection') {
    try {
      Vibration.vibrate(kind === 'warning' ? 24 : 12);
    } catch {
      // Ignore permission or test runtime errors
    }
  }
}
