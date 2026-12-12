import { Ionicons } from "@expo/vector-icons";

export type FocusChoice = "work" | "study" | "balanced";
export type MorningChoice = "energized" | "mindful" | "basics";
export type MealsChoice = "meals_water" | "meals_only" | "skip";
export type UnwindChoice = "workout" | "light_move" | "wind_down";

export interface SetupQuizAnswers {
    focus: FocusChoice | null;
    morning: MorningChoice | null;
    meals: MealsChoice | null;
    unwind: UnwindChoice[];
}

export const DEFAULT_QUIZ_ANSWERS: SetupQuizAnswers = {
    focus: null,
    morning: null,
    meals: null,
    unwind: [],
};

export interface QuizOption<T extends string> {
    value: T;
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    previewTasks: string[];
}

export const FOCUS_OPTIONS: QuizOption<FocusChoice>[] = [
    {
        value: "work",
        title: "Work & Career",
        subtitle: "Deep focus blocks, planning, and wrapping up to-dos",
        icon: "briefcase-outline",
        previewTasks: ["Plan the day", "Deep work block", "Review to-dos"],
    },
    {
        value: "study",
        title: "Study & Learning",
        subtitle: "Dedicated study sessions, reading, and focused blocks",
        icon: "book-outline",
        previewTasks: ["Study", "Read 20 pages", "Deep work block"],
    },
    {
        value: "balanced",
        title: "Balanced & Personal",
        subtitle: "A lighter rhythm with planning, movement, and reflection",
        icon: "leaf-outline",
        previewTasks: ["Plan the day", "Walk", "Journal"],
    },
];

export const MORNING_OPTIONS: QuizOption<MorningChoice>[] = [
    {
        value: "energized",
        title: "Quick & Energized",
        subtitle: "Hydrate and wake up your body in ~10 minutes",
        icon: "flash-outline",
        previewTasks: ["Drink water", "Stretch"],
    },
    {
        value: "mindful",
        title: "Calm & Mindful",
        subtitle: "Water, a short meditation, and daily intentions",
        icon: "sparkles-outline",
        previewTasks: ["Drink water", "Meditate", "Affirmations"],
    },
    {
        value: "basics",
        title: "Just the Basics",
        subtitle: "Keep mornings simple, just a glass of water",
        icon: "water-outline",
        previewTasks: ["Drink water"],
    },
];

export const MEALS_OPTIONS: QuizOption<MealsChoice>[] = [
    {
        value: "meals_water",
        title: "Meals + Hydration",
        subtitle: "Breakfast, lunch, dinner, and a water reminder",
        icon: "restaurant-outline",
        previewTasks: ["Breakfast", "Lunch", "Dinner", "Drink water"],
    },
    {
        value: "meals_only",
        title: "Just Meals",
        subtitle: "Anchor your day around breakfast, lunch, and dinner",
        icon: "cafe-outline",
        previewTasks: ["Breakfast", "Lunch", "Dinner"],
    },
    {
        value: "skip",
        title: "Skip for Now",
        subtitle: "I'll manage meals on my own",
        icon: "close-circle-outline",
        previewTasks: [],
    },
];

export const UNWIND_OPTIONS: QuizOption<UnwindChoice>[] = [
    {
        value: "workout",
        title: "Workout / Training",
        subtitle: "Make time for strength training",
        icon: "barbell-outline",
        previewTasks: ["Strength training"],
    },
    {
        value: "light_move",
        title: "Light Movement",
        subtitle: "A daily walk and a quick stretch",
        icon: "walk-outline",
        previewTasks: ["Walk", "Stretch"],
    },
    {
        value: "wind_down",
        title: "Evening Wind-Down",
        subtitle: "Skincare, screen-off time, and winding down before sleep",
        icon: "moon-outline",
        previewTasks: ["Skincare", "Wind-down routine", "Screen Off"],
    },
];

export function buildTasksFromAnswers(answers: SetupQuizAnswers): string[] {
    const raw: string[] = [];

    const morningMatch = MORNING_OPTIONS.find((o) => o.value === answers.morning);
    if (morningMatch) raw.push(...morningMatch.previewTasks);

    const mealsMatch = MEALS_OPTIONS.find((o) => o.value === answers.meals);
    if (mealsMatch) raw.push(...mealsMatch.previewTasks);

    const focusMatch = FOCUS_OPTIONS.find((o) => o.value === answers.focus);
    if (focusMatch) raw.push(...focusMatch.previewTasks);

    for (const choice of answers.unwind) {
        const unwindMatch = UNWIND_OPTIONS.find((o) => o.value === choice);
        if (unwindMatch) raw.push(...unwindMatch.previewTasks);
    }

    const seen = new Set<string>();
    const deduped: string[] = [];
    for (const task of raw) {
        const key = task.trim().toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            deduped.push(task);
        }
    }
    return deduped;
}
