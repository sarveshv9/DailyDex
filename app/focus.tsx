import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { MOTION } from "../constants/motion";

import { useAudio } from "../context/AudioContext";
import { useTheme } from "../context/ThemeContext";
import { useMusicPreference } from "../stores/settingsStore";
import { useTimerStore } from "../stores/timerStore";
import { CircularTimerDial } from "../components/focus/CircularTimerDial";
import { FocusActiveControls } from "../components/focus/FocusActiveControls";
import { FocusCompletionCard } from "../components/focus/FocusCompletionCard";
import { FocusConfirmModal } from "../components/focus/FocusConfirmModal";
import { FocusHeader } from "../components/focus/FocusHeader";
import { FocusSetupControls } from "../components/focus/FocusSetupControls";
import { PomodoroCycleCard } from "../components/focus/PomodoroCycleCard";
import { MusicSelectionModal } from "../components/profile/MusicSelectionModal";
import { themeTokens } from "../constants/themeTokens";
import { Theme } from "../styles/shared";
import * as Haptics from "../utils/haptics";

export default function FocusScreen() {
  const { theme, isDarkMode } = useTheme();
  const reduceMotion = useReducedMotion();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const router = useRouter();
  const params = useLocalSearchParams();

  const paramTaskId = (params.taskId as string) || "zen-focus";
  const paramTaskName = (params.taskName as string) || "Deep Focus";
  const paramDuration = params.duration
    ? parseInt(params.duration as string, 10)
    : null;

  // Granular timer store subscriptions
  const storeTaskId = useTimerStore((s) => s.taskId);
  const storeTaskName = useTimerStore((s) => s.taskName);
  const isActive = useTimerStore((s) => s.isActive);
  const isCompleted = useTimerStore((s) => s.isCompleted);
  const targetEndTime = useTimerStore((s) => s.targetEndTime);
  const pausedTimeRemaining = useTimerStore((s) => s.pausedTimeRemaining);
  const duration = useTimerStore((s) => s.duration);
  const pomodoroMode = useTimerStore((s) => s.pomodoroMode);
  const pomodoroPhase = useTimerStore((s) => s.pomodoroPhase);
  const pomodoroSession = useTimerStore((s) => s.pomodoroSession);

  const startTimer = useTimerStore((s) => s.startTimer);
  const startPomodoro = useTimerStore((s) => s.startPomodoro);
  const pauseTimer = useTimerStore((s) => s.pauseTimer);
  const resumeTimer = useTimerStore((s) => s.resumeTimer);
  const stopTimer = useTimerStore((s) => s.stopTimer);
  const resetTimer = useTimerStore((s) => s.resetTimer);
  const advancePomodoroPhase = useTimerStore((s) => s.advancePomodoroPhase);
  const startNextPomodoroPhase = useTimerStore((s) => s.startNextPomodoroPhase);

  // Audio / Sound lifecycle
  const { selectedSong, setSelectedSong, isPlaying, audioError, clearAudioError } = useAudio();
  const musicPreference = useMusicPreference();
  const [audioModalVisible, setAudioModalVisible] = useState(false);

  useEffect(() => {
    if (!audioError) return;
    const timer = setTimeout(clearAudioError, 4000);
    return () => clearTimeout(timer);
  }, [audioError, clearAudioError]);

  // Context timer match - seamlessly tracks active session
  const isCurrentTimer = storeTaskId
    ? (!params.taskId || storeTaskId === paramTaskId)
    : true;
  const isPaused =
    !isActive &&
    !isCompleted &&
    pausedTimeRemaining !== null &&
    pausedTimeRemaining > 0;
  const isSessionInProgress =
    !isCompleted && (isActive || targetEndTime !== null || isPaused);

  // Available duration options
  const durationOptions = useMemo(() => {
    const base = [
      { label: "15m", value: 15 * 60, title: "15 min" },
      { label: "25m", value: 25 * 60, title: "25 min" },
      { label: "45m", value: 45 * 60, title: "45 min" },
      { label: "60m", value: 60 * 60, title: "60 min" },
    ];
    if (
      paramDuration &&
      paramDuration > 0 &&
      ![15, 25, 45, 60].includes(paramDuration)
    ) {
      const customItem = {
        label: `${paramDuration}m`,
        value: paramDuration * 60,
        title: `${paramDuration} min`,
      };
      return [...base, customItem].sort((a, b) => a.value - b.value);
    }
    return base;
  }, [paramDuration]);

  // Local configuration state before starting
  const initialDuration =
    paramDuration && paramDuration > 0 ? paramDuration * 60 : 25 * 60;
  const [selectedDuration, setSelectedDuration] = useState(initialDuration);
  const [selectedMode, setSelectedMode] = useState<"Free" | "Pomodoro">("Free");

  // Custom Flat Confirmation Modal
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [confirmModalType, setConfirmModalType] = useState<"end" | "minimize">(
    "end"
  );

  // Handle ambient audio start upon timer activation
  const handleStartAudio = useCallback(() => {
    try {
      if (musicPreference > 0 && selectedSong === 0) {
        setSelectedSong(musicPreference);
      }
    } catch (e) {
      console.warn("Audio playback error:", e);
    }
  }, [musicPreference, selectedSong, setSelectedSong]);

  const startNewTimer = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    handleStartAudio();
    startTimer(paramTaskId, paramTaskName, selectedDuration);
  }, [handleStartAudio, startTimer, paramTaskId, paramTaskName, selectedDuration]);

  const startNewPomodoro = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    handleStartAudio();
    startPomodoro(paramTaskId, paramTaskName);
  }, [handleStartAudio, startPomodoro, paramTaskId, paramTaskName]);

  const toggleTimer = useCallback(() => {
    if (isActive) {
      Haptics.softAsync();
      pauseTimer();
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      resumeTimer();
    }
  }, [isActive, pauseTimer, resumeTimer]);

  /**
   * Top navigation back/close action - protects both running and paused in-progress sessions
   */
  const requestQuit = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!isSessionInProgress) {
      router.back();
      return;
    }
    setConfirmModalType("minimize");
    setConfirmModalVisible(true);
  }, [isSessionInProgress, router]);

  /**
   * Dedicated End Session action that opens custom flat modal
   */
  const handleEndSessionPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setConfirmModalType("end");
    setConfirmModalVisible(true);
  }, []);

  useEffect(() => {
    const onBackPress = () => {
      if (isSessionInProgress) {
        requestQuit();
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [isSessionInProgress, requestQuit]);

  const handleComplete = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    stopTimer();
    router.back();
  }, [stopTimer, router]);

  const handleRestart = useCallback(() => {
    Haptics.rigidAsync();
    stopTimer();
  }, [stopTimer]);

  const handleConfirmEndModal = useCallback(() => {
    stopTimer();
    router.back();
  }, [stopTimer, router]);

  const handleMinimizeModal = useCallback(() => {
    router.back();
  }, [router]);

  // Determine state
  const showDurationPicker = !isSessionInProgress && !isCompleted;
  const isResetEnabled = isPaused;
  const isLastPomoPhase =
    Boolean(pomodoroMode && pomodoroSession >= 4 && pomodoroPhase !== "work");

  const sanctuaryBg =
    isDarkMode && isActive ? themeTokens.colors.black : theme.colors.background;
  const controlsPhaseKey = showDurationPicker
    ? "setup"
    : isCompleted
      ? "complete"
      : "active";

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: sanctuaryBg }]}>
      {/* Header */}
      <FocusHeader
        onBack={requestQuit}
        onOpenAudioModal={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setAudioModalVisible(true);
        }}
        isPlayingAudio={isPlaying}
        theme={theme}
        isDarkMode={isDarkMode}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
      >
        {/* Currently Focusing Task Header */}
        <View style={styles.taskHero}>
          <View style={styles.taskBadge}>
            <Ionicons
              name="sparkles"
              size={11}
              color={theme.colors.primaryText}
            />
            <Text style={styles.taskLabel}>Focusing on</Text>
          </View>
          <Text style={styles.taskName} numberOfLines={2}>
            {isCurrentTimer && storeTaskName ? storeTaskName : paramTaskName}
          </Text>
        </View>

        {/* Luminous Circular Timer Dial (Leaf component - ticks at 1Hz without re-rendering FocusScreen) */}
        <CircularTimerDial
          selectedDuration={selectedDuration}
          selectedMode={selectedMode}
        />

        {/* Pomodoro Zen Cycle Indicator */}
        {pomodoroMode && !showDurationPicker && (
          <PomodoroCycleCard
            pomodoroSession={pomodoroSession}
            pomodoroPhase={pomodoroPhase}
            theme={theme}
            isDarkMode={isDarkMode}
          />
        )}

        {/* Controls Area */}
        <Animated.View
          key={controlsPhaseKey}
          entering={
            reduceMotion
              ? FadeIn.duration(MOTION.duration.fast)
              : FadeInDown.duration(MOTION.duration.normal)
          }
          exiting={
            reduceMotion
              ? FadeOut.duration(MOTION.duration.instant)
              : FadeOutDown.duration(MOTION.duration.fast)
          }
          layout={
            reduceMotion
              ? undefined
              : LinearTransition.springify()
                  .damping(MOTION.spring.snappy.damping)
                  .stiffness(MOTION.spring.snappy.stiffness)
          }
          style={styles.controlsContainer}
        >
          {showDurationPicker ? (
            <FocusSetupControls
              selectedMode={selectedMode}
              onSelectMode={setSelectedMode}
              selectedDuration={selectedDuration}
              onSelectDuration={setSelectedDuration}
              durationOptions={durationOptions}
              onStartFreeTimer={startNewTimer}
              onStartPomodoro={startNewPomodoro}
              theme={theme}
              isDarkMode={isDarkMode}
            />
          ) : isCompleted ? (
            <FocusCompletionCard
              durationMinutes={Math.round(
                (duration || selectedDuration) / 60
              )}
              pomodoroMode={pomodoroMode}
              pomodoroPhase={pomodoroPhase}
              pomodoroSession={pomodoroSession}
              onStartNextPomoPhase={startNextPomodoroPhase}
              onComplete={handleComplete}
              onRestart={handleRestart}
              theme={theme}
              isDarkMode={isDarkMode}
            />
          ) : (
            <FocusActiveControls
              isActive={isActive}
              isResetEnabled={isResetEnabled}
              pomodoroMode={pomodoroMode}
              isLastPomoPhase={isLastPomoPhase}
              onToggleTimer={toggleTimer}
              onResetTimer={resetTimer}
              onAdvancePomodoroPhase={advancePomodoroPhase}
              onEndSessionEarly={handleEndSessionPress}
              theme={theme}
              isDarkMode={isDarkMode}
            />
          )}
        </Animated.View>
      </ScrollView>

      {audioError ? (
        <Pressable
          onPress={clearAudioError}
          accessibilityRole="alert"
          style={styles.audioErrorToast}
        >
          <Ionicons
            name="volume-mute-outline"
            size={16}
            color={theme.colors.dangerText}
          />
          <Text style={styles.audioErrorText}>{audioError}</Text>
        </Pressable>
      ) : null}

      {/* Confirmation Modal */}
      <FocusConfirmModal
        visible={confirmModalVisible}
        type={confirmModalType}
        onClose={() => setConfirmModalVisible(false)}
        onConfirmEnd={handleConfirmEndModal}
        onMinimize={handleMinimizeModal}
        theme={theme}
        isDarkMode={isDarkMode}
      />

      {/* Ambient Music Selection Sheet */}
      <MusicSelectionModal
        visible={audioModalVisible}
        onClose={() => setAudioModalVisible(false)}
        currentTheme={theme}
        activeSongId={selectedSong}
        onSelectSong={setSelectedSong}
      />
    </SafeAreaView>
  );
}

const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scrollContent: {
      paddingHorizontal: themeTokens.spacing.lg,
      paddingBottom: themeTokens.spacing.xl,
      alignItems: "center",
    },
    taskHero: {
      width: "100%",
      alignItems: "center",
      paddingTop: 16,
      paddingBottom: 6,
      marginBottom: 8,
    },
    taskBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: themeTokens.borderRadius.full,
      marginBottom: 8,
    },
    taskLabel: {
      fontFamily: theme.fonts.bold,
      fontSize: 11,
      color: theme.colors.primaryText,
      letterSpacing: 0.3,
    },
    taskName: {
      fontFamily: theme.fonts.bold,
      fontSize: 26,
      color: theme.colors.text,
      textAlign: "center",
      letterSpacing: -0.4,
      paddingHorizontal: 12,
    },
    controlsContainer: {
      width: "100%",
    },
    audioErrorToast: {
      position: "absolute",
      bottom: 24,
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 999,
      backgroundColor: theme.colors.dangerSoft,
      borderWidth: 1,
      borderColor: theme.colors.danger,
    },
    audioErrorText: {
      fontFamily: theme.fonts.medium,
      fontSize: 13,
      color: theme.colors.dangerText,
    },
  });
