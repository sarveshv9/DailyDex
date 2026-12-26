import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { MOTION } from "../../constants/motion";
import { TASKS_STORAGE_KEY, STORAGE_KEYS } from "../../constants/storageKeys";
import { useTimerStore } from "../../stores/timerStore";
import { showDialog } from "../../stores/dialogStore";
import { DecisionModalHost } from "../../components/ui/DecisionModal";
import { ActiveTimerBadge } from "../../components/common/ActiveTimerBadge";
import { EmptyState as SharedEmptyState } from "../../components/ui/EmptyState";
import { AnimatedCheckbox } from "../../components/ui/AnimatedCheckbox";
import { Chip } from "../../components/ui/Chip";
import { PressableScale } from "../../components/ui/PressableScale";
import { TodoSkeleton } from "../../components/ui/SkeletonBox";
import { themeTokens } from "../../constants/themeTokens";
import { Theme } from "../../styles/shared";
import * as Haptics from "../../utils/haptics";
import { addTaskCompleted, removeTaskCompleted } from "../../utils/stats";
import { G2View } from "../../components/ui/G2View";

const AnimatedFlashList = Animated.createAnimatedComponent(FlashList) as any;

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
  category: "today" | "later";
}

export type TaskCategory = Task["category"];
type FilterTab = "all" | "today" | "later";

const STORAGE_KEY = TASKS_STORAGE_KEY;

const generateTaskId = (): string =>
  `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

const createNewTask = (text: string, category: TaskCategory): Task => ({
  id: generateTaskId(),
  text,
  completed: false,
  createdAt: new Date().toISOString(),
  category,
});

const loadTasks = async (): Promise<Task[]> => {
  try {
    const localData = await AsyncStorage.getItem(STORAGE_KEY);
    if (localData) {
      try {
        return JSON.parse(localData);
      } catch (e) {
        console.error("Failed to parse local tasks:", e);
      }
    }

    const legacyData = await AsyncStorage.getItem(STORAGE_KEYS.LEGACY_TASKS);
    if (legacyData) {
      try {
        const parsed = JSON.parse(legacyData);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        return parsed;
      } catch (e) {
        console.error("Failed to parse legacy @todo_tasks:", e);
      }
    }

    return [];
  } catch (error) {
    console.error("Error loading tasks:", error);
    return [];
  }
};

const saveTasks = async (tasks: Task[]) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));

  } catch (error) {
    console.error("Error saving tasks:", error);
  }
};

interface TaskItemProps {
  task: Task;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  theme: Theme;
  isDarkMode: boolean;
}

const TaskItemComponent = ({
  task,
  onToggle,
  onEdit,
  onDelete,
  theme,
  isDarkMode,
}: TaskItemProps) => {
  const router = useRouter();
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);

  const strikeWidth = useSharedValue(task.completed ? 100 : 0);
  const textWidth = useSharedValue(0);

  useEffect(() => {
    if (task.completed) {
      strikeWidth.value = withDelay(
        50,
        withTiming(100, {
          duration: 200,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        })
      );
    } else {
      strikeWidth.value = withTiming(0, {
        duration: 150,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
    }
  }, [task.completed, strikeWidth]);

  const animatedStrikeStyle = useAnimatedStyle(() => ({
    width: (strikeWidth.value / 100) * textWidth.value,
    opacity: strikeWidth.value > 0 ? 0.6 : 0,
  }));

  const handleToggle = useCallback(() => {
    if (!task.completed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.softAsync();
    }
    if (!task.completed && useTimerStore.getState().taskId === task.id) {
      useTimerStore.getState().stopTimer();
    }
    onToggle(task.id);
  }, [task.completed, task.id, onToggle]);

  const handleOpenFocus = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/focus" as any,
      params: { taskId: task.id, taskName: task.text },
    });
  }, [router, task.id, task.text]);

  const handleEditPress = useCallback(() => {
    Haptics.selectionAsync();
    onEdit(task);
  }, [onEdit, task]);

  const handleDeletePress = useCallback(() => {
    onDelete(task.id);
  }, [onDelete, task.id]);

  return (
    <PressableScale
      scaleTo={0.985}
      contentStyle={styles.taskCard}
      onPress={handleEditPress}
      onLongPress={handleDeletePress}
      delayLongPress={450}
      android_ripple={{ color: "rgba(0,0,0,0.04)" }}
      accessibilityRole="button"
      accessibilityLabel={`${task.text}, ${task.category === "today" ? "Today priority" : "Later"}, ${task.completed ? "completed" : "not completed"}. Tap to edit, long press to delete.`}
    >

      <AnimatedCheckbox
        checked={task.completed}
        onToggle={handleToggle}
        stopPropagation
        style={styles.checkboxTouchTarget}
        accessibilityLabel={task.completed ? "Mark incomplete" : "Mark complete"}
      />

      <View style={styles.taskContentCol}>
        <View style={styles.taskTextRow}>
          <View style={styles.strikeContainer}>
            <Text
              style={[
                styles.taskTitleText,
                task.completed && styles.taskTitleTextDone,
              ]}
              onLayout={(e) => {
                textWidth.value = e.nativeEvent.layout.width;
              }}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {task.text}
            </Text>
            <Animated.View style={[styles.strikeLine, animatedStrikeStyle]} />
          </View>
        </View>

        <View style={styles.taskMetaRow}>
          <View
            style={[
              styles.categoryTag,
              task.category === "today"
                ? styles.categoryTagToday
                : styles.categoryTagLater,
            ]}
          >
            <Ionicons
              name={task.category === "today" ? "star" : "time-outline"}
              size={11}
              color={
                task.category === "today"
                  ? theme.colors.primaryText
                  : theme.colors.textSecondary
              }
              style={{ marginRight: 3 }}
            />
            <Text
              style={[
                styles.categoryTagText,
                task.category === "today"
                  ? { color: theme.colors.primaryText }
                  : { color: theme.colors.textSecondary },
              ]}
            >
              {task.category === "today" ? "Today" : "Later"}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.taskActionsRow}>
        {!task.completed && (
          <ActiveTimerBadge
            taskId={task.id}
            onOpenFocus={handleOpenFocus}
            primaryColor={theme.colors.primaryText}
            badgeStyle={styles.activeTimerBadge}
            textStyle={styles.activeTimerText}
            fallback={
              <PressableScale
                scaleTo={0.9}
                contentStyle={styles.timerActionButton}
                onPress={(e) => {
                  e.stopPropagation();
                  handleOpenFocus();
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Start Focus Timer"
              >
                <Ionicons
                  name="timer-outline"
                  size={18}
                  color={theme.colors.primaryText}
                />
              </PressableScale>
            }
          />
        )}

        <PressableScale
          scaleTo={0.9}
          contentStyle={styles.iconActionButton}
          onPress={(e) => {
            e.stopPropagation();
            handleEditPress();
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Edit Task"
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={16}
            color={theme.colors.textSecondary}
          />
        </PressableScale>
      </View>
    </PressableScale>
  );
};

const TaskItem = React.memo(TaskItemComponent);

interface TaskModalProps {
  visible: boolean;
  task: Task | null;
  defaultCategory: TaskCategory;
  onSave: (text: string, category: TaskCategory) => void;
  onDeleteTask?: (id: string) => void;
  onClose: () => void;
  theme: Theme;
  isDarkMode: boolean;
}

const TaskModalInner = ({
  task,
  defaultCategory,
  onSave,
  onDeleteTask,
  onClose,
  theme,
  isDarkMode,
  backdropStyle,
  sheetStyle,
}: Omit<TaskModalProps, "visible"> & {
  backdropStyle?: any;
  sheetStyle?: any;
}) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);
  const [taskText, setTaskText] = useState(task ? task.text : "");
  const [category, setCategory] = useState<TaskCategory>(
    task ? task.category : defaultCategory
  );

  const handleSave = () => {
    const trimmed = taskText.trim();
    if (!trimmed) {
      Haptics.errorAsync();
      showDialog({
        title: "Task Required",
        message: "Please enter what you want to accomplish.",
        tone: "warning",
      });
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSave(trimmed, category);
  };

  return (
    <View style={styles.modalBackdrop}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: theme.colors.scrim },
          backdropStyle,
        ]}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modalKeyboardAvoid}
      >
        <Pressable style={styles.modalOverlayDismiss} onPress={onClose}>
          <Animated.View
            style={[styles.modalCard, sheetStyle]}
            onStartShouldSetResponder={() => true}
          >
            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            >

            <View style={styles.sheetHandle} />

            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalHeaderTitle}>
                  {task ? "Edit Task" : "New Task"}
                </Text>
                <Text style={styles.modalHeaderSubtitle}>
                  {task
                    ? "Refine your intention for this item"
                    : "Define a clear, actionable goal"}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                style={styles.modalCloseButton}
                accessibilityLabel="Close"
              >
                <Ionicons
                  name="close"
                  size={20}
                  color={theme.colors.textSecondary}
                />
              </Pressable>
            </View>

            <G2View style={styles.modalInputWrapper}>
              <TextInput
                style={styles.modalInput}
                placeholder="What do you want to accomplish?"
                placeholderTextColor={theme.colors.textSecondary}
                value={taskText}
                onChangeText={setTaskText}
                multiline={false}
                numberOfLines={1}
                returnKeyType="done"
                onSubmitEditing={handleSave}
                autoFocus
                maxLength={240}
                selectionColor={theme.colors.primary}
              />
              {taskText.length > 0 && (
                <Pressable
                  style={styles.modalInputClearBtn}
                  onPress={() => setTaskText("")}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear task text"
                >
                  <Ionicons name="close-circle" size={18} color={theme.colors.textSecondary} />
                </Pressable>
              )}
            </G2View>

            <Text style={styles.modalSectionLabel}>Priority & Timeline</Text>
            <View style={styles.categoryChipsRow}>
              <Pressable
                style={[
                  styles.modalCategoryChip,
                  category === "today" && styles.modalCategoryChipActive,
                ]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setCategory("today");
                }}
                accessibilityRole="button"
                accessibilityLabel="Priority Today"
                accessibilityState={{ selected: category === "today" }}
              >
                <Ionicons
                  name={category === "today" ? "star" : "star-outline"}
                  size={16}
                  color={
                    category === "today"
                      ? theme.colors.primaryText
                      : theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.modalCategoryChipText,
                    category === "today" && styles.modalCategoryChipTextActive,
                  ]}
                >
                  Priority (Today)
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.modalCategoryChip,
                  category === "later" && styles.modalCategoryChipActive,
                ]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setCategory("later");
                }}
                accessibilityRole="button"
                accessibilityLabel="Later"
                accessibilityState={{ selected: category === "later" }}
              >
                <Ionicons
                  name={category === "later" ? "time" : "time-outline"}
                  size={16}
                  color={
                    category === "later"
                      ? theme.colors.primaryText
                      : theme.colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.modalCategoryChipText,
                    category === "later" && styles.modalCategoryChipTextActive,
                  ]}
                >
                  Later
                </Text>
              </Pressable>
            </View>

            <PressableScale
              scaleTo={0.98}
              haptic="none"
              contentStyle={styles.modalSaveButton}
              onPress={handleSave}
            >
              <Ionicons
                name={task ? "checkmark-circle-outline" : "add-circle-outline"}
                size={18}
                color={theme.colors.onPrimary}
              />
              <Text style={styles.modalSaveButtonText}>
                {task ? "Update Task" : "Save Task"}
              </Text>
            </PressableScale>

            {task && onDeleteTask && (
              <PressableScale
                scaleTo={0.98}
                haptic="none"
                contentStyle={styles.modalDeleteButton}
                onPress={() => {
                  onClose();
                  onDeleteTask(task.id);
                }}
              >
                <Ionicons
                  name="trash-outline"
                  size={17}
                  color={themeTokens.colors.danger}
                />
                <Text style={styles.modalDeleteButtonText}>Delete Task</Text>
              </PressableScale>
            )}
            </ScrollView>
          </Animated.View>
        </Pressable>
      </KeyboardAvoidingView>
    </View>
  );
};

const TaskModal = ({
  visible,
  task,
  defaultCategory,
  onSave,
  onDeleteTask,
  onClose,
  theme,
  isDarkMode,
}: TaskModalProps) => {
  const reducedMotion = useReducedMotion();
  const [prevVisible, setPrevVisible] = useState(visible);
  const [isExiting, setIsExiting] = useState(false);
  const [lastTask, setLastTask] = useState<Task | null>(task);

  if (task !== lastTask && visible) {
    setLastTask(task);
  }

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (!visible && prevVisible && !reducedMotion) {
      setIsExiting(true);
    } else if (visible && isExiting) {
      setIsExiting(false);
    }
  }

  const backdropOpacity = useSharedValue(visible ? 1 : 0);
  const sheetTranslateY = useSharedValue(visible ? 0 : 420);

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = 0;
      sheetTranslateY.value = reducedMotion ? 0 : 420;
      backdropOpacity.value = withTiming(1, {
        duration: MOTION.duration.fast,
        easing: MOTION.easing.easeOut,
      });
      if (!reducedMotion) {
        sheetTranslateY.value = withSpring(0, MOTION.spring.snappy);
      }
    } else if (isExiting) {
      backdropOpacity.value = withTiming(0, {
        duration: MOTION.duration.fast,
        easing: MOTION.easing.easeInOut,
      });
      sheetTranslateY.value = withTiming(
        420,
        {
          duration: MOTION.duration.fast,
          easing: MOTION.easing.easeInOut,
        },
        (finished) => {
          if (finished) {
            runOnJS(setIsExiting)(false);
          }
        }
      );
    }
  }, [visible, isExiting, backdropOpacity, sheetTranslateY, reducedMotion]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  const showModal = visible || isExiting;
  if (!showModal) return null;

  const activeTask = visible ? task : lastTask;

  return (
    <Modal
      visible={showModal}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <TaskModalInner
        key={activeTask?.id ?? "new"}
        task={activeTask}
        defaultCategory={defaultCategory}
        onSave={onSave}
        onDeleteTask={onDeleteTask}
        onClose={onClose}
        theme={theme}
        isDarkMode={isDarkMode}
        backdropStyle={backdropStyle}
        sheetStyle={sheetStyle}
      />
      <DecisionModalHost />
    </Modal>
  );
};

interface EmptyStateProps {
  filter: FilterTab;
  onAddTask: () => void;
}

const EmptyState = ({
  filter,
  onAddTask,
}: EmptyStateProps) => {
  const message =
    filter === "today"
      ? "No tasks set for today. Jot down your top priorities."
      : filter === "later"
        ? "Nothing waiting for later. Enjoy the breathing room."
        : "Your list is clear. Enjoy the breathing room, or jot down one thing for today.";

  return (
    <SharedEmptyState
      title="Nothing waiting"
      description={message}
      actionLabel="Add a Task"
      onAction={onAddTask}
    />
  );
};

interface TodoHeaderProps {
  dateFormatted: string;
  completedCount: number;
  tasksCount: number;
  todayTasksCount: number;
  laterTasksCount: number;
  activeFilter: FilterTab;
  onClearCompleted: () => void;
  onSelectFilter: (tab: FilterTab) => void;
  onQuickAdd: (text: string) => void;
  theme: Theme;
  isDarkMode: boolean;
}

const TodoHeaderComponent = ({
  dateFormatted,
  completedCount,
  tasksCount,
  todayTasksCount,
  laterTasksCount,
  activeFilter,
  onClearCompleted,
  onSelectFilter,
  onQuickAdd,
  theme,
  isDarkMode,
}: TodoHeaderProps) => {
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);
  const reduceMotion = useReducedMotion();
  const [quickInputText, setQuickInputText] = useState("");
  const [isInputFocused, setIsInputFocused] = useState(false);
  const quickInputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = quickInputText.trim();
    if (!trimmed) return;
    onQuickAdd(trimmed);
    setQuickInputText("");
    Keyboard.dismiss();
  }, [quickInputText, onQuickAdd]);

  return (
    <View style={styles.heroHeader}>

      <View style={styles.headerTitleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Tasks</Text>
          <Text style={styles.headerSubtitle}>
            {dateFormatted} • {tasksCount} {tasksCount === 1 ? "task" : "tasks"}
          </Text>
        </View>

        {completedCount > 0 && (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(MOTION.duration.fast)}
            exiting={reduceMotion ? undefined : FadeOut.duration(MOTION.duration.instant)}
          >
            <PressableScale
              scaleTo={0.95}
              haptic="soft"
              contentStyle={styles.clearDoneBtn}
              onPress={onClearCompleted}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear completed tasks"
            >
              <Ionicons
                name="trash-outline"
                size={14}
                color={theme.colors.primaryText}
              />
              <Text style={styles.clearDoneBtnText}>Clear done</Text>
            </PressableScale>
          </Animated.View>
        )}
      </View>

      <View style={styles.filterTabsRow} accessibilityRole="tablist">
        {(
          [
            { id: "all", label: "All", count: tasksCount },
            { id: "today", label: "Today", count: todayTasksCount },
            { id: "later", label: "Later", count: laterTasksCount },
          ] as const
        ).map((tab) => (
          <Chip
            key={tab.id}
            label={tab.label}
            selected={activeFilter === tab.id}
            onPress={() => onSelectFilter(tab.id)}
            badgeCount={tab.count}
            style={{ flex: 1 }}
          />
        ))}
      </View>

      <View
        style={[styles.quickAddBar, isInputFocused && styles.quickAddBarFocused]}
      >
        <Ionicons
          name="add"
          size={20}
          color={theme.colors.primaryText}
          style={{ marginLeft: 2 }}
        />
        <TextInput
          ref={quickInputRef}
          style={styles.quickAddInput}
          placeholder={
            activeFilter === "later"
              ? "Add a task for Later..."
              : "Add an intention for Today..."
          }
          placeholderTextColor={theme.colors.textSecondary}
          value={quickInputText}
          onChangeText={setQuickInputText}
          onFocus={() => setIsInputFocused(true)}
          onBlur={() => setIsInputFocused(false)}
          onSubmitEditing={handleSubmit}
          returnKeyType="done"
          maxLength={240}
        />
        {quickInputText.length > 0 && (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(MOTION.duration.instant)}
            exiting={reduceMotion ? undefined : FadeOut.duration(MOTION.duration.instant)}
          >
            <PressableScale
              scaleTo={0.9}
              haptic="soft"
              contentStyle={styles.quickAddClearBtn}
              onPress={() => setQuickInputText("")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear input"
            >
              <Ionicons name="close-circle" size={18} color={theme.colors.textSecondary} />
            </PressableScale>
          </Animated.View>
        )}
        {quickInputText.trim().length > 0 && (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(MOTION.duration.instant)}
            exiting={reduceMotion ? undefined : FadeOut.duration(MOTION.duration.instant)}
          >
            <PressableScale
              scaleTo={0.9}
              haptic="none"
              contentStyle={styles.quickAddSubmitBtn}
              onPress={handleSubmit}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Add task"
            >
              <Ionicons name="arrow-up" size={18} color={theme.colors.onPrimary} />
            </PressableScale>
          </Animated.View>
        )}
      </View>
    </View>
  );
};

const TodoHeader = React.memo(TodoHeaderComponent);

export default function TodoScreen() {
  const { theme, isDarkMode } = useTheme();
  const styles = useMemo(() => getStyles(theme, isDarkMode), [theme, isDarkMode]);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const headerHairlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 24], [0, 1], Extrapolation.CLAMP),
  }));

  const requestConfirm = useCallback(
    (
      title: string,
      message: string,
      confirmText: string,
      action: () => void
    ) => {
      showDialog({
        title,
        message,
        tone: "danger",
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: confirmText,
            style: "destructive",
            onPress: action,
          },
        ],
      });
    },
    []
  );

  const fetchTasks = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    const loaded = await loadTasks();
    setTasks(loaded);
    setIsLoading(false);
    if (isRefresh) {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchTasks();
    }, [fetchTasks])
  );

  const onRefresh = useCallback(() => {
    fetchTasks(true);
  }, [fetchTasks]);

  useEffect(() => {
    if (!isLoading) {
      saveTasks(tasks).catch((e) =>
        console.error("[TodoScreen] saveTasks failed:", e)
      );
    }
  }, [tasks, isLoading]);

  const completedCount = useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );
  const todayTasks = useMemo(
    () => tasks.filter((t) => t.category === "today"),
    [tasks]
  );
  const laterTasks = useMemo(
    () => tasks.filter((t) => t.category === "later"),
    [tasks]
  );

  const displayedTasks = useMemo(() => {
    if (activeFilter === "today") return todayTasks;
    if (activeFilter === "later") return laterTasks;
    return tasks;
  }, [activeFilter, todayTasks, laterTasks, tasks]);

  const handleSaveTask = useCallback(
    (text: string, category: TaskCategory) => {
      if (editingTask) {
        setTasks((prev) =>
          prev.map((task) =>
            task.id === editingTask.id ? { ...task, text, category } : task
          )
        );
      } else {
        const newTask = createNewTask(text, category);
        setTasks((prev) => [newTask, ...prev]);
      }
      setModalVisible(false);
      setEditingTask(null);
    },
    [editingTask]
  );

  const handleQuickAdd = useCallback(
    (text: string) => {
      const defaultCategory: TaskCategory =
        activeFilter === "later" ? "later" : "today";
      const newTask = createNewTask(text, defaultCategory);

      setTasks((prev) => [newTask, ...prev]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [activeFilter]
  );

  const handleSelectFilter = useCallback((tab: FilterTab) => {
    setActiveFilter(tab);
  }, []);

  const handleToggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const newlyCompleted = !t.completed;
          if (newlyCompleted) {
            addTaskCompleted();
          } else {
            removeTaskCompleted(1);
          }
          return { ...t, completed: newlyCompleted };
        }
        return t;
      })
    );
  }, []);

  const handleEditTask = useCallback((t: Task) => {
    setEditingTask(t);
    setModalVisible(true);
  }, []);

  const handleDeleteTask = useCallback(
    (id: string) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      requestConfirm(
        "Delete Task?",
        "Are you sure you want to permanently delete this task?",
        "Delete",
        () => {
          if (useTimerStore.getState().taskId === id) {
            useTimerStore.getState().stopTimer();
          }
          setTasks((prev) => prev.filter((t) => t.id !== id));
        }
      );
    },
    [requestConfirm]
  );

  const handleClearCompleted = useCallback(() => {
    if (completedCount === 0) {
      showDialog({
        title: "No Completed Tasks",
        message: "There are no completed tasks to clear.",
        tone: "info",
      });
      return;
    }

    requestConfirm(
      "Clear Completed?",
      `Are you sure you want to clear ${completedCount} completed task${
        completedCount === 1 ? "" : "s"
      }?`,
      "Clear All",
      () => {
        const completedIds = new Set(
          tasks.filter((t) => t.completed).map((t) => t.id)
        );
        const activeTimerId = useTimerStore.getState().taskId;
        if (activeTimerId && completedIds.has(activeTimerId)) {
          useTimerStore.getState().stopTimer();
        }
        setTasks((prev) => prev.filter((t) => !t.completed));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    );
  }, [completedCount, requestConfirm, tasks]);

  const handleOpenAddModal = useCallback(() => {
    setEditingTask(null);
    setModalVisible(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalVisible(false);
    setEditingTask(null);
  }, []);

  const keyExtractor = useCallback((item: Task) => item.id, []);

  const renderTaskItem = useCallback(
    ({ item }: { item: Task }) => (
      <View style={styles.taskCardWrapper}>
        <TaskItem
          task={item}
          onToggle={handleToggleTask}
          onEdit={handleEditTask}
          onDelete={handleDeleteTask}
          theme={theme}
          isDarkMode={isDarkMode}
        />
      </View>
    ),
    [
      handleToggleTask,
      handleEditTask,
      handleDeleteTask,
      theme,
      isDarkMode,
      styles.taskCardWrapper,
    ]
  );

  const renderItemSeparator = useCallback(
    () => <View style={styles.itemSeparator} />,
    [styles.itemSeparator]
  );

  const renderEmptyState = useCallback(
    () => (
      <View style={styles.emptyContainer}>
        <EmptyState filter={activeFilter} onAddTask={handleOpenAddModal} />
      </View>
    ),
    [activeFilter, handleOpenAddModal, styles.emptyContainer]
  );

  const todayKey = new Date().toDateString();
  const dateFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      }),
    [todayKey]
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <TodoSkeleton />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <TodoHeader
          dateFormatted={dateFormatted}
          completedCount={completedCount}
          tasksCount={tasks.length}
          todayTasksCount={todayTasks.length}
          laterTasksCount={laterTasks.length}
          activeFilter={activeFilter}
          onClearCompleted={handleClearCompleted}
          onSelectFilter={handleSelectFilter}
          onQuickAdd={handleQuickAdd}
          theme={theme}
          isDarkMode={isDarkMode}
        />
        <Animated.View style={[styles.scrollHairline, headerHairlineStyle]} pointerEvents="none" />
        <AnimatedFlashList
          data={displayedTasks}
          renderItem={renderTaskItem}
          keyExtractor={keyExtractor}
          ItemSeparatorComponent={renderItemSeparator}
          ListEmptyComponent={renderEmptyState}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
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
        />
      </KeyboardAvoidingView>

      <TaskModal
        visible={modalVisible}
        task={editingTask}
        defaultCategory={activeFilter === "later" ? "later" : "today"}
        onSave={handleSaveTask}
        onDeleteTask={handleDeleteTask}
        onClose={handleCloseModal}
        theme={theme}
        isDarkMode={isDarkMode}
      />
    </SafeAreaView>
  );
}

const getStyles = (theme: Theme, isDarkMode: boolean) => {
  const neutralFill = isDarkMode
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(0, 0, 0, 0.05)";
  const activeTint = `${theme.colors.primary}${theme.glass?.iconTintAlpha ?? (isDarkMode ? "29" : "1C")
    }`;

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scrollHairline: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.divider,
      zIndex: 10,
    },
    scrollContent: {
      paddingTop: 12,
      paddingBottom: 110,
    },

    heroHeader: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 16,
    },
    headerTitleRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      marginBottom: 16,
    },
    headerSubtitle: {
      fontFamily: theme.fonts.medium,
      fontSize: 14,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    headerTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: 28,
      lineHeight: 34,
      color: theme.colors.text,
      letterSpacing: -0.5,
    },
    clearDoneBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: activeTint,
      borderWidth: 0,
      marginTop: 2,
    },
    clearDoneBtnText: {
      fontFamily: theme.fonts.medium,
      fontSize: themeTokens.fonts.size.xs,
      color: theme.colors.primaryText,
    },

    filterTabsRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 16,
    },

    quickAddBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 1.5,
      borderColor: "transparent",
      borderRadius: 24,
      paddingHorizontal: 16,
      height: 48,
      gap: 10,
    },
    quickAddBarFocused: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.surfaceElevated,
    },
    quickAddInput: {
      flex: 1,
      fontFamily: theme.fonts.medium,
      fontSize: 14,
      color: theme.colors.text,
      paddingVertical: 0,
    },
    quickAddClearBtn: {
      padding: 6,
      justifyContent: "center",
      alignItems: "center",
    },
    quickAddSubmitBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    taskCardWrapper: {
      paddingHorizontal: 20,
    },
    itemSeparator: {
      height: 10,
    },

    taskCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: 0,
      borderRadius: 18,
      borderCurve: "continuous",
      paddingVertical: 12,
      paddingHorizontal: 16,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isDarkMode ? 0 : 0.03,
          shadowRadius: 6,
        },
        android: { elevation: 0 },
        web: { boxShadow: isDarkMode ? "none" : "0 1px 6px rgba(0, 0, 0, 0.03)" },
      }),
    },
    checkboxTouchTarget: {
      padding: 4,
      marginRight: 10,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: theme.colors.border,
      backgroundColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    checkboxFill: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.colors.primary,
    },

    taskContentCol: {
      flex: 1,
      justifyContent: "center",
      gap: 4,
    },
    taskTextRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    strikeContainer: {
      alignSelf: "flex-start",
      position: "relative",
    },
    taskTitleText: {
      fontFamily: theme.fonts.medium,
      fontSize: themeTokens.fonts.size.md,
      color: theme.colors.text,
      lineHeight: 20,
    },
    taskTitleTextDone: {
      color: theme.colors.textSecondary,
      opacity: 0.65,
    },
    strikeLine: {
      position: "absolute",
      height: 1.5,
      backgroundColor: theme.colors.textSecondary,
      top: "52%",
      left: 0,
      borderRadius: 1,
    },

    taskMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    categoryTag: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
    },
    categoryTagToday: {
      backgroundColor: activeTint,
    },
    categoryTagLater: {
      backgroundColor: neutralFill,
    },
    categoryTagText: {
      fontFamily: theme.fonts.bold,
      fontSize: 11,
      letterSpacing: 0.2,
    },

    taskActionsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginLeft: 8,
    },
    iconActionButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: neutralFill,
    },
    timerActionButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.primarySoft,
    },
    activeTimerBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: activeTint,
      borderWidth: 0,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 14,
      borderCurve: "continuous",
    },
    activeTimerText: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.xs,
      color: theme.colors.primaryText,
      fontVariant: ["tabular-nums"],
    },

    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 48,
      paddingHorizontal: 24,
    },

    modalBackdrop: {
      flex: 1,
      justifyContent: "flex-end",
    },
    modalKeyboardAvoid: {
      flex: 1,
      justifyContent: "flex-end",
    },
    modalOverlayDismiss: {
      flex: 1,
      justifyContent: "flex-end",
    },
    modalCard: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: 32,
      borderCurve: "continuous",
      borderTopRightRadius: 32,
      borderWidth: 0,
      paddingHorizontal: 22,
      paddingTop: 12,
      paddingBottom: Platform.OS === "ios" ? 36 : 24,
      ...Platform.select({
        ios: {
          shadowColor: themeTokens.colors.black,
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.2,
          shadowRadius: 20,
        },
        android: { elevation: 0 },
      }),
    },
    sheetHandle: {
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDarkMode
        ? "rgba(255,255,255,0.2)"
        : "rgba(0,0,0,0.15)",
      alignSelf: "center",
      marginBottom: 16,
    },
    modalHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 18,
    },
    modalHeaderTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.xl,
      color: theme.colors.text,
      letterSpacing: -0.4,
    },
    modalHeaderSubtitle: {
      fontFamily: theme.fonts.regular,
      fontSize: themeTokens.fonts.size.xs,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    modalCloseButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: neutralFill,
      alignItems: "center",
      justifyContent: "center",
    },

    modalInputWrapper: {
      borderWidth: 0,
      backgroundColor: theme.colors.surfaceMuted,
      borderRadius: 18,
      borderCurve: "continuous",
      padding: 14,
      marginBottom: 18,
    },
    modalInput: {
      fontFamily: theme.fonts.regular,
      fontSize: themeTokens.fonts.size.md,
      color: theme.colors.text,
      minHeight: 44,
      paddingVertical: 10,
    },

    modalSectionLabel: {
      ...theme.typography.eyebrow,
      color: theme.colors.textSecondary,
      marginBottom: 10,
    },
    categoryChipsRow: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 24,
    },
    modalCategoryChip: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 12,
      borderRadius: 16,
      borderCurve: "continuous",
      borderWidth: 0,
      backgroundColor: theme.colors.surfaceMuted,
    },
    modalCategoryChipActive: {
      backgroundColor: activeTint,
    },
    modalCategoryChipText: {
      fontFamily: theme.fonts.medium,
      fontSize: themeTokens.fonts.size.xs,
      color: theme.colors.textSecondary,
    },
    modalCategoryChipTextActive: {
      fontFamily: theme.fonts.bold,
      color: theme.colors.primaryText,
    },

    modalSaveButton: {
      height: 48,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: theme.colors.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isDarkMode ? 0.35 : 0.25,
          shadowRadius: 10,
        },
        android: { elevation: 2 },
      }),
    },
    modalInputClearBtn: {
      position: "absolute",
      right: 12,
      top: 12,
      padding: 4,
    },
    modalSaveButtonText: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.md,
      color: theme.colors.onPrimary,
    },
    modalDeleteButton: {
      height: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 10,
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: isDarkMode ? "rgba(255, 77, 79, 0.12)" : "rgba(255, 77, 79, 0.08)",
      borderWidth: 0,
    },
    modalDeleteButtonText: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.sm,
      color: themeTokens.colors.danger,
    },

    confirmCenterWrapper: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    confirmCard: {
      width: "100%",
      maxWidth: 360,
      borderRadius: 26,
      borderCurve: "continuous",
      backgroundColor: theme.colors.surface,
      borderWidth: 0,
      padding: 22,
      alignItems: "center",
      ...Platform.select({
        ios: {
          shadowColor: themeTokens.colors.black,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.2,
          shadowRadius: 20,
        },
        android: { elevation: 0 },
      }),
    },
    confirmIconWrap: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: activeTint,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },
    confirmTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.lg,
      color: theme.colors.text,
      marginBottom: 8,
      textAlign: "center",
    },
    confirmMessage: {
      fontFamily: theme.fonts.regular,
      fontSize: themeTokens.fonts.size.sm,
      color: theme.colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 20,
    },
    confirmButtonsRow: {
      flexDirection: "row",
      gap: 12,
      width: "100%",
    },
    confirmButton: {
      flex: 1,
      height: 48,
      borderRadius: 16,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
    },
    confirmCancelBtn: {
      backgroundColor: neutralFill,
      borderWidth: 0,
    },
    confirmCancelText: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.md,
      color: theme.colors.text,
    },
    confirmActionBtn: {
      backgroundColor: theme.colors.primary,
    },
    confirmActionText: {
      fontFamily: theme.fonts.bold,
      fontSize: themeTokens.fonts.size.md,
      color: theme.colors.onPrimary,
    },
  });
};