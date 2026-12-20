import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Clock } from "lucide-react-native";
import { useTheme } from "../../context/ThemeContext";
import { useAppHaptics } from "../../hooks/useAppHaptics";
import { getSharedStyles, Theme } from "../../styles/shared";
import {
  WheelPicker,
  WheelPickerOption,
  WheelPickerWrapper,
} from "./WheelPicker";
import { G2View } from "./G2View";

export interface TimePickerProps {
  value: string;
  onChange: (time: string) => void;
  showQuickChips?: boolean;
  showPreviewBadge?: boolean;
  theme?: Theme;
}

const createArray = (length: number, add = 0): WheelPickerOption[] =>
  Array.from({ length }, (_, i) => {
    const val = i + add;
    return {
      label: val.toString().padStart(2, "0"),
      value: val.toString(),
    };
  });

const HOUR_OPTIONS = createArray(12, 1);
const MINUTE_OPTIONS = createArray(60);
const MERIDIEM_OPTIONS: WheelPickerOption[] = [
  { label: "AM", value: "AM" },
  { label: "PM", value: "PM" },
];

const parseTimeString = (
  timeStr: string
): { hour: string; minute: string; meridiem: "AM" | "PM" } => {
  if (!timeStr) return { hour: "8", minute: "0", meridiem: "AM" };
  const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return { hour: "8", minute: "0", meridiem: "AM" };
  const h = Math.min(12, Math.max(1, parseInt(match[1], 10)));
  const m = Math.min(59, Math.max(0, parseInt(match[2], 10)));
  const ampm = match[3].toUpperCase() === "PM" ? "PM" : "AM";
  return { hour: String(h), minute: String(m), meridiem: ampm };
};

const formatTime = (hour: string, minute: string, meridiem: "AM" | "PM"): string =>
  `${parseInt(hour, 10)}:${minute.padStart(2, "0")} ${meridiem}`;

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  showQuickChips = true,
  showPreviewBadge = true,
  theme: customTheme,
}) => {
  const { theme: contextTheme } = useTheme();
  const theme = customTheme ?? contextTheme;
  const { light } = useAppHaptics();
  const shared = useMemo(() => getSharedStyles(theme), [theme]);
  const styles = useMemo(() => getStyles(theme), [theme]);

  const parsed = useMemo(() => parseTimeString(value), [value]);

  const addMinutes = (extraMin: number) => {
    light();
    const hNum = parseInt(parsed.hour, 10) % 12;
    const mNum = parseInt(parsed.minute, 10);
    const total =
      (hNum * 60 + mNum + (parsed.meridiem === "PM" ? 720 : 0) + extraMin + 1440) %
      1440;
    const nextH24 = Math.floor(total / 60);
    const nextM = total % 60;
    const nextMeridiem: "AM" | "PM" = nextH24 >= 12 ? "PM" : "AM";
    const nextH12 = nextH24 % 12 || 12;
    onChange(formatTime(String(nextH12), String(nextM), nextMeridiem));
  };

  const setNow = () => {
    light();
    const now = new Date();
    let h = now.getHours();
    const m = Math.round(now.getMinutes() / 5) * 5;
    const meridiem: "AM" | "PM" = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    onChange(formatTime(String(h), String(m >= 60 ? 0 : m), meridiem));
  };

  return (
    <View style={styles.container}>
      {showPreviewBadge ? (
        <G2View
          style={[
            shared.badge,
            styles.previewBadge,
            { borderColor: theme.colors.border },
          ]}
        >
          <Clock size={14} color={theme.colors.primaryText} strokeWidth={2} />
          <Text style={[shared.badgeText, styles.previewText]}>
            {value || "8:00 AM"}
          </Text>
        </G2View>
      ) : null}

      <WheelPickerWrapper theme={theme}>
        <WheelPicker
          options={HOUR_OPTIONS}
          value={parsed.hour}
          infinite
          width={68}
          accessibilityLabel="Hour"
          theme={theme}
          onValueChange={(nextHour) =>
            onChange(formatTime(nextHour, parsed.minute, parsed.meridiem))
          }
        />
        <WheelPicker
          options={MINUTE_OPTIONS}
          value={parsed.minute}
          infinite
          width={68}
          accessibilityLabel="Minute"
          theme={theme}
          onValueChange={(nextMinute) =>
            onChange(formatTime(parsed.hour, nextMinute, parsed.meridiem))
          }
        />
        <WheelPicker
          options={MERIDIEM_OPTIONS}
          value={parsed.meridiem}
          width={68}
          accessibilityLabel="AM or PM"
          theme={theme}
          onValueChange={(nextMeridiem) =>
            onChange(
              formatTime(
                parsed.hour,
                parsed.minute,
                nextMeridiem === "PM" ? "PM" : "AM"
              )
            )
          }
        />
      </WheelPickerWrapper>

      {showQuickChips && (
        <View style={styles.quickRow}>
          <Pressable
            onPress={setNow}
            style={({ pressed }) => [
              shared.chip,
              styles.quickPill,
              pressed && styles.quickPillPressed,
            ]}
          >
            <Text style={shared.chipText}>Now</Text>
          </Pressable>
          <Pressable
            onPress={() => addMinutes(15)}
            style={({ pressed }) => [
              shared.chip,
              styles.quickPill,
              pressed && styles.quickPillPressed,
            ]}
          >
            <Text style={shared.chipText}>+15m</Text>
          </Pressable>
          <Pressable
            onPress={() => addMinutes(30)}
            style={({ pressed }) => [
              shared.chip,
              styles.quickPill,
              pressed && styles.quickPillPressed,
            ]}
          >
            <Text style={shared.chipText}>+30m</Text>
          </Pressable>
          <Pressable
            onPress={() => addMinutes(60)}
            style={({ pressed }) => [
              shared.chip,
              styles.quickPill,
              pressed && styles.quickPillPressed,
            ]}
          >
            <Text style={shared.chipText}>+1h</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};

const getStyles = (theme: Theme) => {
  return StyleSheet.create({
    container: {
      alignItems: "center",
      width: "100%",
      paddingVertical: theme.spacing.xs,
    },
    previewBadge: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      borderCurve: "continuous",
      borderWidth: 1,
      marginBottom: theme.spacing.sm,
    },
    previewText: {
      fontSize: 15,
      letterSpacing: 0.5,
    },
    quickRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
      flexWrap: "wrap",
    },
    quickPill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    quickPillPressed: {
      opacity: 0.6,
      transform: [{ scale: 0.96 }],
    },
  });
};
