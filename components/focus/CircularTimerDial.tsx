import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { MOTION } from "../../constants/motion";
import { themeTokens } from "../../constants/themeTokens";
import { useTheme } from "../../context/ThemeContext";
import { useTimerRemainingSeconds } from "../../hooks/useTimerRemainingSeconds";
import { useTimerStore } from "../../stores/timerStore";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const DIAL_SIZE = Math.min(SCREEN_WIDTH * 0.76, 290);
const STROKE_WIDTH = 9;
const RADIUS = (DIAL_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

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

  // High-performance 1Hz countdown hook (computes seconds during render)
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

  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  // Smooth continuous stroke transition
  const animatedOffset = useSharedValue(strokeDashoffset);
  useEffect(() => {
    if (reducedMotion) {
      animatedOffset.value = strokeDashoffset;
      return;
    }
    if (isActive) {
      // 1-second continuous sweep for the active countdown
      animatedOffset.value = withTiming(strokeDashoffset, {
        duration: 950,
        easing: Easing.linear,
      });
    } else {
      // Gentle spring when selecting durations, stopping, or resetting
      animatedOffset.value = withSpring(strokeDashoffset, MOTION.spring.gentle);
    }
  }, [strokeDashoffset, isActive, animatedOffset, reducedMotion]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: animatedOffset.value,
  }));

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
      {/* Floating Dial with Soft Ambient Shadow */}
      <View
        style={[
          styles.dialShadowContainer,
          {
            backgroundColor: theme.colors.surface,
            shadowOpacity: isDarkMode ? 0.35 : 0.08,
          },
        ]}
      >
        <View style={styles.dialOuter}>
          {/* SVG Progress Circle */}
          <Svg
            width={DIAL_SIZE}
            height={DIAL_SIZE}
            style={[StyleSheet.absoluteFill, { transform: [{ rotate: "-90deg" }] }]}
          >
            <Circle
              cx={DIAL_SIZE / 2}
              cy={DIAL_SIZE / 2}
              r={RADIUS}
              stroke={
                isDarkMode
                  ? "rgba(255, 255, 255, 0.08)"
                  : "rgba(0, 0, 0, 0.06)"
              }
              strokeWidth={STROKE_WIDTH}
              fill="none"
            />
            <AnimatedCircle
              cx={DIAL_SIZE / 2}
              cy={DIAL_SIZE / 2}
              r={RADIUS}
              stroke={theme.colors.primary}
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              animatedProps={animatedCircleProps}
              strokeLinecap="round"
            />
          </Svg>

          {/* Center Dial Content */}
          <View
            style={styles.dialContent}
            accessible={true}
            accessibilityRole="progressbar"
            accessibilityLabel={`Timer: ${Math.floor(displayTime / 60)} minutes and ${displayTime % 60
              } seconds remaining`}
            accessibilityValue={{ min: 0, max: totalDuration, now: displayTime }}
          >
            {/* Session Status Tag */}
            <View
              style={[
                styles.statusTag,
                {
                  backgroundColor: theme.colors.primarySoft,
                },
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
            </View>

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
                ? "Mindful Session Complete"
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

const styles = StyleSheet.create({
  dialWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 18,
  },
  dialShadowContainer: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: themeTokens.colors.shadow,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 28,
    elevation: 8,
  },
  dialOuter: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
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
