import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  RefreshControl,
  StyleSheet,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import TaskModal from "../../components/dashboard/TaskModal";
import { TodayHeader } from "../../components/dashboard/TodayHeader";
import { FocusHeroCard } from "../../components/dashboard/FocusHeroCard";
import { UpNextSection } from "../../components/dashboard/UpNextSection";
import { TodayTasksSection } from "../../components/dashboard/TodayTasksSection";
import { SetupPromptCard } from "../../components/dashboard/SetupPromptCard";
import { DashboardSkeleton } from "../../components/ui/SkeletonBox";
import { Task } from "./todo";
import { useAppTheme, useThemeStore } from "../../stores/themeStore";
import { useTheme } from "../../context/ThemeContext";
import { showDialog } from "../../stores/dialogStore";
import {
  STORAGE_KEYS,
  SETUP_STORAGE_KEY,
  ROUTINE_STORAGE_KEY,
  TASKS_STORAGE_KEY,
} from "../../constants/storageKeys";
import * as Haptics from "../../utils/haptics";
import { scheduleRoutineNotifications } from "../../utils/notifications";
import {
  loadStats,
  addTaskCompleted,
  removeTaskCompleted,
  UserStats,
} from "../../utils/stats";
import {
  getDateString,
  getRoutineIcon,
  getRoutineItemsForDate,
  RoutineItem,
  sortRoutineItems,
  timeToMinutes,
} from "../../utils/utils";
import { getTaskAccent } from "../../constants/categoryColors";
import { buildHeaderGradient } from "../../constants/themeGenerator";
import { DEFAULT_THEME_NAME } from "../../constants/themeRegistry";
import { themes } from "../../styles/shared";

type IoniconName = keyof typeof Ionicons.glyphMap;

/* ---------- Constants ---------- */
const TASK_THEME_MAP: Record<string, keyof typeof themes> = {
  wakeup: "pikachu",
  water: "squirtle",
  yoga: "bulbasaur",
  tea_journal: "pikachu",
  breakfast: "charizard",
  study: "squirtle",
  lunch: "bulbasaur",
  walk: "bulbasaur",
  reflect: "gengar",
  dinner: "charizard",
  prepare_sleep: "snorlax",
  sleep: "snorlax",
};

/** Force the outline variant so stroke weight matches across every icon. */
const toOutline = (name: string): IoniconName => {
  if (name.endsWith("-outline") || name.endsWith("-sharp")) return name as IoniconName;
  const outlined = `${name}-outline`;
  return (outlined in Ionicons.glyphMap ? outlined : name) as IoniconName;
};

/* ---------- Hooks & Helpers ---------- */
const useCurrentMinute = () => {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval>;
    const now = new Date();
    // Calculate ms remaining to next :00 minute boundary
    const msToNextMinute =
      (60 - now.getSeconds()) * 1000 - now.getMilliseconds();

    const timeoutId = setTimeout(() => {
      setTime(new Date());
      intervalId = setInterval(() => {
        setTime(new Date());
      }, 60000);
    }, msToNextMinute);

    return () => {
      clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);
  return time;
};

const formatTaskTime = (timeStr: string): string => {
  const parts = timeStr
    ? timeStr.match(/^(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?$/)
    : null;
  if (!parts) return timeStr;

  let hours = parseInt(parts[1], 10);
  const minutes = parts[2] || "00";
  const ampm = parts[3];

  if (!ampm) {
    const suffix = hours >= 12 ? "PM" : "AM";
    const h12 = hours % 12 || 12;
    return `${h12}:${minutes} ${suffix}`;
  }

  return `${hours}:${minutes} ${ampm}`;
};

interface ScheduleStatus {
  activeTask: RoutineItem | null;
  nextTask: RoutineItem | null;
  progress: number;
  isBetween: boolean;
}

const getScheduleStatus = (
  now: Date,
  routines: RoutineItem[]
): ScheduleStatus => {
  if (routines.length === 0) {
    return { activeTask: null, nextTask: null, progress: 0, isBetween: false };
  }

  const currentMinutes =
    (now.getHours() < 4 ? now.getHours() + 24 : now.getHours()) * 60 +
    now.getMinutes();

  let activeIndex = -1;

  for (let i = 0; i < routines.length; i++) {
    const rStart = timeToMinutes(routines[i].time);
    const rDuration = routines[i].duration || 30;
    const rEnd = rStart + rDuration;

    if (currentMinutes >= rStart && currentMinutes < rEnd) {
      activeIndex = i;
      break;
    }
  }

  if (activeIndex !== -1) {
    const active = routines[activeIndex];
    const startM = timeToMinutes(active.time);
    const dur = active.duration || 30;
    const progress = Math.min(1, Math.max(0, (currentMinutes - startM) / dur));
    const next =
      activeIndex + 1 < routines.length ? routines[activeIndex + 1] : null;

    return {
      activeTask: active,
      nextTask: next,
      progress,
      isBetween: false,
    };
  }

  let nextIndex = -1;
  for (let i = 0; i < routines.length; i++) {
    const rStart = timeToMinutes(routines[i].time);
    if (rStart > currentMinutes) {
      nextIndex = i;
      break;
    }
  }

  if (nextIndex !== -1) {
    return {
      activeTask: null,
      nextTask: routines[nextIndex],
      progress: 0,
      isBetween: true,
    };
  }

  return {
    activeTask: null,
    nextTask: null,
    progress: 1,
    isBetween: true,
  };
};

const getNextTasks = (
  now: Date,
  routines: RoutineItem[],
  limit = 5
): RoutineItem[] => {
  const currentMinutes =
    (now.getHours() < 4 ? now.getHours() + 24 : now.getHours()) * 60 +
    now.getMinutes();

  const upcoming = routines.filter(
    (r) => timeToMinutes(r.time) > currentMinutes
  );
  return upcoming.slice(0, limit);
};

/* ---------- Responsive helpers ---------- */
const { width: WINDOW_WIDTH } = Dimensions.get("window");
const CARD_MAX_WIDTH = Math.min(760, WINDOW_WIDTH - 32);

/* ---------- Component ---------- */
const SETUP_KEY = SETUP_STORAGE_KEY;

function HomeScreen() {
  const router = useRouter();
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [todoTasks, setTodoTasks] = useState<Task[]>([]);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [selectedTask, setSelectedTask] = useState<RoutineItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const headerHairlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 24], [0, 1], Extrapolation.CLAMP),
  }));

  const loadDashboardData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
        Haptics.rigidAsync();
      }
      const setupComplete = await AsyncStorage.getItem(SETUP_KEY);
      const routineData = await AsyncStorage.getItem(ROUTINE_STORAGE_KEY);

      if (routineData) {
        try {
          const parsedRoutines = JSON.parse(routineData);
          if (Array.isArray(parsedRoutines) && parsedRoutines.length > 0) {
            setRoutines(sortRoutineItems(parsedRoutines));
            setIsReady(true);
            if (!setupComplete) {
              await AsyncStorage.setItem(SETUP_KEY, "true");
            }
          } else {
            setIsReady(false);
          }
        } catch (err) {
          console.error("Failed to parse routines:", err);
          setIsReady(false);
        }
      } else {
        setIsReady(false);
      }

      try {
        const todoData =
          (await AsyncStorage.getItem(TASKS_STORAGE_KEY)) ||
          (await AsyncStorage.getItem(STORAGE_KEYS.LEGACY_TASKS));
        if (todoData) {
          const parsedTodos = JSON.parse(todoData);
          if (Array.isArray(parsedTodos)) {
            setTodoTasks(parsedTodos);
          }
        }
      } catch (todoErr) {
        console.warn("Failed to parse todo tasks:", todoErr);
      }

      const statsData = await loadStats();
      setUserStats(statsData);
    } catch {
      setIsReady(false);
    } finally {
      setIsLoading(false);
      if (isRefresh) {
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  const onRefresh = useCallback(() => {
    loadDashboardData(true);
  }, [loadDashboardData]);

  const currentMinuteTime = useCurrentMinute();
  const { theme, isDarkMode } = useAppTheme();
  const { themeName, setThemeName, isAutoTheme } = useTheme();
  const setActiveTaskAccentKey = useThemeStore((s) => s.setActiveTaskAccentKey);

  // Filter today's routines for the day of week
  const todayRoutines = useMemo(() => {
    return getRoutineItemsForDate(routines, currentMinuteTime);
  }, [routines, currentMinuteTime]);

  const scheduleStatus = useMemo(
    () => getScheduleStatus(currentMinuteTime, todayRoutines),
    [currentMinuteTime, todayRoutines]
  );

  const isBetween = scheduleStatus.isBetween;
  const currentTaskItem = scheduleStatus.activeTask || scheduleStatus.nextTask;
  const currentTaskText = isBetween
    ? scheduleStatus.nextTask
      ? `Next: ${scheduleStatus.nextTask.task}`
      : "Mindful Pause"
    : scheduleStatus.activeTask?.task || "Just Breathe";

  const currentTaskDesc = isBetween
    ? scheduleStatus.nextTask
      ? `Starts at ${formatTaskTime(scheduleStatus.nextTask.time)}`
      : "All rituals completed for today"
    : scheduleStatus.activeTask
    ? `Started at ${formatTaskTime(scheduleStatus.activeTask.time)}`
    : "";

  const taskIcon = useMemo(
    () => toOutline(getRoutineIcon(currentTaskItem?.imageKey || "breathe")),
    [currentTaskItem]
  );

  const nextTasks = useMemo(
    () => getNextTasks(currentMinuteTime, todayRoutines, 5),
    [currentMinuteTime, todayRoutines]
  );
  const taskProgress = scheduleStatus.progress;

  // Daily progress
  const todayStr = currentMinuteTime.toISOString().split("T")[0];
  const todayTasksDone = userStats?.history?.[todayStr]?.tasks || 0;
  const todayPriorityTodosCount = useMemo(() => {
    return todoTasks.filter((t) => t.category === "today").length;
  }, [todoTasks]);

  const totalIntentions = todayRoutines.length + todayPriorityTodosCount;
  const dailyProgressFraction =
    totalIntentions > 0 ? Math.min(1, todayTasksDone / totalIntentions) : 0;

  const styles = useMemo(() => getStyles(theme), [theme]);

  const headerGradientColors = useMemo(() => {
    if (theme.isSpectrumTheme && currentTaskItem) {
      const taskAccent = getTaskAccent(
        theme,
        currentTaskItem.imageKey || currentTaskItem.task
      );
      return buildHeaderGradient(
        taskAccent.fill,
        theme.colors.background,
        theme.colors.text,
        isDarkMode
      );
    }
    return theme.gradients.header;
  }, [theme, currentTaskItem, isDarkMode]);

  /* Sync default theme primary colour with the current or coming task */
  useEffect(() => {
    if (isLoading) return;
    const taskKey = isReady
      ? currentTaskItem?.imageKey || currentTaskItem?.task || null
      : null;
    setActiveTaskAccentKey(taskKey);
  }, [isLoading, isReady, currentTaskItem?.imageKey, currentTaskItem?.task, setActiveTaskAccentKey]);

  /* sync theme base with task */
  useEffect(() => {
    if (!isAutoTheme || isLoading || !isReady) return;
    const newThemeName =
      TASK_THEME_MAP[currentTaskItem?.imageKey || ""] || DEFAULT_THEME_NAME;
    if (newThemeName !== themeName) {
      setThemeName(String(newThemeName));
    }
  }, [currentTaskItem, setThemeName, themeName, isAutoTheme, isLoading, isReady]);

  /* Primary CTA action: Defaults to timeline */
  const handleOpenTimeline = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/routine" as any);
  }, [router]);

  /* Focus Timer icon button action */
  const handleOpenFocus = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (currentTaskItem) {
      router.push({
        pathname: "/focus" as any,
        params: {
          taskId: currentTaskItem.id,
          taskName: currentTaskItem.task,
          duration: (currentTaskItem.duration || 25) * 60,
        },
      });
    }
  }, [currentTaskItem, router]);

  const handlePressUpcoming = useCallback((task: RoutineItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedTask(task);
    setModalVisible(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalVisible(false);
    setSelectedTask(null);
  }, []);

  const handleStartSetup = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/setup");
  }, [router]);

  const persistRoutines = useCallback(
    async (updated: RoutineItem[]) => {
      setRoutines(updated);
      try {
        await AsyncStorage.setItem(
          ROUTINE_STORAGE_KEY,
          JSON.stringify(updated)
        );
        scheduleRoutineNotifications(updated);
      } catch (e) {
        console.error("Failed to save routines", e);
      }
    },
    []
  );

  const handleToggleRoutineComplete = useCallback(
    async (targetItem: RoutineItem) => {
      const isNowCompleted = !targetItem.completed;
      if (isNowCompleted) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Haptics.softAsync();
      }

      const updated = routines.map((item) =>
        item.id === targetItem.id ? { ...item, completed: isNowCompleted } : item
      );
      await persistRoutines(updated);

      try {
        if (isNowCompleted) {
          const newStats = await addTaskCompleted();
          setUserStats(newStats);
        } else {
          const newStats = await removeTaskCompleted(1);
          setUserStats(newStats);
        }
      } catch (err) {
        console.error("Failed to update task stats", err);
      }
    },
    [routines, persistRoutines]
  );

  const handleToggleTodoTask = useCallback(
    async (id: string) => {
      let isNowCompleted = false;
      const updated = todoTasks.map((t) => {
        if (t.id === id) {
          isNowCompleted = !t.completed;
          return { ...t, completed: isNowCompleted };
        }
        return t;
      });

      if (isNowCompleted) {
        const todayRemaining = updated.filter(
          (t) => t.category === "today" && !t.completed
        );
        if (todayRemaining.length === 0) {
          Haptics.celebrateAsync();
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      } else {
        Haptics.softAsync();
      }

      setTodoTasks(updated);
      try {
        await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
      } catch (err) {
        console.error("Failed to save updated todo tasks", err);
      }

      try {
        if (isNowCompleted) {
          const newStats = await addTaskCompleted();
          setUserStats(newStats);
        } else {
          const newStats = await removeTaskCompleted(1);
          setUserStats(newStats);
        }
      } catch (err) {
        console.error("Failed to update task stats", err);
      }
    },
    [todoTasks]
  );

  const handleQuickAddTodo = useCallback(
    async (text: string) => {
      const newTask: Task = {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
        text,
        completed: false,
        createdAt: new Date().toISOString(),
        category: "today",
      };

      Haptics.rigidAsync();
      const updated = [newTask, ...todoTasks];
      setTodoTasks(updated);

      try {
        await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
      } catch (err) {
        console.error("Failed to save new todo task", err);
      }
    },
    [todoTasks]
  );

  const handleOpenTasks = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/(tabs)/todo" as any);
  }, [router]);

  const handleOpenFocusForTodo = useCallback(
    (task: Task) => {
      Haptics.rigidAsync();
      router.push({
        pathname: "/focus" as any,
        params: {
          taskId: task.id,
          taskName: task.text,
          duration: 25 * 60,
        },
      });
    },
    [router]
  );

  const handleSaveTask = useCallback(
    (updatedTask: RoutineItem) => {
      const originalTask = routines.find((item) => item.id === updatedTask.id);
      if (!originalTask) return;

      const doFinalSave = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const newRoutines = routines.map((item) =>
          item.id === updatedTask.id ? updatedTask : item
        );
        persistRoutines(newRoutines);
      };

      const isRepeating =
        originalTask.daysOfWeek && originalTask.daysOfWeek.length > 0;

      if (isRepeating) {
        showDialog({
          title: "Repeating Task",
          message: "Do you want to apply these changes to all repeating days, or just this date?",
          tone: "info",
          buttons: [
            { text: "Cancel", style: "cancel" },
            {
              text: "This date only",
              style: "primary",
              onPress: () => {
                const dateStr = getDateString(currentMinuteTime);
                const newItem: RoutineItem = {
                  ...updatedTask,
                  id: Date.now().toString(),
                  parentId: originalTask.id,
                  daysOfWeek: [],
                  date: dateStr,
                };
                persistRoutines([...routines, newItem]);
              },
            },
            { text: "All days", style: "destructive", onPress: doFinalSave },
          ],
        });
        return;
      }
      doFinalSave();
    },
    [routines, persistRoutines, currentMinuteTime]
  );

  const handleDeleteTask = useCallback(() => {
    if (!selectedTask) return;
    const taskToDelete = selectedTask;
    const taskNameLower = taskToDelete.task?.toLowerCase().trim();
    if (taskNameLower === "wake up" || taskNameLower === "sleep") return;

    const isRepeating =
      taskToDelete.daysOfWeek && taskToDelete.daysOfWeek.length > 0;

    if (isRepeating) {
      showDialog({
        title: "Delete Repeating Task",
        message: "Do you want to delete this task for all repeating days, or just skip it on this date?",
        tone: "danger",
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Skip this date",
            style: "default",
            onPress: () => {
              Haptics.warningAsync();
              const dateStr = getDateString(currentMinuteTime);
              const newItem: RoutineItem = {
                ...taskToDelete,
                id: Date.now().toString(),
                parentId: taskToDelete.id,
                isSkipped: true,
                daysOfWeek: [],
                date: dateStr,
              };
              persistRoutines([...routines, newItem]);
              handleCloseModal();
            },
          },
          {
            text: "Delete all days",
            style: "destructive",
            onPress: () => {
              Haptics.warningAsync();
              persistRoutines(
                routines.filter((item) => item.id !== taskToDelete.id)
              );
              setTimeout(() => handleCloseModal(), 50);
            },
          },
        ],
      });
      return;
    }

    showDialog({
      title: "Delete Routine",
      message: `Are you sure you want to delete ${taskToDelete.task}?`,
      tone: "danger",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            Haptics.warningAsync();
            persistRoutines(
              routines.filter((item) => item.id !== taskToDelete.id)
            );
            setTimeout(() => handleCloseModal(), 50);
          },
        },
      ],
    });
  }, [selectedTask, routines, persistRoutines, handleCloseModal, currentMinuteTime]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <DashboardSkeleton />
      </SafeAreaView>
    );
  }

  /* ---------- Setup (no routine) ---------- */
  if (!isReady) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <SetupPromptCard
          onStartSetup={handleStartSetup}
          maxWidth={CARD_MAX_WIDTH}
          theme={theme}
        />
      </SafeAreaView>
    );
  }

  /* ---------- Main Home Dashboard ---------- */
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <LinearGradient
        colors={headerGradientColors}
        locations={theme.gradients.headerLocations}
        start={theme.gradients.headerDirection.start}
        end={theme.gradients.headerDirection.end}
        style={styles.ambientTopWash}
        pointerEvents="none"
      />
      <Animated.View style={[styles.scrollHairline, headerHairlineStyle]} pointerEvents="none" />
      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        accessibilityRole="scrollbar"
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* ======= HEADER & DAILY PROGRESS ======= */}
        <TodayHeader
          currentTime={currentMinuteTime}
          todayTasksDone={todayTasksDone}
          totalIntentions={totalIntentions}
          dailyProgressFraction={dailyProgressFraction}
          theme={theme}
          isDarkMode={isDarkMode}
        />

        {/* ======= CURRENT FOCUS HERO CARD ======= */}
        <FocusHeroCard
          currentTaskItem={currentTaskItem}
          currentTaskText={currentTaskText}
          currentTaskDesc={currentTaskDesc}
          taskIcon={taskIcon}
          taskProgress={taskProgress}
          hasActiveTask={Boolean(scheduleStatus.activeTask)}
          hasNextTask={Boolean(scheduleStatus.nextTask)}
          onOpenFocus={handleOpenFocus}
          onOpenTimeline={handleOpenTimeline}
          onToggleComplete={handleToggleRoutineComplete}
          theme={theme}
          isDarkMode={isDarkMode}
        />

        {/* ======= UP NEXT QUEUE ======= */}
        <UpNextSection
          tasks={nextTasks}
          onSelectTask={handlePressUpcoming}
          onOpenRoutineTimeline={handleOpenTimeline}
          onToggleComplete={handleToggleRoutineComplete}
          theme={theme}
          isDarkMode={isDarkMode}
        />

        {/* ======= TODAY'S INTENTIONS / TODOS ======= */}
        <TodayTasksSection
          tasks={todoTasks}
          onToggleTask={handleToggleTodoTask}
          onAddTask={handleQuickAddTodo}
          onOpenTasks={handleOpenTasks}
          onOpenFocusForTask={handleOpenFocusForTodo}
          theme={theme}
          isDarkMode={isDarkMode}
        />
      </Animated.ScrollView>

      <TaskModal
        visible={modalVisible}
        task={selectedTask}
        onClose={handleCloseModal}
        onSaveTask={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </SafeAreaView>
  );
}

const getStyles = (theme: { colors: { background: string; divider: string } }) =>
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
    ambientTopWash: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: "75%",
    },
    scrollContent: {
      paddingBottom: 110,
    },
  });

export default HomeScreen;