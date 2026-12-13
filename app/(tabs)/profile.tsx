// app/(tabs)/profile.tsx
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  View
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { MusicSelectionModal } from "../../components/profile/MusicSelectionModal";
import { ProfileCard } from "../../components/profile/ProfileCard";
import { RestoreModal } from "../../components/profile/RestoreModal";
import { SettingModal } from "../../components/profile/SettingModal";
import { SettingsSection } from "../../components/profile/SettingsSection";
import { ThemeSelectionModal } from "../../components/profile/ThemeSelectionModal";
import { SkeletonBox } from "../../components/ui/SkeletonBox";
import { useAudio } from "../../context/AudioContext";
import { useAuth } from "../../context/AuthContext";
import { useSettings } from "../../context/SettingsContext";
import { useTheme } from "../../context/ThemeContext";
import { Theme } from "../../styles/shared";
import { useSetupStore } from "../../stores/setupStore";
import { showDialog } from "../../stores/dialogStore";
import {
  STORAGE_KEYS,
  USER_PROFILE_STORAGE_KEY,
  ROUTINE_STORAGE_KEY,
  TASKS_STORAGE_KEY,
  SETUP_STORAGE_KEY,
  PROFILE_SETUP_STORAGE_KEY,
  STATS_STORAGE_KEY,
  TIMER_STORAGE_KEY,
} from "../../constants/storageKeys";
import * as Haptics from "../../utils/haptics";
import { RoutineItem } from "../../utils/utils";

/**
 * Screen 5: Profile & Settings Tab
 *
 * - Focused strictly on user personalization, cloud sync, and app preferences.
 * - Free of gamification, streaks, and analytical clutter.
 * - Elegant clean flat aesthetics, standardized buttons (56px, borderRadius: 22).,
 borderCurve: "continuous",
 */

export default function ProfileScreen() {
  const router = useRouter();
  const { theme, themeName, setThemeName, isAutoTheme, setIsAutoTheme, isDarkMode, setIsDarkMode } = useTheme();
  const { selectedSong, setSelectedSong } = useAudio();
  const { signOut, updateUser } = useAuth();
  const { settings } = useSettings();

  const styles = useMemo(() => makeStyles(theme), [theme]);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const headerHairlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 24], [0, 1], Extrapolation.CLAMP),
  }));

  // Modal visibility states
  const [editProfileModalOpen, setEditProfileModalOpen] = useState(false);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [musicModalOpen, setMusicModalOpen] = useState(false);

  // Profile setup state
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // User state
  const [user, setUser] = useState({
    name: "",
    avatar: "",
    role: "",
    email: "",
    bio: "",
  });

  const loadProfileData = useCallback(async () => {
    try {
      const storedProfile = await AsyncStorage.getItem(USER_PROFILE_STORAGE_KEY);
      if (storedProfile) {
        const localProfile = JSON.parse(storedProfile);
        setUser(localProfile);
      }
    } catch (e) {
      console.error("Failed to load profile", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [loadProfileData])
  );

  const handleRefresh = useCallback(async () => {
    if (settings.hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRefreshing(true);
    try {
      await loadProfileData();
    } finally {
      setRefreshing(false);
    }
  }, [loadProfileData, settings.hapticsEnabled]);

  const handleBackup = async () => {
    if (settings.hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const keys = await AsyncStorage.getAllKeys();
      const items = await AsyncStorage.multiGet(keys);
      const backupData = Object.fromEntries(items);
      const dataString = JSON.stringify(backupData, null, 2);

      if (Platform.OS === "web") {
        const blob = new Blob([dataString], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `zen-backup-${new Date().toISOString().split("T")[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        await Share.share({
          message: dataString,
          title: "Zen App Backup",
        });
      }
    } catch (e) {
      showDialog({
        title: "Error",
        message: "Failed to create backup.",
        tone: "danger",
      });
      console.error(e);
    }
  };

  const handleRestore = () => {
    if (settings.hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRestoreModalOpen(true);
  };

  const handleRestoreSuccess = async () => {
    try {
      const storedProfile = await AsyncStorage.getItem(USER_PROFILE_STORAGE_KEY);
      if (storedProfile) {
        const parsed = JSON.parse(storedProfile);
        setUser(parsed);
        await updateUser(parsed);
      }
    } catch (e) {
      console.error("Error refreshing state after restore:", e);
    }
  };

  const handleResetTasks = async () => {
    if (settings.hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    const performReset = async () => {
      try {
        const data = await AsyncStorage.getItem(ROUTINE_STORAGE_KEY);
        if (data) {
          const routines: RoutineItem[] = JSON.parse(data);
          const preserved = routines.filter((r) => {
            const taskLo = r.task?.toLowerCase().trim();
            return taskLo === "wake up" || taskLo === "sleep";
          });
          await AsyncStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(preserved));
        }
        await AsyncStorage.multiRemove([TASKS_STORAGE_KEY, STORAGE_KEYS.LEGACY_TASKS]);
        if (settings.hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showDialog({
          title: "Success",
          message: "All tasks and custom routines have been reset except Wake Up and Sleep.",
          tone: "success",
        });
      } catch (e) {
        console.error("Failed to reset tasks", e);
        showDialog({
          title: "Error",
          message: "Could not reset tasks.",
          tone: "danger",
        });
      }
    };

    showDialog({
      title: "Reset All Tasks",
      message: "Are you sure you want to reset all tasks? This action cannot be undone.",
      tone: "danger",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Yes, Reset",
          style: "destructive",
          onPress: () => {
            showDialog({
              title: "Final Confirmation",
              message: "This is your last chance. Do you really want to permanently delete all your tasks?",
              tone: "danger",
              buttons: [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Reset Everything",
                  style: "destructive",
                  onPress: performReset,
                },
              ],
            });
          },
        },
      ],
    });
  };

  const handleLogout = () => {
    if (settings.hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    const performFullReset = async () => {
      try {
        await AsyncStorage.multiRemove([
          SETUP_STORAGE_KEY,
          PROFILE_SETUP_STORAGE_KEY,
          USER_PROFILE_STORAGE_KEY,
          ROUTINE_STORAGE_KEY,
          TASKS_STORAGE_KEY,
          STORAGE_KEYS.LEGACY_TASKS,
          STATS_STORAGE_KEY,
          TIMER_STORAGE_KEY,
        ]);
        await signOut();
        useSetupStore.getState().setIsSetupComplete(false);
        setUser({ name: "", avatar: "", role: "", email: "", bio: "" });
        if (settings.hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace("/setup");
      } catch (e) {
        console.error("Failed to perform full app reset:", e);
      }
    };

    const performResetProfile = async () => {
      try {
        await AsyncStorage.multiRemove([
          PROFILE_SETUP_STORAGE_KEY,
          USER_PROFILE_STORAGE_KEY,
        ]);
        await signOut();
        useSetupStore.getState().setIsSetupComplete(false);
        setUser({ name: "", avatar: "", role: "", email: "", bio: "" });
        if (settings.hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {
        console.error("Failed to reset profile:", e);
      }
    };

    showDialog({
      title: "Reset & Log Out",
      message: "Choose an option to reset your profile or entire application state:",
      tone: "danger",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset Profile Only",
          style: "default",
          onPress: performResetProfile,
        },
        {
          text: "Full App Reset",
          style: "destructive",
          onPress: () => {
            showDialog({
              title: "Confirm Full App Reset",
              message: "This will permanently delete all your routines, tasks, stats, and return you to onboarding setup.",
              tone: "danger",
              buttons: [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete Everything",
                  style: "destructive",
                  onPress: performFullReset,
                },
              ],
            });
          },
        },
      ],
    });
  };

  const handleSaveProfile = async () => {
    setIsEditingProfile(false);
    setEditProfileModalOpen(false);
    try {
      await AsyncStorage.setItem(PROFILE_SETUP_STORAGE_KEY, "true");
      await AsyncStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(user));
      await updateUser(user);
    } catch (e) {
      console.error("Failed to save profile flag", e);
    }
  };

  /* -------------------- Loading State -------------------- */
  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.skeletonScreen}>
          <SkeletonBox width={100} height={32} borderRadius={12} />
          <SkeletonBox width="100%" height={96} borderRadius={24} />
          <SkeletonBox width="100%" height={220} borderRadius={24} />
        </View>
      </SafeAreaView>
    );
  }

  /* -------------------- Active Profile Dashboard -------------------- */
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <Animated.View style={[styles.scrollHairline, headerHairlineStyle]} pointerEvents="none" />
      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.screenTitle}>Profile</Text>
            <Text style={styles.screenSubtitle}>Personalization, sync & app preferences</Text>
          </View>
        </View>

        {/* Profile Hero Card */}
        <ProfileCard
          userProfile={user}
          isEditingProfile={isEditingProfile}
          setUserProfile={setUser}
          setIsEditingProfile={setIsEditingProfile}
          handleSaveProfile={handleSaveProfile}
          onOpenEditModal={() => setEditProfileModalOpen(true)}
        />

        {/* App Configuration & Settings Section */}
        <SettingsSection
          theme={theme}
          onOpenThemeModal={() => setThemeModalOpen(true)}
          onOpenMusicModal={() => setMusicModalOpen(true)}
          handleBackup={handleBackup}
          handleRestore={handleRestore}
          handleResetTasks={handleResetTasks}
        />

        {/* Reset / Log Out */}
        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
          ]}
          onPress={handleLogout}
          accessibilityRole="button"
          accessibilityLabel="Reset profile or full app data"
          accessibilityHint="Presents options to reset profile or perform a full app wipe"
        >
          <Ionicons name="log-out-outline" size={20} color={theme.colors.danger} />
          <Text style={styles.logoutButtonText}>Log Out & Reset</Text>
        </Pressable>

        <View style={{ height: 40 }} />
      </Animated.ScrollView>

      {/* -------------------- Modals & Sheets -------------------- */}
      <SettingModal
        visible={editProfileModalOpen}
        onClose={() => setEditProfileModalOpen(false)}
        theme={theme}
        user={user}
        setUser={setUser}
        handleSaveProfile={handleSaveProfile}
      />

      <RestoreModal
        visible={restoreModalOpen}
        onClose={() => setRestoreModalOpen(false)}
        theme={theme}
        onRestoreSuccess={handleRestoreSuccess}
      />

      <ThemeSelectionModal
        visible={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
        currentTheme={theme}
        activeThemeName={themeName}
        isDarkMode={isDarkMode}
        onToggleDarkMode={setIsDarkMode}
        isAutoTheme={isAutoTheme}
        onToggleAutoTheme={setIsAutoTheme}
        onSelectTheme={setThemeName}
      />

      <MusicSelectionModal
        visible={musicModalOpen}
        onClose={() => setMusicModalOpen(false)}
        currentTheme={theme}
        activeSongId={selectedSong}
        onSelectSong={(id) => setSelectedSong(id)}
      />
    </SafeAreaView>
  );
}

/* -------------------- Styles Generator -------------------- */
const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scrollHairline: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.divider,
      zIndex: 10,
    },
    skeletonScreen: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 16,
      gap: 16,
    },
    scrollContent: {
      paddingTop: 16,
      paddingBottom: 110,
      paddingHorizontal: 20,
      gap: 16,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      paddingHorizontal: 0,
      marginBottom: 0,
    },
    screenTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: -0.6,
      color: theme.colors.text,
    },
    screenSubtitle: {
      fontFamily: theme.fonts.regular,
      fontSize: 13,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    logoutButton: {
      height: 56,
      borderRadius: 22,
      borderCurve: "continuous",
      backgroundColor: theme.colors.dangerSoft,
      borderWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 8,
    },
    logoutButtonText: {
      fontSize: 16,
      fontFamily: theme.fonts.bold,
      color: theme.colors.danger,
    },

  });
