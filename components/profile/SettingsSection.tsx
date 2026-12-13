// components/profile/SettingsSection.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { AppSwitch } from "../ui/AppSwitch";
import { themeTokens } from "../../constants/themeTokens";
import { useSettings } from "../../context/SettingsContext";
import { Theme, getSharedStyles } from "../../styles/shared";
import * as Haptics from "../../utils/haptics";
import { G2View } from "../ui/G2View";

interface SettingsSectionProps {
  theme: Theme;
  onOpenThemeModal?: () => void;
  onOpenMusicModal?: () => void;
  handleBackup: () => void;
  handleRestore?: () => void;
  handleResetTasks: () => void;
}

interface SettingItemProps {
  theme: Theme;
  iconName: keyof typeof Ionicons.glyphMap;
  text: string;
  subtext?: string;
  onPress: () => void;
  isLast?: boolean;
  isDestructive?: boolean;
  rightBadge?: string;
}

const SettingItem = React.memo<SettingItemProps>(
  ({
    theme,
    iconName,
    text,
    subtext,
    onPress,
    isLast = false,
    isDestructive = false,
    rightBadge,
  }) => {
    const styles = React.useMemo(() => getStyles(theme), [theme]);
    const iconColor = isDestructive ? theme.colors.danger : theme.colors.primaryText;

    const handlePress = () => {
      Haptics.impactAsync(
        isDestructive
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Light
      );
      onPress();
    };

    return (
      <>
        <Pressable
          style={({ pressed }) => [
            styles.settingItem,
            pressed && {
              backgroundColor: theme.colors.surfaceMuted,
              opacity: 0.85,
            },
          ]}
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={text}
        >
          <View style={styles.settingItemLeft}>
            <G2View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isDestructive
                    ? theme.colors.dangerSoft
                    : theme.colors.primarySoft,
                },
              ]}
            >
              <Ionicons name={iconName} size={20} color={iconColor} />
            </G2View>

            <View style={styles.textContainer}>
              <Text
                style={[
                  styles.settingText,
                  {
                    color: isDestructive ? theme.colors.danger : theme.colors.text,
                    fontFamily: theme.fonts.medium,
                  },
                ]}
                numberOfLines={1}
              >
                {text}
              </Text>
              {subtext ? (
                <Text
                  style={[
                    styles.settingSubtext,
                    {
                      color: theme.colors.textSecondary,
                      fontFamily: theme.fonts.regular,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {subtext}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.settingItemRight}>
            {rightBadge ? (
              <View
                style={[
                  styles.badge,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: theme.colors.primaryText, fontFamily: theme.fonts.bold },
                  ]}
                >
                  {rightBadge}
                </Text>
              </View>
            ) : (
              <Ionicons
                name="chevron-forward"
                size={18}
                color={theme.colors.textSecondary}
              />
            )}
          </View>
        </Pressable>
        {!isLast && <View style={styles.rowDivider} />}
      </>
    );
  }
);

SettingItem.displayName = "SettingItem";

interface SettingSwitchItemProps {
  theme: Theme;
  iconName: keyof typeof Ionicons.glyphMap;
  text: string;
  subtext?: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
  isLast?: boolean;
}

const SettingSwitchItem: React.FC<SettingSwitchItemProps> = React.memo(
  ({
    theme,
    iconName,
    text,
    subtext,
    value,
    onValueChange,
    isLast = false,
  }) => {
    const styles = React.useMemo(() => getStyles(theme), [theme]);
    return (
      <>
        <Pressable
          style={({ pressed }) => [
            styles.settingItem,
            pressed && { backgroundColor: theme.colors.surfaceMuted },
          ]}
          onPress={() => {
            Haptics.selectionAsync();
            onValueChange(!value);
          }}
          accessibilityRole="switch"
          accessibilityState={{ checked: value }}
          accessibilityLabel={text}
        >
          <View style={styles.settingItemLeft}>
            <G2View
              style={[
                styles.iconContainer,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            >
              <Ionicons name={iconName} size={20} color={theme.colors.primaryText} />
            </G2View>

            <View style={styles.textContainer}>
              <Text
                style={[
                  styles.settingText,
                  { color: theme.colors.text, fontFamily: theme.fonts.medium },
                ]}
                numberOfLines={1}
              >
                {text}
              </Text>
              {subtext ? (
                <Text
                  style={[
                    styles.settingSubtext,
                    {
                      color: theme.colors.textSecondary,
                      fontFamily: theme.fonts.regular,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {subtext}
                </Text>
              ) : null}
            </View>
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
        {!isLast && <View style={styles.rowDivider} />}
      </>
    );
  }
);

SettingSwitchItem.displayName = "SettingSwitchItem";

export const SettingsSection: React.FC<SettingsSectionProps> = ({
  theme,
  onOpenThemeModal,
  onOpenMusicModal,
  handleBackup,
  handleRestore,
  handleResetTasks,
}) => {
  const router = useRouter();
  const { settings, toggleNotification, setHapticsEnabled } = useSettings();
  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      {/* 1. Appearance & Preferences */}
      <Text
        style={[
          styles.sectionTitle,
          { color: theme.colors.textSecondary, fontFamily: theme.fonts.bold },
        ]}
      >
        Experience & preferences
      </Text>

      <G2View
        style={[
          styles.settingsCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {onOpenThemeModal && (
          <SettingItem
            theme={theme}
            iconName="color-palette-outline"
            text="Theme & Appearance"
            subtext="Pokemon styles & dynamic modes"
            onPress={onOpenThemeModal}
          />
        )}
        {onOpenMusicModal && (
          <SettingItem
            theme={theme}
            iconName="musical-notes-outline"
            text="Focus Soundscapes"
            subtext="Calming Lo-Fi audio backgrounds"
            onPress={onOpenMusicModal}
          />
        )}
        <SettingSwitchItem
          theme={theme}
          iconName="alarm-outline"
          text="Task Start Alarm"
          subtext="Play an alarm when a scheduled task is due"
          value={settings.notifications.taskReminders}
          onValueChange={() => toggleNotification("taskReminders")}
        />
        <SettingSwitchItem
          theme={theme}
          iconName="finger-print-outline"
          text="Haptic Feedback"
          subtext="Tactile vibrations on tap"
          value={settings.hapticsEnabled}
          onValueChange={async (val) => {
            await setHapticsEnabled(val);
            if (val) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
          isLast
        />
      </G2View>

      {/* 2. Data Management */}
      <Text
        style={[
          styles.sectionTitle,
          {
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.bold,
            marginTop: theme.spacing.lg,
          },
        ]}
      >
        Data & backup
      </Text>

      <G2View
        style={[
          styles.settingsCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <SettingItem
          theme={theme}
          iconName="cloud-upload-outline"
          text="Backup & Export"
          subtext="Save your data locally or share"
          onPress={handleBackup}
        />
        {handleRestore && (
          <SettingItem
            theme={theme}
            iconName="cloud-download-outline"
            text="Restore Backup"
            subtext="Import data from JSON backup"
            onPress={handleRestore}
          />
        )}
        <SettingItem
          theme={theme}
          iconName="trash-outline"
          text="Reset All Tasks"
          subtext="Keep Wake Up & Sleep only"
          onPress={handleResetTasks}
          isLast
          isDestructive
        />
      </G2View>

      {/* 3. Legal & About */}
      <Text
        style={[
          styles.sectionTitle,
          {
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.bold,
            marginTop: theme.spacing.lg,
          },
        ]}
      >
        About & legal
      </Text>

      <G2View
        style={[
          styles.settingsCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <SettingItem
          theme={theme}
          iconName="document-text-outline"
          text="Privacy Policy"
          subtext="Your habits never leave this device"
          onPress={() => router.push("/privacy")}
        />
        <SettingItem
          theme={theme}
          iconName="shield-checkmark-outline"
          text="Terms of Service"
          subtext="Offline, private & transparent"
          onPress={() => router.push("/terms")}
        />
        <SettingItem
          theme={theme}
          iconName="information-circle-outline"
          text="App Version"
          rightBadge="v1.0.0 (Offline)"
          onPress={() => {}}
          isLast
        />
      </G2View>

      {/* Version Card Footnote */}
      <View style={styles.versionFooter}>
        <View style={[styles.versionIconCircle, { backgroundColor: theme.colors.primarySoft }]}>
          <Ionicons name="sparkles-outline" size={14} color={theme.colors.primaryText} />
        </View>
        <Text style={[styles.versionText, { color: theme.colors.textSecondary, fontFamily: theme.fonts.medium }]}>
          Zen App • Mindful Productivity
        </Text>
      </View>
    </View>
  );
};

const getStyles = (theme: Theme) => {
  const shared = getSharedStyles(theme);
  return StyleSheet.create({
    container: {
      paddingVertical: 4,
    },
    sectionTitle: {
      ...shared.sectionLabel,
      marginBottom: 8,
      marginLeft: 4,
      opacity: 0.7,
    },
    settingsCard: {
      borderRadius: 24,
      borderCurve: "continuous",
      overflow: "hidden",
      borderWidth: 1,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.05,
          shadowRadius: 10,
        },
        android: { elevation: 0 },
      }),
    },
    settingItem: {
      ...shared.settingItem,
    },
    rowDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.divider,
      marginHorizontal: 16,
    },
    settingItemLeft: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
      gap: 12,
    },
    textContainer: {
      flex: 1,
    },
    iconContainer: {
      ...shared.iconTile,
      width: 38,
      height: 38,
      borderRadius: 12,
      borderCurve: "continuous",
    },
    settingText: {
      ...shared.settingItemText,
    },
    settingSubtext: {
      ...shared.settingItemSubtext,
      opacity: 0.7,
    },
    settingItemRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    badge: {
      ...shared.badge,
    },
    badgeText: {
      ...shared.badgeText,
    },
    versionFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 24,
      marginBottom: 8,
    },
    versionIconCircle: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    versionText: {
      fontSize: 12,
      letterSpacing: 0.2,
    },
  });
};
