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
    computeRoutineConflicts,
    computeScheduleOverflow,
    formatMinutesToTime,
    formatOverflowMessage,
    harmonizeRoutines,
    parseToMinutes,
} from "../app/setup";

describe("Schedule Harmonize & Overlap Resolution Logic", () => {
    describe("Time conversion helpers", () => {
        it("converts time string to raw minutes from midnight", () => {
            expect(parseToMinutes("12:00 AM")).toBe(0);
            expect(parseToMinutes("07:00 AM")).toBe(420);
            expect(parseToMinutes("12:57 PM")).toBe(777);
            expect(parseToMinutes("01:00 PM")).toBe(780);
            expect(parseToMinutes("05:00 PM")).toBe(1020);
            expect(parseToMinutes("07:00 PM")).toBe(1140);
            expect(parseToMinutes("10:30 PM")).toBe(1350);
        });

        it("converts raw minutes back to 12-hour formatted time string", () => {
            expect(formatMinutesToTime(0)).toBe("12:00 AM");
            expect(formatMinutesToTime(420)).toBe("07:00 AM");
            expect(formatMinutesToTime(777)).toBe("12:57 PM");
            expect(formatMinutesToTime(780)).toBe("01:00 PM");
            expect(formatMinutesToTime(1020)).toBe("05:00 PM");
            expect(formatMinutesToTime(1140)).toBe("07:00 PM");
            expect(formatMinutesToTime(1350)).toBe("10:30 PM");
        });
    });

    describe("User scenario: Lunch (01:00 PM) and misplaced Dinner (12:57 PM)", () => {
        const wakeTime = "07:00 AM";
        const sleepTime = "10:30 PM";

        const brokenRoutines: DraftItem[] = [
            { id: "1", task: "Wake Up", time: "07:00 AM", duration: 10 },
            { id: "2", task: "Lunch", time: "01:00 PM", duration: 30 },
            { id: "3", task: "Phone-free focus", time: "02:00 PM", duration: 30 },
            { id: "4", task: "Review to-dos", time: "05:00 PM", duration: 10 },
            { id: "5", task: "Walk", time: "05:00 PM", duration: 20 },
            { id: "6", task: "10k steps", time: "07:05 PM", duration: 45 },
            { id: "7", task: "Dinner", time: "12:57 PM", duration: 40 },
            { id: "8", task: "Sleep", time: "10:30 PM", duration: 30 },
        ];

        it("detects conflicts in the broken schedule", () => {
            const conflicts = computeRoutineConflicts(brokenRoutines, wakeTime, sleepTime);

            // Dinner (12:57 PM, 40m) overlaps with Lunch (01:00 PM)
            expect(conflicts["7"]).toBeDefined();
            expect(conflicts["7"].type).toBe("overlap");
            expect(conflicts["2"]).toBeDefined();
            expect(conflicts["2"].type).toBe("overlap");

            // Review to-dos and Walk both at 05:00 PM
            expect(conflicts["4"]).toBeDefined();
            expect(conflicts["4"].type).toBe("overlap");
            expect(conflicts["5"]).toBeDefined();
            expect(conflicts["5"].type).toBe("overlap");
        });

        it("harmonizeRoutines fixes Dinner back to evening and staggers all overlaps", () => {
            const harmonized = harmonizeRoutines(brokenRoutines, wakeTime, sleepTime);

            // 1. Wake Up stays at wakeTime
            const wake = harmonized.find((r) => r.task === "Wake Up");
            expect(wake?.time).toBe("07:00 AM");

            // 2. Lunch stays in its natural afternoon slot
            const lunch = harmonized.find((r) => r.task === "Lunch");
            expect(lunch?.time).toBe("01:00 PM");

            // 3. Phone-free focus stays at 02:00 PM
            const focus = harmonized.find((r) => r.task === "Phone-free focus");
            expect(focus?.time).toBe("02:00 PM");

            // 4. Review to-dos at 05:00 PM (10m) -> Walk staggers to 05:15 PM
            const review = harmonized.find((r) => r.task === "Review to-dos");
            const walk = harmonized.find((r) => r.task === "Walk");
            expect(review?.time).toBe("05:00 PM");
            expect(walk?.time).toBe("05:15 PM");

            // 5. Dinner is reset from midday to 07:00 PM (40m)
            const dinner = harmonized.find((r) => r.task === "Dinner");
            expect(dinner?.time).toBe("07:00 PM");

            // 6. 10k steps (starts after dinner finishes at 07:40 PM + 5m = 07:45 PM)
            const steps = harmonized.find((r) => r.task === "10k steps");
            expect(steps?.time).toBe("07:45 PM");

            // 7. Sleep stays at sleepTime
            const sleep = harmonized.find((r) => r.task === "Sleep");
            expect(sleep?.time).toBe("10:30 PM");

            // 8. Result has ZERO conflicts!
            const newConflicts = computeRoutineConflicts(harmonized, wakeTime, sleepTime);
            expect(Object.keys(newConflicts)).toHaveLength(0);
        });
    });

    describe("User scenario 2: Run and Strength training overlapping at 10:00 PM before 10:30 PM sleep", () => {
        const wakeTime = "07:00 AM";
        const sleepTime = "10:30 PM";

        const eveningOverbooked: DraftItem[] = [
            { id: "w", task: "Wake Up", time: "07:00 AM", duration: 10 },
            { id: "1", task: "Wind-down routine", time: "09:15 PM", duration: 15 },
            { id: "2", task: "Screen Off", time: "09:35 PM", duration: 10 },
            { id: "3", task: "Run", time: "10:00 PM", duration: 30 },
            { id: "4", task: "Strength training", time: "10:00 PM", duration: 30 },
            { id: "s", task: "Sleep", time: "10:30 PM", duration: 30 },
        ];

        it("detects overlap between Run and Strength training", () => {
            const conflicts = computeRoutineConflicts(eveningOverbooked, wakeTime, sleepTime);
            expect(conflicts["3"]).toBeDefined();
            expect(conflicts["3"].type).toBe("overlap");
            expect(conflicts["4"]).toBeDefined();
            expect(conflicts["4"].type).toBe("overlap");
        });

        it("harmonizeRoutines relaxes evening habits backwards so all fit cleanly before Sleep with zero overlaps", () => {
            const harmonized = harmonizeRoutines(eveningOverbooked, wakeTime, sleepTime);

            const run = harmonized.find((r) => r.task === "Run")!;
            const strength = harmonized.find((r) => r.task === "Strength training")!;
            const sleep = harmonized.find((r) => r.task === "Sleep")!;

            expect(run.time).not.toBe(strength.time);
            expect(sleep.time).toBe("10:30 PM");

            const conflicts = computeRoutineConflicts(harmonized, wakeTime, sleepTime);
            expect(Object.keys(conflicts)).toHaveLength(0);
        });
    });

    describe("Overnight sleep window handling", () => {
        const wakeTime = "06:30 AM";
        const sleepTime = "12:30 AM"; // Sleep past midnight

        it("correctly identifies waking hours vs sleep window when sleep is past midnight", () => {
            const routines: DraftItem[] = [
                { id: "1", task: "Wake Up", time: "06:30 AM", duration: 10 },
                { id: "2", task: "Night owl read", time: "01:00 AM", duration: 20 },
                { id: "3", task: "Sleep", time: "12:30 AM", duration: 30 },
            ];

            const conflicts = computeRoutineConflicts(routines, wakeTime, sleepTime);
            expect(conflicts["2"]).toBeDefined();
            expect(conflicts["2"].type).toBe("outside_waking_hours");
            expect(conflicts["2"].message).toBe("Past bedtime");
        });
    });

    describe("Schedule overflow detection & messaging", () => {
        it("returns no overflow when total duration + breathers easily fits in waking window", () => {
            const wakeTime = "07:00 AM";
            const sleepTime = "10:30 PM"; // 15h 30m = 930m
            const routines: DraftItem[] = [
                { id: "w", task: "Wake Up", time: "07:00 AM", duration: 10 },
                { id: "1", task: "Morning Stretch", time: "07:15 AM", duration: 15 },
                { id: "2", task: "Breakfast", time: "08:00 AM", duration: 30 },
                { id: "3", task: "Deep Work", time: "09:00 AM", duration: 60 },
                { id: "s", task: "Sleep", time: "10:30 PM", duration: 30 },
            ];

            const overflow = computeScheduleOverflow(routines, wakeTime, sleepTime);
            expect(overflow.isOverflowing).toBe(false);
            expect(overflow.overflowMinutes).toBe(0);
            expect(overflow.totalWakingMinutes).toBe(930);
            // 10 + (15 + 30 + 60) + 3*5 = 130
            expect(overflow.totalRequiredMinutes).toBe(130);
        });

        it("detects exact overflow and generates helpful user message when activities exceed day", () => {
            const wakeTime = "08:00 AM";
            const sleepTime = "10:00 AM"; // 2 hours = 120m
            const overbooked: DraftItem[] = [
                { id: "w", task: "Wake Up", time: "08:00 AM", duration: 10 },
                { id: "1", task: "Deep Work", time: "08:15 AM", duration: 60 },
                { id: "2", task: "Gym", time: "09:00 AM", duration: 45 },
                { id: "3", task: "Breakfast", time: "09:30 AM", duration: 30 },
                { id: "s", task: "Sleep", time: "10:00 AM", duration: 30 },
            ];

            // Required: 10 (wake) + (60 + 45 + 30) + (3 * 5 breathers) = 160 min.
            // Waking window: 120 min.
            // Overflow: 160 - 120 = 40 min.
            const overflow = computeScheduleOverflow(overbooked, wakeTime, sleepTime);
            expect(overflow.isOverflowing).toBe(true);
            expect(overflow.overflowMinutes).toBe(40);
            expect(overflow.totalWakingMinutes).toBe(120);
            expect(overflow.totalRequiredMinutes).toBe(160);

            const message = formatOverflowMessage(overflow.overflowMinutes);
            expect(message).toBe(
                "Schedule exceeds waking window by 40 min. Shorten task durations or remove an activity to fit your day."
            );
        });

        it("attaches non-enumerable overflowMinutes to computeRoutineConflicts and harmonizeRoutines", () => {
            const wakeTime = "08:00 AM";
            const sleepTime = "10:00 AM"; // 120m
            const overbooked: DraftItem[] = [
                { id: "w", task: "Wake Up", time: "08:00 AM", duration: 10 },
                { id: "1", task: "Deep Work", time: "08:15 AM", duration: 60 },
                { id: "2", task: "Gym", time: "09:00 AM", duration: 45 },
                { id: "3", task: "Breakfast", time: "09:30 AM", duration: 30 },
                { id: "s", task: "Sleep", time: "10:00 AM", duration: 30 },
            ];

            const conflicts = computeRoutineConflicts(overbooked, wakeTime, sleepTime);
            expect((conflicts as any).overflowMinutes).toBe(40);
            // Must not pollute Object.keys with non-item metadata
            for (const key of Object.keys(conflicts)) {
                expect(["w", "1", "2", "3", "s"]).toContain(key);
            }

            const harmonized = harmonizeRoutines(overbooked, wakeTime, sleepTime);
            expect((harmonized as any).overflowMinutes).toBe(40);
        });
    });
});
