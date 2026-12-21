import {
    buildDayCanvasSlots,
    computeDurationBetween,
    formatLongDuration,
} from "../components/setup/dayCanvasUtils";
import { parseRoutineDescription } from "../utils/routineParser";

describe("Day Canvas utilities", () => {
    it("builds chronological slots with natural free-time gaps and midnight-crossing sleep", () => {
        const blocks = [
            {
                id: "b1",
                task: "Work",
                time: "09:00 AM",
                duration: 540,
                imageKey: "deep_work",
                description: "",
                isMajor: true,
            },
            {
                id: "b2",
                task: "Gym",
                time: "08:00 PM",
                duration: 150,
                imageKey: "gym",
                description: "",
                isMajor: true,
            },
            {
                id: "b3",
                task: "Dinner",
                time: "10:30 PM",
                duration: 30,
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

        expect(totalWakingMinutes).toBe(15 * 60 + 15);
        expect(scheduledMinutes).toBe(540 + 150 + 30);
        expect(freeMinutes).toBe(totalWakingMinutes - scheduledMinutes);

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
