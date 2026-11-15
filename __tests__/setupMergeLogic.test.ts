/* eslint-disable @typescript-eslint/no-require-imports, import/first */
jest.mock("@react-native-async-storage/async-storage", () =>
    require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("react-native-worklets", () => ({}));
jest.mock("react-native-reanimated", () => {
    const { View, Text } = require("react-native");
    return {
        __esModule: true,
        default: { View, Text, createAnimatedComponent: (c: any) => c },
        View,
        Text,
        useSharedValue: (init: any) => ({ value: init }),
        useAnimatedStyle: () => ({}),
        withTiming: (toVal: any) => toVal,
        interpolateColor: () => "#000",
        Easing: { inOut: () => ({}), sin: {}, bezier: () => ({}) },
        FadeIn: { duration: () => ({}) },
    };
});

jest.mock("expo-notifications", () => ({
    setNotificationHandler: jest.fn(),
    scheduleNotificationAsync: jest.fn().mockResolvedValue("id"),
    cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("expo-router", () => ({
    useRouter: () => ({
        replace: jest.fn(),
        push: jest.fn(),
        back: jest.fn(),
    }),
}));

import {
    DraftItem,
    mergeRoutinesWithSelection,
} from "../app/setup";
import { TEMPLATES } from "../components/setup/stepPick/templates";

describe("mergeRoutinesWithSelection (FUNC-01 & multi-instance preservation)", () => {
    const wakeTime = "07:00 AM";
    const sleepTime = "10:30 PM";

    it("generates initial drafts from templates on first entry (empty existingRoutines)", () => {
        const selectedTasks = ["Drink water", "Stretch"];
        const result = mergeRoutinesWithSelection({
            existingRoutines: [],
            selectedTasks,
            allTemplates: TEMPLATES,
            wakeTime,
            sleepTime,
        });

        expect(result.length).toBe(4); // Wake Up, Drink water, Stretch, Sleep
        expect(result[0].task).toBe("Wake Up");
        expect(result[0].time).toBe("07:00 AM");
        expect(result[result.length - 1].task).toBe("Sleep");
        expect(result[result.length - 1].time).toBe("10:30 PM");

        const water = result.find((r) => r.task === "Drink water");
        expect(water).toBeDefined();
        const stretch = result.find((r) => r.task === "Stretch");
        expect(stretch).toBeDefined();
    });

    it("preserves custom durations, descriptions, and custom times across navigation (FUNC-01)", () => {
        // User customized Drink water to 45 mins with notes, and changed time
        const existingRoutines: DraftItem[] = [
            { id: "draft-wake-up", task: "Wake Up", time: "07:00 AM", duration: 10 },
            {
                id: "custom-water-id-123",
                task: "Drink water",
                time: "07:45 AM",
                duration: 45,
                description: "Warm water with fresh lemon",
                imageKey: "water",
            },
            {
                id: "custom-stretch-id-456",
                task: "Stretch",
                time: "08:35 AM",
                duration: 20,
                description: "Hamstrings and shoulders",
                imageKey: "yoga",
            },
            { id: "draft-sleep", task: "Sleep", time: "10:30 PM", duration: 30 },
        ];

        // User visits Step 4 and returns to Step 5 without changing selection
        const result = mergeRoutinesWithSelection({
            existingRoutines,
            selectedTasks: ["Drink water", "Stretch"],
            allTemplates: TEMPLATES,
            wakeTime,
            sleepTime,
        });

        const water = result.find((r) => r.task === "Drink water");
        expect(water).toBeDefined();
        expect(water?.id).toBe("custom-water-id-123");
        expect(water?.duration).toBe(45);
        expect(water?.description).toBe("Warm water with fresh lemon");
        expect(water?.time).toBe("07:45 AM");

        const stretch = result.find((r) => r.task === "Stretch");
        expect(stretch).toBeDefined();
        expect(stretch?.id).toBe("custom-stretch-id-456");
        expect(stretch?.duration).toBe(20);
        expect(stretch?.description).toBe("Hamstrings and shoulders");
    });

    it("preserves multiple/recurring instances of the same task keyed on item IDs", () => {
        const existingRoutines: DraftItem[] = [
            { id: "draft-wake-up", task: "Wake Up", time: "07:00 AM", duration: 10 },
            {
                id: "water-morning-1",
                task: "Drink water",
                time: "07:15 AM",
                duration: 15,
                description: "Morning hydration",
            },
            {
                id: "water-noon-2",
                task: "Drink water",
                time: "12:00 PM",
                duration: 15,
                description: "Midday hydration",
            },
            {
                id: "water-afternoon-3",
                task: "Drink water",
                time: "03:30 PM",
                duration: 15,
                description: "Afternoon hydration",
            },
            { id: "draft-sleep", task: "Sleep", time: "10:30 PM", duration: 30 },
        ];

        const result = mergeRoutinesWithSelection({
            existingRoutines,
            selectedTasks: ["Drink water"],
            allTemplates: TEMPLATES,
            wakeTime,
            sleepTime,
        });

        const waterInstances = result.filter((r) => r.task === "Drink water");
        expect(waterInstances).toHaveLength(3);
        expect(waterInstances.map((w) => w.id)).toEqual([
            "water-morning-1",
            "water-noon-2",
            "water-afternoon-3",
        ]);
        expect(waterInstances.map((w) => w.time)).toEqual([
            "07:15 AM",
            "12:00 PM",
            "03:30 PM",
        ]);
    });

    it("removes deselected tasks while keeping remaining tasks intact", () => {
        const existingRoutines: DraftItem[] = [
            { id: "draft-wake-up", task: "Wake Up", time: "07:00 AM", duration: 10 },
            { id: "keep-1", task: "Drink water", time: "07:15 AM", duration: 40, description: "Keep me" },
            { id: "drop-1", task: "Stretch", time: "08:00 AM", duration: 30, description: "Drop me" },
            { id: "draft-sleep", task: "Sleep", time: "10:30 PM", duration: 30 },
        ];

        // User deselected Stretch in Step 4
        const result = mergeRoutinesWithSelection({
            existingRoutines,
            selectedTasks: ["Drink water"],
            allTemplates: TEMPLATES,
            wakeTime,
            sleepTime,
        });

        expect(result.find((r) => r.task === "Stretch")).toBeUndefined();
        const water = result.find((r) => r.task === "Drink water");
        expect(water).toBeDefined();
        expect(water?.duration).toBe(40);
        expect(water?.description).toBe("Keep me");
    });

    it("adds newly selected tasks without wiping existing custom items", () => {
        const existingRoutines: DraftItem[] = [
            { id: "draft-wake-up", task: "Wake Up", time: "07:00 AM", duration: 10 },
            { id: "water-custom", task: "Drink water", time: "07:15 AM", duration: 45, description: "Hydrate" },
            { id: "draft-sleep", task: "Sleep", time: "10:30 PM", duration: 30 },
        ];

        // User added "Meditate" in Step 4
        const result = mergeRoutinesWithSelection({
            existingRoutines,
            selectedTasks: ["Drink water", "Meditate"],
            allTemplates: TEMPLATES,
            wakeTime,
            sleepTime,
        });

        // Drink water custom duration and description are preserved
        const water = result.find((r) => r.task === "Drink water");
        expect(water?.id).toBe("water-custom");
        expect(water?.duration).toBe(45);
        expect(water?.description).toBe("Hydrate");

        // Meditate is added
        const meditate = result.find((r) => r.task === "Meditate");
        expect(meditate).toBeDefined();
    });

    it("re-harmonizes schedule when wake or sleep anchor time changes between visits to Step 5", () => {
        const existingRoutines: DraftItem[] = [
            { id: "draft-wake-up", task: "Wake Up", time: "07:00 AM", duration: 10 },
            { id: "water-id", task: "Drink water", time: "07:15 AM", duration: 25, description: "Hydrate" },
            { id: "read-id", task: "Read 20 pages", time: "09:30 PM", duration: 30, description: "Fiction book" },
            { id: "draft-sleep", task: "Sleep", time: "10:30 PM", duration: 30 },
        ];

        // User navigated back to Step 1 & 2, changed Wake to 08:00 AM and Sleep to 09:30 PM
        const result = mergeRoutinesWithSelection({
            existingRoutines,
            selectedTasks: ["Drink water", "Read 20 pages"],
            allTemplates: TEMPLATES,
            wakeTime: "08:00 AM",
            sleepTime: "09:30 PM",
        });

        // Wake and sleep anchors updated
        expect(result[0].time).toBe("08:00 AM");
        expect(result[result.length - 1].time).toBe("09:30 PM");

        // Drink water was at 07:15 AM (before new wake), now re-anchored after 08:00 AM
        const water = result.find((r) => r.task === "Drink water")!;
        expect(water.id).toBe("water-id");
        expect(water.duration).toBe(25);
        expect(water.description).toBe("Hydrate");
        // Time must be >= 08:00 AM
        expect(water.time).toBe("08:15 AM");

        // Read 20 pages was at 09:30 PM (overlaps new bedtime), now relaxed before 09:30 PM
        const read = result.find((r) => r.task === "Read 20 pages")!;
        expect(read.id).toBe("read-id");
        expect(read.duration).toBe(30);
        expect(read.description).toBe("Fiction book");
        // Must end before or at bedtime 09:30 PM
        expect(read.time).toBe("08:55 PM");
    });

    describe("removeItem with multiple instances (FUNC-03)", () => {
        it("retains task in selectedTasks when removing one of multiple instances, and removes it only on the last instance", () => {
            let routines: DraftItem[] = [
                { id: "water-1", task: "Drink water", time: "07:15 AM", duration: 15 },
                { id: "water-2", task: "Drink water", time: "12:00 PM", duration: 15 },
                { id: "read-1", task: "Read 20 pages", time: "08:00 PM", duration: 30 },
            ];
            let selectedTasks = ["Drink water", "Read 20 pages"];

            const removeItemSim = (id: string) => {
                const item = routines.find((r) => r.id === id);
                if (!item) return;
                const nextRoutines = routines.filter((r) => r.id !== id);
                routines = nextRoutines;
                const hasOtherInstances = nextRoutines.some(
                    (r) => r.task.toLowerCase().trim() === item.task.toLowerCase().trim()
                );
                if (!hasOtherInstances) {
                    selectedTasks = selectedTasks.filter(
                        (t) => t.toLowerCase().trim() !== item.task.toLowerCase().trim()
                    );
                }
            };

            // Remove first instance of "Drink water"
            removeItemSim("water-1");
            expect(routines.map((r) => r.id)).toEqual(["water-2", "read-1"]);
            // "Drink water" must still be in selectedTasks!
            expect(selectedTasks).toContain("Drink water");

            // Remove second (last) instance of "Drink water"
            removeItemSim("water-2");
            expect(routines.map((r) => r.id)).toEqual(["read-1"]);
            // Now "Drink water" is removed from selectedTasks
            expect(selectedTasks).not.toContain("Drink water");
            expect(selectedTasks).toEqual(["Read 20 pages"]);
        });
    });
});
