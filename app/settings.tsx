// app/settings.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "../utils/haptics";
import React, { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppSwitch } from "../components/ui/AppSwitch";
import { SafeAreaView } from "react-native-safe-area-context";
import { themeTokens } from "../constants/themeTokens";
import { useTheme } from "../context/ThemeContext";
import { useSettings } from "../context/SettingsContext";
import { Theme } from "../styles/shared";
import { G2View } from "../components/ui/G2View";

export default function SettingsScreen() {
  const { theme } = useTheme();
  const { settings, toggleNotification, setHapticsEnabled } = useSettings();
  const router = useRouter();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/profile");
    }
  };

  const handleToggleHaptics = async (value: boolean) => {
    await setHapticsEnabled(value);
    if (value) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  type IconName = React.ComponentProps<typeof Ionicons>["name"];

  const renderSwitchRow = (
    icon: IconName,
    label: string,
    value: boolean,
    onValueChange: (v: boolean) => void,
    isLast = false
  ) => {
    const toggle = () => {
      Haptics.selectionAsync();
      onValueChange(!value);
    };

    return (
      <Pressable
        onPress={toggle}
        style={({ pressed }) => [
          styles.row,
          isLast && { borderBottomWidth: 0 },
          pressed && {
            backgroundColor: theme.colors.surfaceMuted,
            opacity: 0.85,
          },
        ]}
        accessible={true}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        accessibilityLabel={label}
      >
        <View style={styles.rowLeft}>
          <G2View
            style={[
              styles.iconContainer,
              { backgroundColor: theme.colors.primarySoft },
            ]}
          >
            <Ionicons name={icon} size={20} color={theme.colors.primary} />
          </G2View>
          <Text style={styles.rowLabel}>{label}</Text>
        </View>
        <AppSwitch
          value={value}
          onValueChange={onValueChange}
          trackColor={{
            false: theme.colors.switchTrackOff,
            true: theme.colors.primary,
          }}
          thumbColor={themeTokens.colors.white}
        />
      </Pressable>
    );
  };

  const renderNavRow = (
    icon: IconName,
    label: string,
    onPress?: () => void,
    isLast = false,
    rightValue?: string
  ) => (
    <Pressable
      onPress={
        onPress
          ? () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onPress();
            }
          : undefined
      }
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        isLast && { borderBottomWidth: 0 },
        onPress && pressed && {
          backgroundColor: theme.colors.surfaceMuted,
          opacity: 0.85,
        },
      ]}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.rowLeft}>
        <G2View
          style={[
            styles.iconContainer,
            { backgroundColor: theme.colors.primarySoft },
          ]}
        >
          <Ionicons name={icon} size={20} color={theme.colors.primary} />
        </G2View>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      {rightValue ? (
        <Text style={styles.rowRightValue}>{rightValue}</Text>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
      )}
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Close button */}
        <View style={styles.headerInfo}>
          <View style={styles.headerTopRow}>
            <Text style={styles.headerTitle}>General Settings</Text>
            <Pressable
              onPress={handleClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && { opacity: 0.6, transform: [{ scale: 0.95 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
              hitSlop={8}
            >
              <Ionicons name="close" size={24} color={theme.colors.text} />
            </Pressable>
          </View>
          <Text style={styles.headerSubtitle}>
            Reminders, touch feedback, and app details.
          </Text>
        </View>

        {/* Notifications Section */}
        <Text style={styles.sectionTitle}>Notifications</Text>
        <G2View style={styles.group}>
          {renderSwitchRow(
            "notifications-outline",
            "Routine Reminders",
            settings.notifications.taskReminders,
            () => toggleNotification("taskReminders"),
            true
          )}
        </G2View>

        {/* Interaction / Haptics Section */}
        <Text style={styles.sectionTitle}>Touch feedback</Text>
        <G2View style={styles.group}>
          {renderSwitchRow(
            "finger-print-outline",
            "Haptic Feedback",
            settings.hapticsEnabled,
            handleToggleHaptics,
            true
          )}
        </G2View>

        {/* About & Legal Section */}
        <Text style={styles.sectionTitle}>About & legal</Text>
        <G2View style={styles.group}>
          {renderNavRow(
            "document-text-outline",
            "Privacy Policy",
            () => router.push("/privacy")
          )}
          {renderNavRow(
            "shield-checkmark-outline",
            "Terms of Service",
            () => router.push("/terms")
          )}
          {renderNavRow(
            "information-circle-outline",
            "App Version",
            undefined,
            true,
            "v1.0.0 (Offline)"
          )}
        </G2View>

        <View style={{ height: 60 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scrollContent: {
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    headerInfo: {
      marginBottom: 32,
      marginTop: 20,
      paddingHorizontal: 4,
    },
    headerTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    headerTitle: {
      fontSize: 24,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      letterSpacing: -0.5,
      flex: 1,
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 10,
    },
    headerSubtitle: {
      fontSize: 15,
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
      lineHeight: 22,
      opacity: 0.8,
    },
    sectionTitle: {
      ...theme.typography.eyebrow,
      color: theme.colors.textSecondary,
      marginBottom: 10,
      marginLeft: 4,
      opacity: 0.75,
    },
    group: {
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      borderCurve: "continuous",
      overflow: "hidden",
      marginBottom: 32,
      borderWidth: 1,
      borderColor: theme.isDarkMode ? theme.colors.rimHighlight : theme.colors.border,
      shadowColor: theme.colors.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.04,
      shadowRadius: 12,
      elevation: 0,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 16,
      paddingHorizontal: 20,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.divider,
    },
    rowLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      flex: 1,
    },
    rowLabel: {
      fontSize: 16,
      fontFamily: theme.fonts.medium,
      color: theme.colors.text,
    },
    rowRightValue: {
      fontSize: 14,
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
    },
    iconContainer: {
      width: 36,
      height: 36,
      borderRadius: 12,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
    },
  });
