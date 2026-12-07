import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { ROUTINE_STORAGE_KEY, SETUP_STORAGE_KEY } from "../constants/storageKeys";
import type { DraftItem } from "../utils/setupRoutines";
import type { ParsedDayBlock } from "../utils/routineParser";
import type { ActivityTemplate } from "../components/setup/stepPick/types";
import { DEFAULT_QUIZ_ANSWERS, SetupQuizAnswers } from "../components/setup/stepQuestionsData";
import { createEmptyDraft, SetupDraft } from "../utils/setupDraft";

export const SETUP_DRAFT_STORAGE_KEY = "zen_setup_draft_v2";

export type SetupBuildMethod = "list" | "describe" | null;

interface SetupState {
  isSetupComplete: boolean | null;
  setIsSetupComplete: (complete: boolean) => void;
  checkSetup: () => Promise<boolean>;

  // Persisted v2 setup draft
  draft: SetupDraft;
  hasResumableDraft: boolean;
  setDraft: (updater: SetupDraft | ((prev: SetupDraft) => SetupDraft)) => void;
  loadPersistedDraft: () => Promise<SetupDraft | null>;
  clearPersistedDraft: () => Promise<void>;

  // Legacy/compat draft fields
  wakeTime: string;
  sleepTime: string;
  buildMethod: SetupBuildMethod;
  blocks: ParsedDayBlock[];
  selectedTasks: string[];
  routines: DraftItem[];
  customActivities: ActivityTemplate[];
  quizAnswers: SetupQuizAnswers;

  setWakeTime: (time: string) => void;
  setSleepTime: (time: string) => void;
  setBuildMethod: (method: SetupBuildMethod) => void;
  setBlocks: (blocks: ParsedDayBlock[] | ((prev: ParsedDayBlock[]) => ParsedDayBlock[])) => void;
  setSelectedTasks: (tasks: string[] | ((prev: string[]) => string[])) => void;
  toggleTask: (task: string) => void;
  setRoutines: (routines: DraftItem[] | ((prev: DraftItem[]) => DraftItem[])) => void;
  addCustomActivity: (activity: ActivityTemplate) => void;
  setQuizAnswers: (answers: SetupQuizAnswers) => void;
  resetDraft: () => void;
}

const DEFAULT_WAKE_TIME = "07:00 AM";
const DEFAULT_SLEEP_TIME = "11:00 PM";

function persistDraftAsync(draft: SetupDraft) {
  AsyncStorage.setItem(SETUP_DRAFT_STORAGE_KEY, JSON.stringify(draft)).catch((err) => {
    console.warn("Failed to persist setup draft:", err);
  });
}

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

  draft: createEmptyDraft(),
  hasResumableDraft: false,
  setDraft: (updater) =>
    set((state) => {
      const next = typeof updater === "function" ? updater(state.draft) : updater;
      persistDraftAsync(next);
      return { draft: next };
    }),
  loadPersistedDraft: async () => {
    try {
      const raw = await AsyncStorage.getItem(SETUP_DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SetupDraft;
      if (parsed && parsed.dayProfile && Array.isArray(parsed.activities)) {
        const resumable =
          parsed.currentStepId !== "welcome" ||
          parsed.activities.length > 0 ||
          parsed.goals.length > 0;
        set({ hasResumableDraft: resumable });
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  },
  clearPersistedDraft: async () => {
    try {
      await AsyncStorage.removeItem(SETUP_DRAFT_STORAGE_KEY);
    } catch {}
    set({ draft: createEmptyDraft(), hasResumableDraft: false });
  },

  wakeTime: DEFAULT_WAKE_TIME,
  sleepTime: DEFAULT_SLEEP_TIME,
  buildMethod: null,
  blocks: [],
  selectedTasks: [],
  routines: [],
  customActivities: [],
  quizAnswers: DEFAULT_QUIZ_ANSWERS,

  setWakeTime: (wakeTime: string) => set({ wakeTime }),
  setSleepTime: (sleepTime: string) => set({ sleepTime }),
  setBuildMethod: (buildMethod: SetupBuildMethod) => set({ buildMethod }),
  setBlocks: (updater) =>
    set((state) => ({
      blocks: typeof updater === "function" ? updater(state.blocks) : updater,
    })),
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
  resetDraft: () => {
    AsyncStorage.removeItem(SETUP_DRAFT_STORAGE_KEY).catch(() => {});
    set({
      draft: createEmptyDraft(),
      hasResumableDraft: false,
      wakeTime: DEFAULT_WAKE_TIME,
      sleepTime: DEFAULT_SLEEP_TIME,
      buildMethod: null,
      blocks: [],
      selectedTasks: [],
      routines: [],
      customActivities: [],
      quizAnswers: DEFAULT_QUIZ_ANSWERS,
    });
  },
}));
