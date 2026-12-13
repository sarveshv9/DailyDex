import React from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
    FadeInDown,
    useReducedMotion,
    ZoomIn,
} from "react-native-reanimated";
import { MOTION } from "../../../constants/motion";
import { ActivityTemplate } from "./types";
import { useTheme } from "../../../context/ThemeContext";
import { getRoutineIcon } from "../../../utils/utils";
import * as Haptics from "../../../utils/haptics";
import { G2View } from "../../ui/G2View";

interface HabitRowProps {
    template: ActivityTemplate;
    isSelected: boolean;
    onToggle: (task: string) => void;
    index?: number;
}

export function HabitRow({ template, isSelected, onToggle, index = 0 }: HabitRowProps) {
    const { theme } = useTheme();
    const reduceMotion = useReducedMotion();
    const iconName = getRoutineIcon(template.imageKey);

    return (
        <Animated.View
            entering={
                reduceMotion
                    ? undefined
                    : FadeInDown.duration(MOTION.duration.normal).delay(
                          Math.min(index, 8) * 35
                      )
            }
        >
        <Pressable
            onPress={() => {
                Haptics.selectionAsync();
                onToggle(template.task);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isSelected }}
            accessibilityLabel={`${template.task}, ${isSelected ? "selected" : "not selected"}`}
            style={({ pressed }) => [
                styles.row,
                {
                    backgroundColor: isSelected
                        ? theme.colors.primarySoft
                        : theme.colors.surface,
                },
                pressed && styles.rowPressed,
            ]}
        >
            {/* Left: Icon bubble */}
            <G2View
                style={[
                    styles.iconBox,
                    {
                        backgroundColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.surfaceMuted,
                    },
                ]}
            >
                <Ionicons
                    name={iconName}
                    size={17}
                    color={
                        isSelected ? theme.colors.onPrimary : theme.colors.primary
                    }
                />
            </G2View>

            {/* Center: Info */}
            <View style={styles.contentWrap}>
                <Text
                    style={[
                        styles.taskName,
                        {
                            color: theme.colors.text,
                            fontFamily: isSelected
                                ? theme.fonts.bold
                                : theme.fonts.medium,
                        },
                    ]}
                    numberOfLines={1}
                >
                    {template.task}
                </Text>
                {template.minutes ? (
                    <Text
                        style={[
                            styles.subText,
                            {
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.regular,
                            },
                        ]}
                    >
                        {template.minutes} mins · {template.defaultTime}
                    </Text>
                ) : (
                    <Text
                        style={[
                            styles.subText,
                            {
                                color: theme.colors.textSecondary,
                                fontFamily: theme.fonts.regular,
                            },
                        ]}
                    >
                        {template.defaultTime}
                    </Text>
                )}
            </View>

            {/* Right: Check indicator */}
            <G2View
                style={[
                    styles.checkIndicator,
                    {
                        borderColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.border,
                        backgroundColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.surface,
                    },
                ]}
            >
                {isSelected && (
                    <Animated.View
                        entering={
                            reduceMotion
                                ? undefined
                                : ZoomIn.springify()
                                      .damping(MOTION.spring.tactile.damping)
                                      .stiffness(MOTION.spring.tactile.stiffness)
                        }
                    >
                        <Ionicons
                            name="checkmark"
                            size={13}
                            color={theme.colors.onPrimary}
                        />
                    </Animated.View>
                )}
            </G2View>
        </Pressable>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 0,
        minHeight: 56,
        marginBottom: 8,
    },
    rowPressed: {
        opacity: 0.85,
        transform: [{ scale: 0.99 }],
    },
    iconBox: {
        width: 36,
        height: 36,
        borderRadius: 12,
        borderCurve: "continuous",
        borderWidth: 0,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
    },
    contentWrap: {
        flex: 1,
        paddingRight: 8,
    },
    taskName: {
        fontSize: 14.5,
        marginBottom: 2,
    },
    subText: {
        fontSize: 12,
    },
    checkIndicator: {
        width: 22,
        height: 22,
        borderRadius: 7,
        borderCurve: "continuous",
        borderWidth: 2,
        alignItems: "center",
        justifyContent: "center",
    },
});
