import { formatDurationLabel, parseRoutineDescription } from "../utils/routineParser";

describe("parseRoutineDescription", () => {
    it("parses user's exact WFH + Gym + Dinner routine anchored to 08:45 AM wake and 12:00 AM sleep", () => {
        const blocks = parseRoutineDescription(
            "wfh 9 to 6, gym 8 to 10.30, dinner after gym",
            "08:45 AM",
            "12:00 AM"
        );

        expect(blocks).toHaveLength(3);

        expect(blocks[0]).toMatchObject({
            task: "WFH",
            time: "09:00 AM",
            duration: 540, // 9 hours
            imageKey: "deep_work",
        });

        expect(blocks[1]).toMatchObject({
            task: "Gym",
            time: "08:00 PM",
            duration: 150, // 2h 30m
            imageKey: "gym",
        });

        expect(blocks[2]).toMatchObject({
            task: "Dinner",
            time: "10:30 PM",
            duration: 30,
            imageKey: "dinner",
        });
    });

    it("handles full sentence with 'come back by 10.30', 'have dinner', and wake/sleep mentions", () => {
        const blocks = parseRoutineDescription(
            "wake up at 8.45, wfh from 9 to 6, go to gym at 8, come back by 10.30, have dinner, sleep around 12",
            "08:45 AM",
            "12:00 AM"
        );

        expect(blocks).toHaveLength(3);
        expect(blocks[0]).toMatchObject({ task: "WFH", time: "09:00 AM", duration: 540 });
        expect(blocks[1]).toMatchObject({ task: "Gym", time: "08:00 PM", duration: 150 });
        expect(blocks[2]).toMatchObject({ task: "Dinner", time: "10:30 PM", duration: 30 });
    });

    it("formats durations cleanly for minutes and multi-hour blocks", () => {
        expect(formatDurationLabel(30)).toBe("30 min");
        expect(formatDurationLabel(60)).toBe("1h");
        expect(formatDurationLabel(150)).toBe("2h 30m");
        expect(formatDurationLabel(540)).toBe("9h");
    });

    it("extracts explicit durations, noon/midnight, and time-of-day hints", () => {
        const blocks = parseRoutineDescription(
            "meditate at 8:30 for 20 mins, lunch at noon for 45 minutes, gym in the evening for 1h 30m, read for 30 mins before bed",
            "08:00 AM",
            "11:30 PM"
        );

        expect(blocks).toHaveLength(4);

        expect(blocks[0]).toMatchObject({
            task: "Meditate",
            time: "08:30 AM",
            duration: 20,
            timeSuggested: false,
            durationSuggested: false,
        });

        expect(blocks[1]).toMatchObject({
            task: "Lunch",
            time: "12:00 PM",
            duration: 45,
            timeSuggested: false,
            durationSuggested: false,
        });

        expect(blocks[2]).toMatchObject({
            task: "Gym",
            time: "06:00 PM",
            duration: 90,
            timeSuggested: true,
            durationSuggested: false,
        });

        expect(blocks[3]).toMatchObject({
            task: "Read",
            time: "10:45 PM",
            duration: 30,
            timeSuggested: true,
            durationSuggested: false,
        });
    });
});
