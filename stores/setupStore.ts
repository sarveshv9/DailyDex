import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { ROUTINE_STORAGE_KEY, SETUP_STORAGE_KEY } from "../constants/storageKeys";
import type { DraftItem } from "../utils/setupRoutines";
import type { ActivityTemplate } from "../components/setup/stepPick/types";
import { DEFAULT_QUIZ_ANSWERS, SetupQuizAnswers } from "../components/setup/stepQuestionsData";

interface SetupState {
  isSetupComplete: boolean | null;
  setIsSetupComplete: (complete: boolean) => void;
  checkSetup: () => Promise<boolean>;

  // In-memory setup draft state
  wakeTime: string;
  sleepTime: string;
  selectedTasks: string[];
  routines: DraftItem[];
  customActivities: ActivityTemplate[];
  quizAnswers: SetupQuizAnswers;

  setWakeTime: (time: string) => void;
  setSleepTime: (time: string) => void;
  setSelectedTasks: (tasks: string[] | ((prev: string[]) => string[])) => void;
  toggleTask: (task: string) => void;
  setRoutines: (routines: DraftItem[] | ((prev: DraftItem[]) => DraftItem[])) => void;
  addCustomActivity: (activity: ActivityTemplate) => void;
  setQuizAnswers: (answers: SetupQuizAnswers) => void;
  resetDraft: () => void;
}

const DEFAULT_WAKE_TIME = "07:00 AM";
const DEFAULT_SLEEP_TIME = "10:30 PM";

export const useSetupStore = create<SetupState>((set) => ({
  isSetupComplete: null,
  setIsSetupComplete: (complete: boolean) => set({ isSetupComplete: complete }),
  checkSetup: async () => {
    try {
      const setup = await AsyncStorage.getItem(SETUP_STORAGE_KEY);
      const routines = await AsyncStorage.getItem(ROUTINE_STORAGE_KEY);
      const isComplete = setup === "true" || Boolean(routines && routines !== "[]");
      set({ isSetupComplete: isComplete });
      return isComplete;
    } catch {
      set({ isSetupComplete: false });
      return false;
    }
  },

  wakeTime: DEFAULT_WAKE_TIME,
  sleepTime: DEFAULT_SLEEP_TIME,
  selectedTasks: [],
  routines: [],
  customActivities: [],
  quizAnswers: DEFAULT_QUIZ_ANSWERS,

  setWakeTime: (wakeTime: string) => set({ wakeTime }),
  setSleepTime: (sleepTime: string) => set({ sleepTime }),
  setSelectedTasks: (updater) =>
    set((state) => ({
      selectedTasks: typeof updater === "function" ? updater(state.selectedTasks) : updater,
    })),
  toggleTask: (task: string) =>
    set((state) => {
      const exists = state.selectedTasks.some((t) => t.toLowerCase() === task.toLowerCase());
      const next = exists
        ? state.selectedTasks.filter((t) => t.toLowerCase() !== task.toLowerCase())
        : [...state.selectedTasks, task];
      return { selectedTasks: next };
    }),
  setRoutines: (updater) =>
    set((state) => ({
      routines: typeof updater === "function" ? updater(state.routines) : updater,
    })),
  addCustomActivity: (activity: ActivityTemplate) =>
    set((state) => ({
      customActivities: [...state.customActivities, activity],
      selectedTasks: Array.from(new Set([...state.selectedTasks, activity.task])),
    })),
  setQuizAnswers: (quizAnswers: SetupQuizAnswers) => set({ quizAnswers }),
  resetDraft: () =>
    set({
      wakeTime: DEFAULT_WAKE_TIME,
      sleepTime: DEFAULT_SLEEP_TIME,
      selectedTasks: [],
      routines: [],
      customActivities: [],
      quizAnswers: DEFAULT_QUIZ_ANSWERS,
    }),
}));
