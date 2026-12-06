import {
    buildDayCanvasSlots,
    computeDurationBetween,
    formatLongDuration,
    MAJOR_ACTIVITY_SHORTCUTS,
    suggestDefaultRange,
} from "../components/setup/dayCanvasUtils";
import { parseRoutineDescription } from "../utils/routineParser";

describe("Day Canvas utilities", () => {
    it("builds chronological slots with natural free-time gaps and midnight-crossing sleep", () => {
        const blocks = [
            {
                id: "b1",
                task: "Work",
                time: "09:00 AM",
                duration: 540, // 9 hours -> 6:00 PM
                imageKey: "deep_work",
                description: "",
                isMajor: true,
            },
            {
                id: "b2",
                task: "Gym",
                time: "08:00 PM",
                duration: 150, // 2h 30m -> 10:30 PM
                imageKey: "gym",
                description: "",
                isMajor: true,
            },
            {
                id: "b3",
                task: "Dinner",
                time: "10:30 PM",
                duration: 30, // -> 11:00 PM
                imageKey: "dinner",
                description: "",
                isMajor: false,
            },
        ];

        const { slots, totalWakingMinutes, scheduledMinutes, freeMinutes } = buildDayCanvasSlots(
            blocks,
            "08:45 AM",
            "12:00 AM"
        );

        expect(totalWakingMinutes).toBe(15 * 60 + 15); // 8:45 AM to 12:00 AM = 15h 15m
        expect(scheduledMinutes).toBe(540 + 150 + 30);
        expect(freeMinutes).toBe(totalWakingMinutes - scheduledMinutes);

        // Expected sequence:
        // 1. Gap 8:45 AM - 9:00 AM (15m)
        // 2. Work 9:00 AM - 6:00 PM
        // 3. Gap 6:00 PM - 8:00 PM (2h)
        // 4. Gym 8:00 PM - 10:30 PM
        // 5. Dinner 10:30 PM - 11:00 PM
        // 6. Gap 11:00 PM - 12:00 AM (1h)
        expect(slots.map((s) => s.type)).toEqual([
            "gap",
            "activity",
            "gap",
            "activity",
            "activity",
            "gap",
        ]);

        const eveningGap = slots[2];
        expect(eveningGap.type).toBe("gap");
        if (eveningGap.type === "gap") {
            expect(eveningGap.startTime).toBe("06:00 PM");
            expect(eveningGap.endTime).toBe("08:00 PM");
            expect(eveningGap.duration).toBe(120);
        }
    });

    it("computes duration across midnight and formats long durations cleanly", () => {
        expect(computeDurationBetween("10:30 PM", "12:30 AM")).toBe(120);
        expect(formatLongDuration(540)).toBe("9 hours");
        expect(formatLongDuration(150)).toBe("2 hours 30 minutes");
        expect(formatLongDuration(30)).toBe("30 minutes");
    });

    it("suggests default ranges within waking hours", () => {
        const workShortcut = MAJOR_ACTIVITY_SHORTCUTS[0];
        const range = suggestDefaultRange(workShortcut, [], "08:00 AM", "11:00 PM");
        expect(range.startTime).toBe("09:00 AM");
        expect(range.endTime).toBe("05:00 PM");
    });

    it("marks suggested times/durations when omitted in natural language input", () => {
        const parsed = parseRoutineDescription(
            "work 9 to 6, have dinner",
            "08:45 AM",
            "12:00 AM"
        );
        expect(parsed).toHaveLength(2);
        expect(parsed[0].timeSuggested).toBe(false);
        expect(parsed[0].durationSuggested).toBe(false);
        expect(parsed[1].timeSuggested).toBe(true);
        expect(parsed[1].durationSuggested).toBe(true);
    });
});
