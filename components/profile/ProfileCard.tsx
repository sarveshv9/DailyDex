// components/profile/ProfileCard.tsx
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { Theme, getSharedStyles } from "../../styles/shared";
import * as Haptics from "../../utils/haptics";
import { G2View } from "../ui/G2View";

export interface ProfileUserData {
  id?: string;
  name: string;
  avatar?: string;
  role?: string;
  email?: string;
  bio?: string;
}

export interface ProfileCardProps<T extends ProfileUserData = ProfileUserData> {
  userProfile: T;
  isEditingProfile: boolean;
  setUserProfile: React.Dispatch<React.SetStateAction<T>>;
  setIsEditingProfile: (v: boolean) => void;
  handleSaveProfile: () => void;
  onOpenEditModal?: () => void;
}

export function ProfileCard<T extends ProfileUserData = ProfileUserData>({
  userProfile,
  isEditingProfile,
  setUserProfile,
  setIsEditingProfile,
  handleSaveProfile,
  onOpenEditModal,
}: ProfileCardProps<T>) {
  const { theme } = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);

  const avatarInitial = userProfile.name?.trim()
    ? userProfile.name.trim().charAt(0).toUpperCase()
    : userProfile.avatar && !userProfile.avatar.startsWith("http")
      ? userProfile.avatar.charAt(0).toUpperCase()
      : "U";

  const handleToggleEdit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onOpenEditModal) {
      onOpenEditModal();
    } else {
      setIsEditingProfile(!isEditingProfile);
    }
  };

  const gradientColors = theme.gradients.hero;

  const isUnset = !userProfile.name?.trim() && !isEditingProfile;

  if (isUnset) {
    return (
      <Pressable
        onPress={handleToggleEdit}
        style={({ pressed }) => [
          styles.compactCard,
          pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Set up your profile details"
      >
        <LinearGradient
          colors={gradientColors}
          locations={theme.gradients.heroLocations}
          start={theme.gradients.direction.start}
          end={theme.gradients.direction.end}
          style={styles.compactCardInner}
        >
          <G2View style={styles.compactAvatar}>
            <Ionicons
              name="person-add-outline"
              size={20}
              color={theme.colors.primaryText}
            />
          </G2View>

          <View style={styles.compactTextContainer}>
            <Text style={styles.compactTitle} numberOfLines={1}>
              Make it yours
            </Text>
            <Text style={styles.compactSubtitle} numberOfLines={1}>
              Add your name and a quick note
            </Text>
          </View>

          <View style={styles.compactActionPill}>
            <Text style={styles.compactActionText}>Set Up</Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={theme.colors.primaryText}
            />
          </View>
        </LinearGradient>
      </Pressable>
    );
  }

  if (!isEditingProfile) {
    return (
      <Pressable
        onPress={handleToggleEdit}
        style={({ pressed }) => [
          styles.compactCard,
          pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Edit profile"
      >
        <LinearGradient
          colors={gradientColors}
          locations={theme.gradients.heroLocations}
          start={theme.gradients.direction.start}
          end={theme.gradients.direction.end}
          style={styles.compactCardInner}
        >
          <G2View style={styles.compactAvatarRing}>
            <G2View style={styles.compactAvatar}>
              {userProfile.avatar?.startsWith("http") ? (
                <Image
                  source={{ uri: userProfile.avatar }}
                  style={styles.compactAvatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.compactAvatarText}>{avatarInitial}</Text>
              )}
            </G2View>
          </G2View>

          <View style={styles.compactTextContainer}>
            <Text style={styles.compactUserName} numberOfLines={1}>
              {userProfile.name.trim()}
            </Text>
            {userProfile.email ? (
              <Text style={styles.compactSubtitle} numberOfLines={1}>
                {userProfile.email}
              </Text>
            ) : null}
            {userProfile.bio ? (
              <Text style={styles.compactUserBio} numberOfLines={2}>
                &ldquo;{userProfile.bio.trim()}&rdquo;
              </Text>
            ) : null}
          </View>

          <View style={styles.compactEditButton}>
            <Ionicons
              name="pencil-outline"
              size={16}
              color={theme.colors.primaryText}
            />
          </View>
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <G2View style={styles.cardContainer}>
      {/* Top Action Affordance */}
      <Pressable
        style={({ pressed }) => [
          styles.editButton,
          pressed && { opacity: 0.75, transform: [{ scale: 0.92 }] },
        ]}
        onPress={handleToggleEdit}
        accessibilityRole="button"
        accessibilityLabel="Edit profile"
        hitSlop={8}
      >
        <Ionicons
          name="checkmark"
          size={18}
          color={theme.colors.primaryText}
        />
      </Pressable>

      {/* Edit Mode Content */}
      <View style={styles.editModeContainer}>
        <Text style={styles.inputSectionLabel}>Quick Edit</Text>

        <View style={styles.inputWrapper}>
          <Ionicons
            name="person-outline"
            size={18}
            color={theme.colors.primaryText}
            style={styles.inputIcon}
          />
          <TextInput
            style={styles.input}
            value={userProfile.name}
            placeholder="Full Name"
            placeholderTextColor={theme.colors.textSecondary + "70"}
            onChangeText={(text) =>
              setUserProfile((prev) => ({ ...prev, name: text }))
            }
          />
        </View>

        <View style={styles.inputWrapper}>
          <Ionicons
            name="mail-outline"
            size={18}
            color={theme.colors.primaryText}
            style={styles.inputIcon}
          />
          <TextInput
            style={styles.input}
            value={userProfile.email}
            placeholder="Email Address"
            placeholderTextColor={theme.colors.textSecondary + "70"}
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={(text) =>
              setUserProfile((prev) => ({ ...prev, email: text }))
            }
          />
        </View>

        <View style={[styles.inputWrapper, { alignItems: "flex-start", paddingTop: 12 }]}>
          <Ionicons
            name="document-text-outline"
            size={18}
            color={theme.colors.primaryText}
            style={[styles.inputIcon, { marginTop: 2 }]}
          />
          <TextInput
            style={[styles.input, styles.bioInput]}
            value={userProfile.bio}
            placeholder="Mindful bio or daily intention..."
            placeholderTextColor={theme.colors.textSecondary + "70"}
            onChangeText={(text) =>
              setUserProfile((prev) => ({ ...prev, bio: text }))
            }
            multiline
          />
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.saveButton,
            pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
          ]}
          onPress={handleSaveProfile}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color={theme.colors.onPrimary} />
          <Text style={styles.saveButtonText}>Save Changes</Text>
        </Pressable>
      </View>
    </G2View>
  );
};

const getStyles = (theme: Theme) => {
  const shared = getSharedStyles(theme);
  return StyleSheet.create({
    compactCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: theme.isDarkMode ? theme.colors.rimHighlight : theme.colors.border,
      overflow: "hidden",
    },
    compactCardInner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 20,
      paddingVertical: 20,
    },
    compactAvatarRing: {
      padding: 3,
      borderRadius: 21,
      borderCurve: "continuous",
      backgroundColor: theme.colors.primarySoft,
      borderWidth: 2,
      borderColor: theme.colors.primary,
    },
    compactAvatar: {
      width: 56,
      height: 56,
      borderRadius: 18,
      borderCurve: "continuous",
      backgroundColor: theme.colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    compactAvatarImage: {
      width: "100%",
      height: "100%",
    },
    compactAvatarText: {
      fontSize: 24,
      color: theme.colors.primaryText,
      fontFamily: theme.fonts.bold,
    },
    compactTextContainer: {
      flex: 1,
      minWidth: 0,
    },
    compactTitle: {
      fontSize: 17,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      letterSpacing: -0.3,
    },
    compactUserName: {
      fontSize: 19,
      fontFamily: theme.fonts.bold,
      color: theme.colors.text,
      letterSpacing: -0.3,
    },
    compactSubtitle: {
      fontSize: 13,
      fontFamily: theme.fonts.regular,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    compactUserBio: {
      fontSize: 13,
      fontFamily: theme.fonts.lightItalic,
      color: theme.colors.textSecondary,
      marginTop: 4,
      lineHeight: 19,
      opacity: 0.9,
    },
    compactEditButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    compactActionPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: theme.colors.primarySoft,
    },
    compactActionText: {
      fontFamily: theme.fonts.bold,
      fontSize: 12,
      color: theme.colors.primaryText,
    },
    cardContainer: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.isDarkMode ? theme.colors.rimHighlight : theme.colors.border,
      borderRadius: 24,
      borderCurve: "continuous",
      overflow: "hidden",
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.xl,
      alignItems: "center",
      position: "relative",
      elevation: 0,
    },
    editButton: {
      position: "absolute",
      top: 16,
      right: 16,
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.primarySoft,
      borderWidth: 0,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    },
    editModeContainer: {
      width: "100%",
      marginTop: theme.spacing.xs,
    },
    inputSectionLabel: {
      ...shared.inputLabel,
      marginBottom: 10,
    },
    inputWrapper: {
      ...shared.inputWrapper,
      paddingHorizontal: 14,
      marginBottom: 10,
    },
    inputIcon: {
      marginRight: 10,
    },
    input: {
      ...shared.textInput,
      height: 48,
    },
    bioInput: {
      height: 70,
      textAlignVertical: "top",
    },
    saveButton: {
      ...shared.primaryButton,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: 50,
      paddingVertical: 10,
      borderRadius: 999,
      marginTop: 10,
    },
    saveButtonText: {
      ...shared.primaryButtonText,
      fontSize: 14,
    },
  });
};

export default ProfileCard;