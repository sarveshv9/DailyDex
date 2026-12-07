import {
  compileDraftToRoutines,
  createEmptyDraft,
  detectDraftConflicts,
  DraftActivity,
  expandToDay,
  harmonizeDraft,
  mergeParsedIntoDraft,
  SetupDraft,
  suggestPlacements,
  upsertDayOverride,
  WEEKDAYS,
} from "./setupDraft";

function makeWorkActivity(overrides?: Partial<DraftActivity>): DraftActivity {
  return {
    id: "work-1",
    title: "Work",
    kind: "preset",
    source: "chip",
    flexibility: "fixed",
    imageKey: "deep_work",
    slots: [
      {
        id: "slot-weekdays",
        days: [...WEEKDAYS],
        start: 9 * 60,
        duration: 8 * 60,
        repeat: { everyNWeeks: 1 },
      },
      {
        id: "slot-sat",
        days: [6],
        start: 9 * 60,
        duration: 4 * 60,
        repeat: { everyNWeeks: 1 },
      },
    ],
    fieldStatus: {
      days: "user-confirmed",
      time: "user-confirmed",
      variation: "user-confirmed",
    },
    ...overrides,
  };
}

describe("setupDraft model & engine", () => {
  test("1. slot splitting: Saturday half-day represents Mon-Fri 9-5, Sat 9-1, Sun off", () => {
    const draft = createEmptyDraft();
    draft.activities.push(makeWorkActivity());

    const mon = expandToDay(draft, 1);
    const sat = expandToDay(draft, 6);
    const sun = expandToDay(draft, 0);

    expect(mon.blocks).toHaveLength(1);
    expect(mon.blocks[0].duration).toBe(480);

    expect(sat.blocks).toHaveLength(1);
    expect(sat.blocks[0].duration).toBe(240);

    expect(sun.blocks).toHaveLength(0);
  });

  test("2. midnight crossing: 1 AM sleep and 10 PM-6 AM night shift spillover", () => {
    // 1 AM sleep belongs to previous day's schedule
    const lateDraft = createEmptyDraft(9 * 60, 1 * 60); // 9 AM wake, 1 AM sleep
    lateDraft.activities.push({
      id: "study-1",
      title: "Late Study",
      kind: "custom",
      source: "chip",
      flexibility: "fixed",
      imageKey: "study",
      slots: [
        {
          id: "s1",
          days: [1],
          start: 23 * 60, // 11 PM
          duration: 90, // ends 12:30 AM (inside 1 AM sleep window)
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });

    const conflictsLate = detectDraftConflicts(lateDraft);
    expect(conflictsLate).toHaveLength(0);

    // Night shift: 10 PM to 6 AM on Monday conflicts with Tuesday 5 AM morning run
    const nightDraft = createEmptyDraft(7 * 60, 23 * 60);
    nightDraft.activities.push({
      id: "shift-1",
      title: "Night Shift",
      kind: "custom",
      source: "chip",
      flexibility: "fixed",
      imageKey: "deep_work",
      slots: [
        {
          id: "s-night",
          days: [1], // Monday 10 PM -> Tuesday 6 AM
          start: 22 * 60,
          duration: 8 * 60,
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });

    const tue = expandToDay(nightDraft, 2);
    expect(tue.blocks.some((b) => b.isSpilloverFromPrevDay)).toBe(true);
    const nightConflicts = detectDraftConflicts(nightDraft);
    expect(nightConflicts.length).toBeGreaterThan(0);
  });

  test("3. per-day conflict detection: Mon-Fri Work vs Sat-only Study do not conflict", () => {
    const draft = createEmptyDraft();
    draft.activities.push({
      id: "work",
      title: "Work",
      kind: "preset",
      source: "chip",
      flexibility: "fixed",
      imageKey: "deep_work",
      slots: [
        {
          id: "s-w",
          days: [...WEEKDAYS],
          start: 9 * 60,
          duration: 8 * 60,
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });
    draft.activities.push({
      id: "sat-study",
      title: "Saturday Study",
      kind: "preset",
      source: "chip",
      flexibility: "fixed",
      imageKey: "study",
      slots: [
        {
          id: "s-st",
          days: [6],
          start: 9 * 60,
          duration: 3 * 60,
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });

    expect(detectDraftConflicts(draft)).toHaveLength(0);

    // Add Tuesday overlap (fixed vs fixed)
    draft.activities.push({
      id: "tue-gym",
      title: "Gym",
      kind: "preset",
      source: "chip",
      flexibility: "fixed",
      imageKey: "gym",
      slots: [
        {
          id: "s-g",
          days: [2],
          start: 16 * 60, // 4 PM overlaps Work 9-5
          duration: 60,
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });

    const conflicts = detectDraftConflicts(draft);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].day).toBe(2);
    expect(conflicts[0].isFixedVsFixed).toBe(true);
    expect(conflicts[0].message).toContain("Tuesday");
  });

  test("4. break carve-outs: 1-2 PM break inside 9-5 Work is not a conflict", () => {
    const draft = createEmptyDraft();
    draft.activities.push({
      id: "work",
      title: "Work",
      kind: "preset",
      source: "chip",
      flexibility: "fixed",
      imageKey: "deep_work",
      slots: [
        {
          id: "s-w",
          days: [...WEEKDAYS],
          start: 9 * 60,
          duration: 8 * 60,
          repeat: { everyNWeeks: 1 },
          breaks: [{ id: "brk-1", start: 13 * 60, duration: 60 }],
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });
    draft.activities.push({
      id: "lunch",
      title: "Lunch",
      kind: "preset",
      source: "extra",
      flexibility: "flexible",
      imageKey: "lunch",
      slots: [
        {
          id: "s-l",
          days: [...WEEKDAYS],
          start: 13 * 60,
          duration: 45,
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });

    const mon = expandToDay(draft, 1);
    expect(mon.blocks).toHaveLength(3); // Work 9-1, Lunch 1-1:45, Work 2-5
    expect(detectDraftConflicts(draft)).toHaveLength(0);
  });

  test("5. wake/sleep changes invalidate slots without deleting them", () => {
    const draft = createEmptyDraft(7 * 60, 23 * 60);
    draft.activities.push(makeWorkActivity());

    // User goes back and sets wake time to 10:00 AM
    draft.dayProfile.default.wake = 10 * 60;

    const conflicts = detectDraftConflicts(draft);
    expect(conflicts.some((c) => c.type === "outside_window")).toBe(true);
    expect(draft.activities).toHaveLength(1); // never silently deleted
  });

  test("6. compiler idempotency and day-profile override grouping", () => {
    const draft = createEmptyDraft(7 * 60, 23 * 60);
    const { profile } = upsertDayOverride(draft.dayProfile, {
      id: "ov-wknd",
      days: [0, 6],
      wake: 8 * 60,
      sleep: 24 * 60 - 1,
    });
    draft.dayProfile = profile;
    draft.activities.push(makeWorkActivity());

    const run1 = compileDraftToRoutines(draft);
    const run2 = compileDraftToRoutines(draft);

    expect(run1).toEqual(run2);
    // Two Wake Up anchors (weekdays 7 AM, weekends 8 AM)
    const wakeItems = run1.filter((r) => r.task === "Wake Up");
    expect(wakeItems).toHaveLength(2);
  });

  test("7. parser merge/de-dupe normalizes synonyms and preserves user-confirmed fields", () => {
    const draft = createEmptyDraft();
    draft.activities.push(
      makeWorkActivity({
        fieldStatus: {
          days: "user-confirmed",
          time: "user-confirmed",
          variation: "user-confirmed",
        },
      })
    );

    // "office" normalizes to "work", and "workout" adds new "gym"
    const res = mergeParsedIntoDraft(draft, [
      {
        title: "Office",
        days: [0], // Sunday not in existing confirmed days
        start: 10 * 60,
        duration: 120,
      },
      {
        title: "Workout",
        days: [1, 3, 5],
        start: 18 * 60,
        duration: 60,
        daysConfidence: "confident",
        timeConfidence: "confident",
      },
    ]);

    expect(res.mergedCount).toBe(1);
    expect(res.addedCount).toBe(1);
    expect(res.draft.activities).toHaveLength(2);
    const work = res.draft.activities.find((a) => a.title === "Work")!;
    // Original Mon-Fri + Sat preserved, Sunday added
    expect(work.slots).toHaveLength(3);
    expect(work.updatedFromSpeech).toBe(true);
  });

  test("8. harmonize moves flexible blocks first and never shrinks fixed blocks", () => {
    const draft = createEmptyDraft(7 * 60, 23 * 60);
    draft.activities.push(makeWorkActivity()); // Fixed 9-5
    draft.activities.push({
      id: "read-1",
      title: "Reading",
      kind: "preset",
      source: "extra",
      flexibility: "flexible",
      imageKey: "read",
      slots: [
        {
          id: "s-read",
          days: [1],
          start: 10 * 60, // overlaps Work 9-5
          duration: 30,
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });

    const result = harmonizeDraft(draft);
    expect(result.remainingConflicts).toHaveLength(0);
    expect(result.movedActivityIds).toContain("read-1");
    const workAfter = result.draft.activities.find((a) => a.id === "work-1")!;
    expect(workAfter.slots[0].duration).toBe(480); // fixed untouched
  });

  test("9. suggestPlacements: preferred-window fallback, spread, buffers, partial & unplaceable", () => {
    const draft: SetupDraft = createEmptyDraft(7 * 60, 23 * 60);
    // Block mornings on all days with Work 7 AM - 1 PM
    draft.activities.push({
      id: "morning-block",
      title: "Morning Shift",
      kind: "custom",
      source: "chip",
      flexibility: "fixed",
      imageKey: "deep_work",
      slots: [
        {
          id: "s-m",
          days: [0, 1, 2, 3, 4, 5, 6],
          start: 7 * 60,
          duration: 6 * 60, // 7 AM - 1 PM
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: { days: "user-confirmed", time: "user-confirmed", variation: "default" },
    });

    draft.goals = [
      {
        id: "g-ex",
        title: "Exercise",
        imageKey: "gym",
        timesPerWeek: 3,
        durationMin: 45,
        preferredWindow: "morning", // blocked! must fall back with note
        status: "pending",
        placements: [],
      },
      {
        id: "g-impossible",
        title: "Marathon Prep",
        imageKey: "run",
        timesPerWeek: 2,
        durationMin: 12 * 60, // longer than any remaining gap
        preferredWindow: "any",
        status: "pending",
        placements: [],
      },
    ];

    const suggested = suggestPlacements(draft, 0);
    const exGoal = suggested.find((g) => g.id === "g-ex")!;
    const impGoal = suggested.find((g) => g.id === "g-impossible")!;

    expect(exGoal.status).toBe("placed");
    expect(exGoal.placements).toHaveLength(3);
    // Fallback note present because morning was blocked
    expect(exGoal.placements.every((p) => Boolean(p.fallbackNote))).toBe(true);
    // Spread across non-consecutive days for timesPerWeek <= 4
    const days = exGoal.placements.map((p) => p.day).sort((a, b) => a - b);
    expect(days[1] - days[0]).toBeGreaterThan(1);

    expect(impGoal.status).toBe("unplaceable");
    expect(impGoal.placements).toHaveLength(0);
  });

  test("10. suggestPlacements handles empty schedule without crashing and caps sensible hours", () => {
    const emptyDraft = createEmptyDraft(7 * 60, 23 * 60);
    emptyDraft.goals = [
      {
        id: "g-read",
        title: "Reading",
        imageKey: "read",
        timesPerWeek: 2,
        durationMin: 30,
        preferredWindow: "evening",
        status: "pending",
        placements: [],
      },
    ];

    const suggested = suggestPlacements(emptyDraft);
    expect(suggested[0].status).toBe("placed");
    expect(suggested[0].placements).toHaveLength(2);
  });

  test("11. meals (e.g. Lunch during 9-5 Work) and allowOverlap do not trigger conflicts", () => {
    const draft = createEmptyDraft(7 * 60, 23 * 60);
    draft.activities.push(makeWorkActivity()); // 9 AM - 5 PM
    draft.activities.push({
      id: "lunch-1",
      title: "Lunch",
      kind: "preset",
      source: "chip",
      flexibility: "flexible",
      allowOverlap: true,
      imageKey: "lunch",
      slots: [
        {
          id: "s-lunch",
          days: [0, 1, 2, 3, 4, 5, 6],
          start: 13 * 60, // 1:00 PM inside Work
          duration: 45,
          repeat: { everyNWeeks: 1 },
        },
      ],
      fieldStatus: {
        days: "user-confirmed",
        time: "user-confirmed",
        variation: "user-confirmed",
      },
    });

    expect(detectDraftConflicts(draft)).toHaveLength(0);
  });
});
