import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useId, useMemo, useState } from "react";
import {
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { themeTokens } from "../../constants/themeTokens";
import { useTheme } from "../../context/ThemeContext";
import { useAppHaptics } from "../../hooks/useAppHaptics";
import {
  DialogButton,
  DialogTone,
  useDialogStore,
} from "../../stores/dialogStore";
import { Theme } from "../../styles/shared";

const DEFAULT_ICONS: Record<DialogTone, keyof typeof Ionicons.glyphMap> = {
  info: "information-circle-outline",
  warning: "warning-outline",
  danger: "alert-circle-outline",
  success: "checkmark-circle-outline",
};

/**
 * Global custom decision/alert/confirmation container.
 * Renders as a pure themed React Native overlay (no native Alert, ActionSheet, or Modal)
 * and uses a hostStack so it also layers cleanly above open ModalSheets/TaskModals.
 */
export const DecisionModalHost: React.FC = () => {
  const hostId = useId();
  const { theme, isDarkMode } = useTheme();
  const { selection, warning, success, soft } = useAppHaptics();

  const visible = useDialogStore((s) => s.visible);
  const options = useDialogStore((s) => s.options);
  const hostStack = useDialogStore((s) => s.hostStack);
  const hideDialog = useDialogStore((s) => s.hideDialog);
  const registerHost = useDialogStore((s) => s.registerHost);
  const unregisterHost = useDialogStore((s) => s.unregisterHost);

  useEffect(() => {
    registerHost(hostId);
    return () => unregisterHost(hostId);
  }, [hostId, registerHost, unregisterHost]);

  const isTopHost =
    hostStack.length > 0 && hostStack[hostStack.length - 1] === hostId;
  const shouldRender = visible && Boolean(options) && isTopHost;

  const [opacity] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(0.94));

  useEffect(() => {
    if (shouldRender) {
      opacity.setValue(0);
      scale.setValue(0.94);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      opacity.setValue(0);
      scale.setValue(0.94);
    }
  }, [shouldRender, opacity, scale]);

  useEffect(() => {
    if (!shouldRender) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (options?.cancelable !== false) {
          soft();
          hideDialog();
        }
        return true;
      }
    );
    return () => subscription.remove();
  }, [shouldRender, options?.cancelable, hideDialog, soft]);

  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);

  if (!shouldRender || !options) return null;

  const buttons = options.buttons ?? [{ text: "OK", style: "primary" }];
  const hasDestructive = buttons.some((b) => b.style === "destructive");
  const tone: DialogTone =
    options.tone ?? (hasDestructive ? "danger" : "info");
  const iconName = options.icon ?? DEFAULT_ICONS[tone];

  const toneColors = getToneColors(tone, theme, isDarkMode);

  const isTwoButtonRow =
    buttons.length === 2 &&
    buttons.every((b) => b.text.length <= 16);

  const orderedButtons = isTwoButtonRow
    ? [...buttons].sort((a, b) => {
        if (a.style === "cancel" && b.style !== "cancel") return -1;
        if (b.style === "cancel" && a.style !== "cancel") return 1;
        return 0;
      })
    : [...buttons].sort((a, b) => {
        if (a.style === "cancel" && b.style !== "cancel") return 1;
        if (b.style === "cancel" && a.style !== "cancel") return -1;
        return 0;
      });

  const handleBackdropPress = () => {
    if (options.cancelable === false) return;
    soft();
    hideDialog();
  };

  const handleButtonPress = (btn: DialogButton) => {
    if (btn.style === "destructive") {
      warning();
    } else if (btn.style === "cancel") {
      soft();
    } else if (tone === "success") {
      success();
    } else {
      selection();
    }

    const callback = btn.onPress;
    hideDialog();
    if (callback) {
      void callback();
    }
  };

  return (
    <View
      style={styles.rootOverlay}
      accessibilityViewIsModal
      testID="decision-modal-overlay"
    >
      <Animated.View style={[styles.backdrop, { opacity }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropPress}
          accessibilityLabel="Dismiss dialog"
        />
      </Animated.View>

      <Animated.View
        style={[styles.card, { opacity, transform: [{ scale }] }]}
        testID="decision-modal-card"
      >
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: toneColors.softBg },
          ]}
        >
          <Ionicons name={iconName} size={28} color={toneColors.fg} />
        </View>

        <Text style={styles.title}>{options.title}</Text>

        {Boolean(options.message) && (
          <Text style={styles.message}>{options.message}</Text>
        )}

        <View
          style={isTwoButtonRow ? styles.actionsRow : styles.actionsColumn}
        >
          {orderedButtons.map((btn, index) => {
            const btnStyle = btn.style ?? "default";
            return (
              <Pressable
                key={`${btn.text}-${index}`}
                accessibilityRole="button"
                accessibilityLabel={btn.text}
                onPress={() => handleButtonPress(btn)}
                style={({ pressed }) => [
                  styles.buttonBase,
                  isTwoButtonRow && styles.buttonFlex,
                  btnStyle === "primary" && styles.buttonPrimary,
                  btnStyle === "destructive" && styles.buttonDestructive,
                  btnStyle === "default" && styles.buttonDefault,
                  btnStyle === "cancel" && styles.buttonCancel,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={[
                    styles.buttonTextBase,
                    btnStyle === "primary" && styles.buttonTextPrimary,
                    btnStyle === "destructive" && styles.buttonTextDestructive,
                    btnStyle === "default" && styles.buttonTextDefault,
                    btnStyle === "cancel" && styles.buttonTextCancel,
                  ]}
                >
                  {btn.text}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
};

function getToneColors(tone: DialogTone, theme: Theme, isDarkMode: boolean) {
  switch (tone) {
    case "danger":
      return {
        fg: theme.colors.danger,
        softBg: theme.colors.dangerSoft,
      };
    case "warning":
      return {
        fg: themeTokens.colors.warning,
        softBg: isDarkMode
          ? "rgba(255, 176, 32, 0.16)"
          : "rgba(255, 176, 32, 0.14)",
      };
    case "success":
      return {
        fg: themeTokens.colors.success,
        softBg: isDarkMode
          ? "rgba(47, 209, 112, 0.16)"
          : "rgba(47, 209, 112, 0.14)",
      };
    case "info":
    default:
      return {
        fg: theme.colors.primary,
        softBg: theme.colors.primarySoft,
      };
  }
}

const getStyles = (theme: Theme, isDarkMode: boolean) =>
  StyleSheet.create({
    rootOverlay: {
      ...StyleSheet.absoluteFill,
      zIndex: 99999,
      elevation: 99999,
      justifyContent: "center",
      alignItems: "center",
      padding: themeTokens.spacing.xl,
    },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.colors.scrim,
    },
    card: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: theme.colors.surface,
      borderRadius: 28,
      padding: themeTokens.spacing.xl,
      alignItems: "center",
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: isDarkMode ? 0.45 : 0.18,
          shadowRadius: 24,
        },
        android: {
          elevation: 16,
        },
        web: {
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.22)",
        },
      }),
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: themeTokens.spacing.md,
    },
    title: {
      fontFamily: theme.fonts.bold,
      fontSize: 20,
      color: theme.colors.text,
      textAlign: "center",
      marginBottom: themeTokens.spacing.sm,
    },
    message: {
      fontFamily: theme.fonts.regular,
      fontSize: 15,
      lineHeight: 22,
      color: theme.colors.textSecondary,
      textAlign: "center",
      marginBottom: themeTokens.spacing.xl,
    },
    actionsRow: {
      width: "100%",
      flexDirection: "row",
      gap: themeTokens.spacing.sm,
    },
    actionsColumn: {
      width: "100%",
      gap: themeTokens.spacing.sm,
    },
    buttonBase: {
      minHeight: 48,
      borderRadius: 999,
      paddingVertical: 13,
      paddingHorizontal: themeTokens.spacing.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonFlex: {
      flex: 1,
    },
    buttonPrimary: {
      backgroundColor: theme.colors.primary,
    },
    buttonDestructive: {
      backgroundColor: theme.colors.dangerSoft,
    },
    buttonDefault: {
      backgroundColor: theme.colors.surfaceMuted,
    },
    buttonCancel: {
      backgroundColor: theme.colors.surfaceMuted,
    },
    buttonPressed: {
      opacity: 0.85,
      transform: [{ scale: 0.98 }],
    },
    buttonTextBase: {
      fontFamily: theme.fonts.bold,
      fontSize: 15,
      textAlign: "center",
    },
    buttonTextPrimary: {
      color: theme.colors.onPrimary,
    },
    buttonTextDestructive: {
      color: theme.colors.danger,
    },
    buttonTextDefault: {
      color: theme.colors.text,
    },
    buttonTextCancel: {
      fontFamily: theme.fonts.medium,
      color: theme.colors.textSecondary,
    },
  });
