import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, {
    Easing,
    SharedValue,
    interpolateColor,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import { SKY_THEME_FROM, SKY_THEME_TO } from "../SetupTimeSteps";

export type SetupPhase = "Your day" | "Your routine" | "Review";

export const SETUP_PHASES: SetupPhase[] = ["Your day", "Your routine", "Review"];

interface PhaseProgressIndicatorProps {
    currentPhase: SetupPhase;
    /** 0..1 progress within the current phase */
    phaseProgress: number;
    isSkyStep?: boolean;
    skyProgress?: SharedValue<number>;
}

function PhaseSegment({
    label,
    index,
    activeIndex,
    phaseProgress,
    isSkyStep,
    skyProgress,
}: {
    label: SetupPhase;
    index: number;
    activeIndex: number;
    phaseProgress: number;
    isSkyStep?: boolean;
    skyProgress?: SharedValue<number>;
}) {
    const { theme } = useTheme();
    const isPast = index < activeIndex;
    const isCurrent = index === activeIndex;
    const targetFill = isPast ? 1 : isCurrent ? Math.max(0.15, Math.min(1, phaseProgress)) : 0;

    const fillAnim = useSharedValue(targetFill);

    useEffect(() => {
        fillAnim.value = withTiming(targetFill, {
            duration: 320,
            easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        });
    }, [targetFill, fillAnim]);

    const fillStyle = useAnimatedStyle(() => ({
        width: `${Math.round(fillAnim.value * 100)}%`,
    }));

    const skyTrackStyle = useAnimatedStyle(() => {
        "worklet";
        if (!isSkyStep || !skyProgress) {
            return { backgroundColor: theme.colors.surfaceMuted };
        }
        return {
            backgroundColor: interpolateColor(
                skyProgress.value,
                [SKY_THEME_FROM, SKY_THEME_TO],
                ["rgba(17,24,39,0.12)", "rgba(255,255,255,0.18)"]
            ),
        };
    }, [isSkyStep, skyProgress, theme.colors.surfaceMuted]);

    const skyLabelStyle = useAnimatedStyle(() => {
        "worklet";
        if (!isSkyStep || !skyProgress) {
            return {
                color: isCurrent
                    ? theme.colors.text
                    : theme.colors.textSecondary,
            };
        }
        return {
            color: interpolateColor(
                skyProgress.value,
                [SKY_THEME_FROM, SKY_THEME_TO],
                isCurrent
                    ? [themeTokens.colors.ink, themeTokens.colors.white]
                    : [themeTokens.colors.gray[600], themeTokens.colors.gray[400]]
            ),
        };
    }, [isSkyStep, skyProgress, isCurrent, theme.colors.text, theme.colors.textSecondary]);

    return (
        <View style={styles.segmentCol}>
            <Animated.View
                style={[
                    styles.track,
                    { backgroundColor: theme.colors.surfaceMuted },
                    isSkyStep && skyTrackStyle,
                ]}
            >
                <Animated.View
                    style={[
                        styles.fill,
                        { backgroundColor: theme.colors.primary },
                        fillStyle,
                    ]}
                />
            </Animated.View>
            <Animated.Text
                style={[
                    styles.label,
                    {
                        color: isCurrent
                            ? theme.colors.text
                            : theme.colors.textSecondary,
                        fontFamily: isCurrent ? theme.fonts.bold : theme.fonts.medium,
                    },
                    isSkyStep && skyLabelStyle,
                ]}
                numberOfLines={1}
            >
                {label}
            </Animated.Text>
        </View>
    );
}

export function PhaseProgressIndicator({
    currentPhase,
    phaseProgress,
    isSkyStep = false,
    skyProgress,
}: PhaseProgressIndicatorProps) {
    const activeIndex = SETUP_PHASES.indexOf(currentPhase);
    const prevPhaseRef = useRef<SetupPhase | null>(null);
    const [maxFillByPhase, setMaxFillByPhase] = useState<Record<SetupPhase, number>>({
        "Your day": 0,
        "Your routine": 0,
        Review: 0,
    });

    // Monotonic guard: fill within a phase never jumps backwards if conditional steps appear
    const clampedTarget = Math.min(1, phaseProgress);
    const prevMax = maxFillByPhase[currentPhase] ?? 0;
    const clampedProgress = Math.max(prevMax, clampedTarget);
    if (clampedTarget > prevMax) {
        setMaxFillByPhase((prev) => ({ ...prev, [currentPhase]: clampedTarget }));
    }

    useEffect(() => {
        if (prevPhaseRef.current !== currentPhase) {
            prevPhaseRef.current = currentPhase;
            AccessibilityInfo.announceForAccessibility(`Phase ${activeIndex + 1} of 3: ${currentPhase}`);
        }
    }, [currentPhase, activeIndex]);

    return (
        <View
            style={styles.container}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Setup phase: ${currentPhase}`}
            accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(((activeIndex + clampedProgress) / SETUP_PHASES.length) * 100),
            }}
        >
            {SETUP_PHASES.map((phase, idx) => (
                <PhaseSegment
                    key={phase}
                    label={phase}
                    index={idx}
                    activeIndex={activeIndex}
                    phaseProgress={clampedProgress}
                    isSkyStep={isSkyStep}
                    skyProgress={skyProgress}
                />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 8,
        paddingHorizontal: 22,
        paddingTop: 8,
        paddingBottom: 4,
    },
    segmentCol: {
        flex: 1,
        gap: 4,
    },
    track: {
        height: 8,
        borderRadius: 999,
        overflow: "hidden",
    },
    fill: {
        height: 8,
        borderRadius: 999,
    },
    label: {
        fontSize: 12,
        letterSpacing: 0.2,
    },
});
