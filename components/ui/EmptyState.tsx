import React, { useMemo } from "react";
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import { getSharedStyles, Theme } from "../../styles/shared";
import { Button } from "./Button";

export interface EmptyStateProps {
  title: string;
  description: string;
  whisper?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Minimal two-tone horizon & leaf-ripple SVG vignette for empty states. */
function EmptyStateVignette({
  primaryColor,
  softColor,
}: {
  primaryColor: string;
  softColor: string;
}) {
  return (
    <Svg width={72} height={72} viewBox="0 0 72 72">
      <Circle cx={36} cy={36} r={34} fill={softColor} />
      <Circle
        cx={36}
        cy={36}
        r={24}
        fill="none"
        stroke={primaryColor}
        strokeOpacity={0.22}
        strokeWidth={1.5}
      />
      <Path
        d="M22 42 C26 30, 46 30, 50 42"
        fill="none"
        stroke={primaryColor}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M16 44 L56 44"
        fill="none"
        stroke={primaryColor}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeOpacity={0.6}
      />
      <Path
        d="M26 50 L46 50"
        fill="none"
        stroke={primaryColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeOpacity={0.35}
      />
      <Circle cx={36} cy={27} r={3.5} fill={primaryColor} fillOpacity={0.85} />
    </Svg>
  );
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  whisper = "Take a quiet breath — nothing needs rushing.",
  icon,
  actionLabel,
  onAction,
  actionIcon,
  style,
}) => {
  const { theme } = useTheme();
  const shared = useMemo(() => getSharedStyles(theme), [theme]);
  const styles = useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.vignetteWrap}>
        {icon ? (
          <View style={styles.iconCircle}>{icon}</View>
        ) : (
          <EmptyStateVignette
            primaryColor={theme.colors.primaryText}
            softColor={theme.colors.primarySoft}
          />
        )}
      </View>
      <Text style={[shared.sectionTitle, styles.title]}>{title}</Text>
      <Text style={[shared.bodyText, styles.description]}>{description}</Text>
      {whisper ? <Text style={styles.whisper}>{whisper}</Text> : null}

      {actionLabel && onAction && (
        <Button
          title={actionLabel}
          icon={actionIcon ?? <Ionicons name="add" size={18} color={theme.colors.onPrimary} />}
          onPress={onAction}
          variant="primary"
          size="md"
          style={styles.actionButton}
        />
      )}
    </View>
  );
};

const getStyles = (theme: Theme) => {
  return StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: themeTokens.spacing.xxl,
      paddingHorizontal: theme.spacing.xl,
    },
    vignetteWrap: {
      marginBottom: theme.spacing.md,
      alignItems: "center",
      justifyContent: "center",
    },
    iconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: theme.colors.primarySoft,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      textAlign: "center",
      marginBottom: theme.spacing.xs,
    },
    description: {
      textAlign: "center",
      maxWidth: 280,
      marginBottom: theme.spacing.xs,
    },
    whisper: {
      fontFamily: theme.fonts.lightItalic,
      fontSize: themeTokens.fonts.size.xs,
      color: theme.colors.textSecondary,
      textAlign: "center",
      maxWidth: 260,
      lineHeight: 18,
      marginBottom: theme.spacing.sm,
      opacity: 0.85,
    },
    actionButton: {
      marginTop: themeTokens.spacing.md,
    },
  });
};
