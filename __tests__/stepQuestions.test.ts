import { buildTasksFromAnswers, DEFAULT_QUIZ_ANSWERS } from "../components/setup/stepQuestionsData";
import { TEMPLATES } from "../components/setup/stepPick/templates";

describe("StepQuestions quiz task generation", () => {
    it("returns empty array when no options are selected", () => {
        expect(buildTasksFromAnswers(DEFAULT_QUIZ_ANSWERS)).toEqual([]);
    });

    it("generates deduplicated tasks that all exist in TEMPLATES", () => {
        const allTemplateNames = new Set(TEMPLATES.map((t) => t.task.toLowerCase()));

        const tasks = buildTasksFromAnswers({
            focus: "work",
            morning: "energized",
            meals: "meals_water",
            unwind: ["light_move", "wind_down"],
        });

        // "Drink water" appears in both morning & meals, "Stretch" in morning & light_move
        expect(tasks.filter((t) => t === "Drink water")).toHaveLength(1);
        expect(tasks.filter((t) => t === "Stretch")).toHaveLength(1);

        for (const task of tasks) {
            expect(allTemplateNames.has(task.toLowerCase())).toBe(true);
        }
    });

    it("handles study + mindful + skip meals + workout", () => {
        const tasks = buildTasksFromAnswers({
            focus: "study",
            morning: "mindful",
            meals: "skip",
            unwind: ["workout"],
        });

        expect(tasks).toEqual([
            "Drink water",
            "Meditate",
            "Affirmations",
            "Study",
            "Read 20 pages",
            "Deep work block",
            "Strength training",
        ]);
    });
});
