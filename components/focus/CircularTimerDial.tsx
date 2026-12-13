import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo } from "react";
import { Dimensions, Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { MOTION } from "../../constants/motion";
import { useTheme } from "../../context/ThemeContext";
import { useTimerRemainingSeconds } from "../../hooks/useTimerRemainingSeconds";
import { useTimerStore } from "../../stores/timerStore";
import { blendOpaque, hexToRgba } from "../../utils/color";
import { G2View } from "../ui/G2View";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const DIAL_SIZE = Math.min(SCREEN_WIDTH * 0.76, 290);
const STROKE_WIDTH = 9;
const RADIUS = (DIAL_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = DIAL_SIZE / 2;

/** Build two batched SVG path strings (minor + 5-min major ticks) once. */
function buildTickPaths(): { minorPath: string; majorPath: string } {
  const outerR = RADIUS - 12;
  const minorInnerR = outerR - 5;
  const majorInnerR = outerR - 10;
  const minorParts: string[] = [];
  const majorParts: string[] = [];

  for (let i = 0; i < 60; i++) {
    const rad = (i * 6 * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const isMajor = i % 5 === 0;
    const innerR = isMajor ? majorInnerR : minorInnerR;
    const x1 = (CENTER + innerR * cos).toFixed(2);
    const y1 = (CENTER + innerR * sin).toFixed(2);
    const x2 = (CENTER + outerR * cos).toFixed(2);
    const y2 = (CENTER + outerR * sin).toFixed(2);
    const seg = `M${x1} ${y1}L${x2} ${y2}`;
    if (isMajor) {
      majorParts.push(seg);
    } else {
      minorParts.push(seg);
    }
  }

  return {
    minorPath: minorParts.join(" "),
    majorPath: majorParts.join(" "),
  };
}

const DialTicksLayer = React.memo(function DialTicksLayer({
  trackColor,
  minorTickColor,
  majorTickColor,
  minorPath,
  majorPath,
}: {
  trackColor: string;
  minorTickColor: string;
  majorTickColor: string;
  minorPath: string;
  majorPath: string;
}) {
  return (
    <>
      <Circle
        cx={CENTER}
        cy={CENTER}
        r={RADIUS}
        stroke={trackColor}
        strokeWidth={STROKE_WIDTH}
        fill="none"
      />
      <Path
        d={minorPath}
        stroke={minorTickColor}
        strokeWidth={1.25}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={majorPath}
        stroke={majorTickColor}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
});

export interface CircularTimerDialProps {
  selectedDuration: number;
  selectedMode: "Free" | "Pomodoro";
}

export const CircularTimerDial: React.FC<CircularTimerDialProps> = ({
  selectedDuration,
  selectedMode,
}) => {
  const { theme, isDarkMode } = useTheme();
  const reducedMotion = useReducedMotion();

  // Granular store subscriptions (only dial re-renders on seconds tick)
  const isActive = useTimerStore((s) => s.isActive);
  const isCompleted = useTimerStore((s) => s.isCompleted);
  const targetEndTime = useTimerStore((s) => s.targetEndTime);
  const duration = useTimerStore((s) => s.duration);
  const pomodoroMode = useTimerStore((s) => s.pomodoroMode);
  const pomodoroPhase = useTimerStore((s) => s.pomodoroPhase);
  const pausedTimeRemaining = useTimerStore((s) => s.pausedTimeRemaining);

  const remainingSeconds = useTimerRemainingSeconds();

  const isPaused =
    !isActive &&
    !isCompleted &&
    pausedTimeRemaining !== null &&
    pausedTimeRemaining > 0;
  const isSessionInProgress =
    !isCompleted && (isActive || targetEndTime !== null || isPaused);

  const showDurationPicker = !isSessionInProgress && !isCompleted;

  const displayTime = showDurationPicker
    ? selectedMode === "Pomodoro"
      ? 25 * 60
      : selectedDuration
    : isActive
      ? remainingSeconds
      : pausedTimeRemaining ?? duration ?? selectedDuration;

  const totalDuration = showDurationPicker
    ? selectedMode === "Pomodoro"
      ? 25 * 60
      : selectedDuration
    : duration || displayTime || 1;

  const setupProgress = Math.max(0.15, Math.min(1, displayTime / 3600));
  const progress = isCompleted
    ? 0
    : showDurationPicker
      ? setupProgress
      : Math.max(0, Math.min(1, displayTime / totalDuration));

  const isBreakPhase = Boolean(
    pomodoroMode &&
      !showDurationPicker &&
      (pomodoroPhase === "shortBreak" || pomodoroPhase === "longBreak")
  );

  // Animate normalized progress on the UI thread for both arc & rotating tip dot
  const animatedProgress = useSharedValue(progress);
  useEffect(() => {
    if (reducedMotion) {
      animatedProgress.value = progress;
      return;
    }
    if (isActive) {
      animatedProgress.value = withTiming(progress, {
        duration: 950,
        easing: Easing.linear,
      });
    } else {
      animatedProgress.value = withSpring(progress, MOTION.spring.gentle);
    }
  }, [progress, isActive, animatedProgress, reducedMotion]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - animatedProgress.value),
  }));

  const tipContainerStyle = useAnimatedStyle(() => ({
    opacity: animatedProgress.value <= 0.01 ? 0 : 1,
    transform: [{ rotate: `${animatedProgress.value * 360}deg` }],
  }));

  // Single slow halo breath when focusing (4s) or resting (5s); steady otherwise
  const haloBreath = useSharedValue(0);
  const ambientOpacity = useSharedValue(isActive ? 0.72 : 0.4);

  useEffect(() => {
    const targetAmbient = isCompleted
      ? 0.6
      : isActive
        ? 0.75
        : isPaused
          ? 0.45
          : 0.35;

    ambientOpacity.value = reducedMotion
      ? targetAmbient
      : withTiming(targetAmbient, {
          duration: MOTION.duration.slow,
          easing: MOTION.easing.easeOut,
        });

    if (isActive && !reducedMotion) {
      haloBreath.value = 0;
      haloBreath.value = withRepeat(
        withTiming(1, {
          duration: isBreakPhase
            ? MOTION.duration.restBreath
            : MOTION.duration.breath,
          easing: MOTION.easing.easeInOut,
        }),
        -1,
        true
      );
      return () => cancelAnimation(haloBreath);
    }

    cancelAnimation(haloBreath);
    haloBreath.value = 0;
  }, [isActive, isCompleted, isPaused, isBreakPhase, reducedMotion, haloBreath, ambientOpacity]);

  const haloAnimatedStyle = useAnimatedStyle(() => {
    const scale = isActive && !reducedMotion ? 0.98 + haloBreath.value * 0.05 : 1;
    const opacity =
      ambientOpacity.value *
      (isActive && !reducedMotion ? 0.72 + haloBreath.value * 0.28 : 1);
    return {
      opacity,
      transform: [{ scale }],
    };
  });

  const tickPaths = useMemo(() => buildTickPaths(), []);

  const arcColor = isBreakPhase ? theme.colors.success : theme.colors.primary;
  const minorTickColor = isDarkMode
    ? "rgba(255, 252, 245, 0.14)"
    : "rgba(27, 25, 23, 0.12)";
  const majorTickColor = isDarkMode
    ? "rgba(255, 252, 245, 0.34)"
    : "rgba(27, 25, 23, 0.28)";

  const haloBackground = useMemo(() => {
    const tintSource = isCompleted || isBreakPhase ? theme.colors.success : theme.colors.primary;
    return hexToRgba(
      blendOpaque(tintSource, theme.colors.background, isDarkMode ? 0.35 : 0.22),
      isDarkMode ? 0.42 : 0.55
    );
  }, [isCompleted, isBreakPhase, theme.colors.success, theme.colors.primary, theme.colors.background, isDarkMode]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const getStatusInfo = () => {
    if (isCompleted) {
      return {
        label: "Complete",
        icon: "checkmark-circle" as const,
        color: theme.colors.primaryText,
      };
    }
    if (pomodoroMode && !showDurationPicker) {
      if (pomodoroPhase === "work") {
        return {
          label: "Focus sprint",
          icon: "flame" as const,
          color: theme.colors.primaryText,
        };
      }
      return {
        label: pomodoroPhase === "shortBreak" ? "Short rest" : "Long rest",
        icon: "cafe" as const,
        color: theme.colors.successText,
      };
    }
    if (isActive) {
      return {
        label: "In focus",
        icon: "pulse" as const,
        color: theme.colors.primaryText,
      };
    }
    if (isPaused) {
      return {
        label: "Paused",
        icon: "pause" as const,
        color: theme.colors.textSecondary,
      };
    }
    return {
      label: "Ready",
      icon: "radio-button-on" as const,
      color: theme.colors.textSecondary,
    };
  };

  const statusInfo = getStatusInfo();

  return (
    <View style={styles.dialWrapper}>
      {/* Single slow breathing halo behind dial */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloRing,
          { backgroundColor: haloBackground },
          haloAnimatedStyle,
        ]}
      />

      {/* Dial face with soft floating elevation */}
      <View
        style={[
          styles.dialShadowContainer,
          {
            backgroundColor: theme.colors.surface,
            borderColor: isDarkMode ? theme.colors.rimHighlight : theme.colors.border,
            shadowColor: theme.colors.shadow,
            shadowOpacity: isDarkMode ? 0.35 : 0.08,
          },
        ]}
      >
        <View style={styles.dialOuter}>
          {/* Static Memoized Ticks + UI-thread Animated Progress Arc */}
          <Svg
            width={DIAL_SIZE}
            height={DIAL_SIZE}
            style={[StyleSheet.absoluteFill, { transform: [{ rotate: "-90deg" }] }]}
          >
            <DialTicksLayer
              trackColor={theme.colors.track}
              minorTickColor={minorTickColor}
              majorTickColor={majorTickColor}
              minorPath={tickPaths.minorPath}
              majorPath={tickPaths.majorPath}
            />
            <AnimatedCircle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={arcColor}
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              animatedProps={animatedCircleProps}
              strokeLinecap="round"
            />
          </Svg>

          {/* Rotating Tip Indicator */}
          <Animated.View
            pointerEvents="none"
            style={[styles.tipOverlay, tipContainerStyle]}
          >
            <View
              style={[
                styles.tipDot,
                {
                  backgroundColor: theme.colors.onPrimary,
                  borderColor: arcColor,
                },
              ]}
            />
          </Animated.View>

          {/* Center Dial Content */}
          <View
            style={styles.dialContent}
            accessible={true}
            accessibilityRole="progressbar"
            accessibilityLabel={`Timer: ${Math.floor(displayTime / 60)} minutes and ${
              displayTime % 60
            } seconds remaining`}
            accessibilityValue={{ min: 0, max: totalDuration, now: displayTime }}
          >
            {/* Session Status Tag */}
            <G2View
              style={[
                styles.statusTag,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            >
              <Ionicons name={statusInfo.icon} size={11} color={statusInfo.color} />
              <Text
                style={[
                  styles.statusTagText,
                  { color: statusInfo.color, fontFamily: theme.fonts.bold },
                ]}
              >
                {statusInfo.label}
              </Text>
            </G2View>

            {/* Tabular Timer Text */}
            <Text
              style={[
                styles.timerDigits,
                {
                  color: theme.colors.text,
                  fontFamily: theme.fonts.bold,
                },
              ]}
            >
              {formatTime(displayTime)}
            </Text>

            {/* Micro Subtitle */}
            <Text
              style={[
                styles.timerSubtext,
                {
                  color: theme.colors.textSecondary,
                  fontFamily: theme.fonts.medium,
                },
              ]}
            >
              {isCompleted
                ? "Mindful session complete"
                : showDurationPicker
                  ? `Ready • ${Math.round(displayTime / 60)} minutes`
                  : `${Math.round(progress * 100)}% remaining`}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const HALO_SIZE = DIAL_SIZE + 28;

const styles = StyleSheet.create({
  dialWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 18,
  },
  haloRing: {
    position: "absolute",
    width: HALO_SIZE,
    height: HALO_SIZE,
    borderRadius: HALO_SIZE / 2,
  },
  dialShadowContainer: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 12 },
        shadowRadius: 28,
      },
      android: { elevation: 6 },
    }),
  },
  dialOuter: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  tipOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  tipDot: {
    width: STROKE_WIDTH + 3,
    height: STROKE_WIDTH + 3,
    borderRadius: (STROKE_WIDTH + 3) / 2,
    borderWidth: 2,
    marginTop: -1.5,
  },
  dialContent: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  statusTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    borderCurve: "continuous",
    marginBottom: 8,
  },
  statusTagText: {
    fontSize: 11,
    letterSpacing: 0.3,
  },
  timerDigits: {
    fontSize: 52,
    letterSpacing: -1.5,
    fontVariant: ["tabular-nums"],
  },
  timerSubtext: {
    fontSize: 12,
    marginTop: 4,
    letterSpacing: 0.2,
  },
});
