import { Easing } from "react-native-reanimated";

/**
 * Shared motion design tokens for Zen-app.
 * - Springs are reserved for direct touch feedback and milestone moments.
 * - Timing + cubic bezier easings are used for fades and state crossfades.
 */
export const MOTION = {
  spring: {
    tactile: { damping: 18, stiffness: 320, mass: 0.7 },
    snappy: { damping: 20, stiffness: 260, mass: 0.8 },
    gentle: { damping: 22, stiffness: 140, mass: 1 },
    celebrate: { damping: 12, stiffness: 200, mass: 0.8 },
  },
  duration: {
    instant: 100,
    fast: 160,
    normal: 240,
    slow: 360,
    breath: 4000,
    restBreath: 5000,
  },
  easing: {
    easeOut: Easing.bezier(0.22, 1, 0.36, 1),
    easeInOut: Easing.bezier(0.45, 0, 0.55, 1),
  },
} as const;
