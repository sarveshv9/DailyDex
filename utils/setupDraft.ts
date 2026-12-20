import type { RoutineItem } from "../types/routine";
import { parseTime } from "./timeMath";

export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun .. 6 = Sat

export type FieldStatus =
  | "default"
  | "parsed-confident"
  | "parsed-uncertain"
  | "user-confirmed";

export type ActivityFlexibility = "fixed" | "flexible";
export type ActivitySource = "chip" | "parsed" | "extra" | "suggested" | "manual";
export type PreferredWindow = "morning" | "afternoon" | "evening" | "any";
export type GoalStatus = "pending" | "placed" | "partial" | "unplaceable";

export interface DayWakeSleep {
  wake: number; // 0..1439 local wall-clock minutes
  sleep: number; // 0..1439 local wall-clock minutes
}

export interface DayOverride {
  id: string;
  days: DayIndex[];
  wake: number;
  sleep: number;
}

export interface DayProfile {
  default: DayWakeSleep;
  overrides: DayOverride[];
}

export interface SlotBreak {
  id: string;
  start: number; // 0..1439
  duration: number; // minutes
}

export interface DraftSlot {
  id: string;
  days: DayIndex[]; // subset of 0..6, never empty
  start: number; // 0..1439, belongs to the day it STARTS on
  duration: number; // minutes (> 0, <= 1440)
  repeat: {
    everyNWeeks: 1 | 2 | 3 | 4;
    anchorWeek?: number;
  };
  breaks?: SlotBreak[];
}

export interface DraftActivity {
  id: string;
  title: string;
  kind: "preset" | "custom";
  source: ActivitySource;
  flexibility: ActivityFlexibility;
  allowOverlap?: boolean;
  imageKey: string;
  description?: string;
  slots: DraftSlot[];
  fieldStatus: {
    days: FieldStatus;
    time: FieldStatus;
    variation: FieldStatus;
  };
  updatedFromSpeech?: boolean;
  speechConflictNote?: string;
}

export interface DraftGoalPlacement {
  id: string;
  day: DayIndex;
  start: number; // minutes 0..1439
  duration: number;
  accepted: boolean;
  fallbackNote?: string;
}

export interface DraftGoal {
  id: string;
  title: string;
  imageKey: string;
  timesPerWeek: number; // 1..7
  durationMin: number;
  preferredWindow: PreferredWindow;
  status: GoalStatus;
  statusMessage?: string;
  placements: DraftGoalPlacement[];
}

export interface SetupDraft {
  dayProfile: DayProfile;
  activities: DraftActivity[];
  goals: DraftGoal[];
  currentStepId: string;
  removedCache: Record<string, DraftActivity>;
}

export interface ExpandedDayBlock {
  id: string;
  activityId: string;
  slotId: string;
  title: string;
  imageKey: string;
  description: string;
  flexibility: ActivityFlexibility;
  allowOverlap?: boolean;
  source: ActivitySource;
  day: DayIndex;
  start: number; // 0..1439
  duration: number;
  startOffset: number; // minutes since day's wake (can be >= wakingDuration if in sleep window)
  endOffset: number;
  isSpilloverFromPrevDay?: boolean;
  repeat: DraftSlot["repeat"];
}

export interface ExpandedDay {
  day: DayIndex;
  wake: number;
  sleep: number;
  wakingDuration: number;
  blocks: ExpandedDayBlock[];
}

export interface DraftConflict {
  id: string;
  day: DayIndex;
  type: "overlap" | "outside_window" | "crosses_sleep";
  blockAId: string;
  blockATitle: string;
  blockBId?: string;
  blockBTitle?: string;
  isFixedVsFixed: boolean;
  message: string;
}

export interface ParsedActivityInput {
  title: string;
  imageKey?: string;
  days?: DayIndex[];
  start?: number;
  duration?: number;
  daysConfidence?: "confident" | "uncertain";
  timeConfidence?: "confident" | "uncertain";
  variationConfidence?: "confident" | "uncertain";
  extraSlots?: {
    days: DayIndex[];
    start: number;
    duration: number;
  }[];
}

export const ALL_DAYS: DayIndex[] = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS: DayIndex[] = [1, 2, 3, 4, 5];
export const WEEKENDS: DayIndex[] = [6, 0];

export function minutesToTime12h(totalMinutes: number): string {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function timeStrToMinutes(timeStr: string): number {
  const parsed = parseTime(timeStr);
  if (!parsed.isValid) return 0;
  return parsed.hours * 60 + parsed.minutes;
}

export function createEmptyDraft(
  wakeMinutes = 7 * 60,
  sleepMinutes = 23 * 60
): SetupDraft {
  return {
    dayProfile: {
      default: { wake: wakeMinutes, sleep: sleepMinutes },
      overrides: [],
    },
    activities: [],
    goals: [],
    currentStepId: "welcome",
    removedCache: {},
  };
}

export function isMealTitle(title: string): boolean {
  const lower = title.toLowerCase().trim();
  return (
    lower.includes("meal") ||
    lower.includes("breakfast") ||
    lower.includes("lunch") ||
    lower.includes("dinner") ||
    lower.includes("snack")
  );
}

export function getDefaultFlexibility(title: string, source: ActivitySource): ActivityFlexibility {
  if (source === "extra" || source === "suggested") return "flexible";
  const lower = title.toLowerCase().trim();
  if (
    lower.includes("meal") ||
    lower.includes("lunch") ||
    lower.includes("dinner") ||
    lower.includes("breakfast") ||
    lower.includes("read") ||
    lower.includes("commute") ||
    lower.includes("meditat") ||
    lower.includes("journal") ||
    lower.includes("skincare") ||
    lower.includes("walk") ||
    lower.includes("personal")
  ) {
    return "flexible";
  }
  return "fixed";
}

export function getWakeSleepForDay(draft: SetupDraft, day: DayIndex): DayWakeSleep {
  const override = draft.dayProfile.overrides.find((o) => o.days.includes(day));
  return override
    ? { wake: override.wake, sleep: override.sleep }
    : { ...draft.dayProfile.default };
}

export function getWakingDuration(wake: number, sleep: number): number {
  const diff = (sleep - wake + 1440) % 1440;
  return diff === 0 ? 1440 : diff;
}

/**
 * Adds or updates a day-profile override, ensuring each day belongs to at most one override.
 * Returns any days that were moved from another override.
 */
export function upsertDayOverride(
  profile: DayProfile,
  override: DayOverride
): { profile: DayProfile; movedDays: DayIndex[] } {
  const movedDays: DayIndex[] = [];
  const cleanedOverrides: DayOverride[] = [];

  for (const existing of profile.overrides) {
    if (existing.id === override.id) continue;
    const overlap = existing.days.filter((d) => override.days.includes(d));
    if (overlap.length > 0) {
      movedDays.push(...overlap);
    }
    const remaining = existing.days.filter((d) => !override.days.includes(d));
    if (remaining.length > 0) {
      cleanedOverrides.push({ ...existing, days: remaining });
    }
  }

  if (override.days.length > 0) {
    cleanedOverrides.push(override);
  }

  return {
    profile: { ...profile, overrides: cleanedOverrides },
    movedDays: Array.from(new Set(movedDays)),
  };
}

/**
 * Splits a slot into contiguous segments around any breaks.
 */
export function splitSlotWithBreaks(
  slot: DraftSlot
): { start: number; duration: number; segIndex: number }[] {
  const breaks = (slot.breaks ?? [])
    .filter((b) => b.duration > 0)
    .map((b) => {
      const relStart = (b.start - slot.start + 1440) % 1440;
      return { relStart, relEnd: relStart + b.duration };
    })
    .filter((b) => b.relStart < slot.duration && b.relEnd > 0)
    .sort((a, b) => a.relStart - b.relStart);

  if (breaks.length === 0) {
    return [{ start: slot.start, duration: slot.duration, segIndex: 0 }];
  }

  const segments: { start: number; duration: number; segIndex: number }[] = [];
  let cursor = 0;
  let segIndex = 0;

  for (const br of breaks) {
    const bStart = Math.max(0, br.relStart);
    const bEnd = Math.min(slot.duration, br.relEnd);
    if (bStart > cursor) {
      segments.push({
        start: (slot.start + cursor) % 1440,
        duration: bStart - cursor,
        segIndex: segIndex++,
      });
    }
    cursor = Math.max(cursor, bEnd);
  }

  if (cursor < slot.duration) {
    segments.push({
      start: (slot.start + cursor) % 1440,
      duration: slot.duration - cursor,
      segIndex: segIndex++,
    });
  }

  return segments;
}

/**
 * Single source of truth: expands the draft into concrete blocks for a single weekday.
 * Handles day-profile overrides, break carve-outs, midnight-crossing slots, and
 * next-day early-morning spillover from overnight slots.
 */
export function expandToDay(draft: SetupDraft, day: DayIndex): ExpandedDay {
  const { wake, sleep } = getWakeSleepForDay(draft, day);
  const wakingDuration = getWakingDuration(wake, sleep);
  const prevDay = ((day + 6) % 7) as DayIndex;
  const blocks: ExpandedDayBlock[] = [];

  for (const act of draft.activities) {
    for (const slot of act.slots) {
      const segments = splitSlotWithBreaks(slot);

      // 1. Slots starting on `day`
      if (slot.days.includes(day)) {
        for (const seg of segments) {
          const startOffset = (seg.start - wake + 1440) % 1440;
          blocks.push({
            id: `${act.id}::${slot.id}::${seg.segIndex}::d${day}`,
            activityId: act.id,
            slotId: slot.id,
            title: act.title,
            imageKey: act.imageKey,
            description: act.description ?? "",
            flexibility: act.flexibility,
            allowOverlap: act.allowOverlap || isMealTitle(act.title),
            source: act.source,
            day,
            start: seg.start,
            duration: seg.duration,
            startOffset,
            endOffset: startOffset + seg.duration,
            repeat: slot.repeat,
          });
        }
      }

      // 2. Overnight spillover from `prevDay` into `day` (00:00 .. spilloverEnd)
      if (slot.days.includes(prevDay)) {
        const prevWakeSleep = getWakeSleepForDay(draft, prevDay);
        const prevWaking = getWakingDuration(prevWakeSleep.wake, prevWakeSleep.sleep);

        for (const seg of segments) {
          const endMin = seg.start + seg.duration;
          if (endMin > 1440) {
            const spilloverDur = endMin - 1440;
            // Only treat as spillover onto `day`'s waking window if it wasn't already
            // wholly part of `prevDay`'s waking window (e.g. a daytime sleeper or late sleep).
            const prevStartOffset = (seg.start - prevWakeSleep.wake + 1440) % 1440;
            const prevEndOffset = prevStartOffset + seg.duration;
            const coveredByPrevWaking = prevEndOffset <= prevWaking;

            if (!coveredByPrevWaking) {
              const startOffset = (0 - wake + 1440) % 1440;
              blocks.push({
                id: `${act.id}::${slot.id}::${seg.segIndex}::spill-d${day}`,
                activityId: act.id,
                slotId: slot.id,
                title: act.title,
                imageKey: act.imageKey,
                description: act.description ?? "",
                flexibility: act.flexibility,
                source: act.source,
                day,
                start: 0,
                duration: spilloverDur,
                startOffset,
                endOffset: startOffset + spilloverDur,
                isSpilloverFromPrevDay: true,
                repeat: slot.repeat,
              });
            }
          }
        }
      }
    }
  }

  blocks.sort((a, b) => a.startOffset - b.startOffset);
  return { day, wake, sleep, wakingDuration, blocks };
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Detects per-day overlaps, out-of-window blocks, and sleep-crossing blocks.
 */
export function detectDraftConflicts(draft: SetupDraft): DraftConflict[] {
  const conflicts: DraftConflict[] = [];

  for (const day of ALL_DAYS) {
    const expanded = expandToDay(draft, day);
    const dayName = DAY_NAMES[day];

    // Window checks
    for (const blk of expanded.blocks) {
      if (blk.startOffset >= expanded.wakingDuration) {
        conflicts.push({
          id: `out-${blk.id}`,
          day,
          type: "outside_window",
          blockAId: blk.id,
          blockATitle: blk.title,
          isFixedVsFixed: blk.flexibility === "fixed",
          message: `On ${dayName}, ${blk.title} (${minutesToTime12h(blk.start)}) falls outside your waking hours.`,
        });
      } else if (blk.endOffset > expanded.wakingDuration) {
        conflicts.push({
          id: `sleep-${blk.id}`,
          day,
          type: "crosses_sleep",
          blockAId: blk.id,
          blockATitle: blk.title,
          isFixedVsFixed: blk.flexibility === "fixed",
          message: `On ${dayName}, ${blk.title} runs past your ${minutesToTime12h(expanded.sleep)} bedtime.`,
        });
      }
    }

    // Same-day overlap checks
    for (let i = 0; i < expanded.blocks.length; i++) {
      const a = expanded.blocks[i];
      for (let j = i + 1; j < expanded.blocks.length; j++) {
        const b = expanded.blocks[j];
        if (b.startOffset >= a.endOffset) break;

        // Same activity split segments shouldn't conflict with themselves
        if (a.activityId === b.activityId && a.slotId === b.slotId) continue;

        // Meals and user-allowed overlaps (e.g. eating lunch during Work) are not conflicts
        if (a.allowOverlap || b.allowOverlap || isMealTitle(a.title) || isMealTitle(b.title)) continue;

        const overlapStart = minutesToTime12h(expanded.wake + b.startOffset);
        const overlapEnd = minutesToTime12h(
          expanded.wake + Math.min(a.endOffset, b.endOffset)
        );
        const fixedVsFixed = a.flexibility === "fixed" && b.flexibility === "fixed";

        conflicts.push({
          id: `ov-${a.id}-${b.id}`,
          day,
          type: "overlap",
          blockAId: a.id,
          blockATitle: a.title,
          blockBId: b.id,
          blockBTitle: b.title,
          isFixedVsFixed: fixedVsFixed,
          message: `On ${dayName}, ${a.title} and ${b.title} overlap from ${overlapStart} to ${overlapEnd}.`,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Harmonizes conflicts by moving flexible blocks into free gaps first.
 * Fixed blocks are NEVER shortened or deleted.
 */
export function harmonizeDraft(draft: SetupDraft): {
  draft: SetupDraft;
  movedActivityIds: string[];
  remainingConflicts: DraftConflict[];
} {
  let nextDraft: SetupDraft = JSON.parse(JSON.stringify(draft));
  const movedActivityIds = new Set<string>();
  const BUFFER = 5;

  for (const day of ALL_DAYS) {
    const conflicts = detectDraftConflicts(nextDraft).filter((c) => c.day === day);
    if (conflicts.length === 0) continue;

    const expanded = expandToDay(nextDraft, day);
    // Find flexible blocks involved in a conflict on this day
    const conflictedIds = new Set<string>();
    for (const c of conflicts) {
      conflictedIds.add(c.blockAId);
      if (c.blockBId) conflictedIds.add(c.blockBId);
    }

    const flexibleBlocks = expanded.blocks.filter(
      (b) => conflictedIds.has(b.id) && b.flexibility === "flexible" && !b.isSpilloverFromPrevDay
    );

    if (flexibleBlocks.length === 0) continue;

    // Build occupied intervals from all non-moving blocks
    const movingIds = new Set(flexibleBlocks.map((b) => b.id));
    const occupied = expanded.blocks
      .filter((b) => !movingIds.has(b.id) && b.startOffset < expanded.wakingDuration)
      .map((b) => ({
        start: Math.max(0, b.startOffset - BUFFER),
        end: Math.min(expanded.wakingDuration, b.endOffset + BUFFER),
      }))
      .sort((a, b) => a.start - b.start);

    const mealOccupied = expanded.blocks
      .filter(
        (b) =>
          !movingIds.has(b.id) &&
          b.startOffset < expanded.wakingDuration &&
          (b.allowOverlap || isMealTitle(b.title))
      )
      .map((b) => ({
        start: Math.max(0, b.startOffset - BUFFER),
        end: Math.min(expanded.wakingDuration, b.endOffset + BUFFER),
      }))
      .sort((a, b) => a.start - b.start);

    for (const flexBlk of flexibleBlocks) {
      const canOverlapOthers = flexBlk.allowOverlap || isMealTitle(flexBlk.title);
      const targetOccupied = canOverlapOthers ? mealOccupied : occupied;
      const gapStart = findFirstFittingGap(
        targetOccupied,
        expanded.wakingDuration,
        flexBlk.duration
      );
      if (gapStart === null) continue;

      const newStartMin = (expanded.wake + gapStart) % 1440;
      targetOccupied.push({
        start: Math.max(0, gapStart - BUFFER),
        end: Math.min(expanded.wakingDuration, gapStart + flexBlk.duration + BUFFER),
      });
      targetOccupied.sort((a, b) => a.start - b.start);

      // Update or split the slot for this day
      const act = nextDraft.activities.find((a) => a.id === flexBlk.activityId);
      if (!act) continue;
      const slot = act.slots.find((s) => s.id === flexBlk.slotId);
      if (!slot) continue;

      if (slot.days.length === 1) {
        slot.start = newStartMin;
      } else {
        slot.days = slot.days.filter((d) => d !== day);
        act.slots.push({
          ...slot,
          id: `${slot.id}-d${day}-${Date.now()}`,
          days: [day],
          start: newStartMin,
        });
      }
      movedActivityIds.add(act.id);
    }
  }

  return {
    draft: nextDraft,
    movedActivityIds: Array.from(movedActivityIds),
    remainingConflicts: detectDraftConflicts(nextDraft),
  };
}

function findFirstFittingGap(
  occupied: { start: number; end: number }[],
  wakingDuration: number,
  neededDuration: number
): number | null {
  let cursor = 0;
  for (const interval of occupied) {
    if (interval.start - cursor >= neededDuration) {
      return cursor;
    }
    cursor = Math.max(cursor, interval.end);
  }
  if (wakingDuration - cursor >= neededDuration) {
    return cursor;
  }
  return null;
}

const TITLE_SYNONYMS: Record<string, string> = {
  office: "work",
  job: "work",
  working: "work",
  "deep work": "work",
  workout: "gym",
  "work out": "gym",
  fitness: "gym",
  weights: "gym",
  classes: "college",
  school: "college",
  university: "college",
  lectures: "college",
  studying: "study",
  meditating: "meditation",
  reading: "read",
  running: "run",
  walking: "walk",
};

export function normalizeActivityTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ");
  return TITLE_SYNONYMS[cleaned] ?? cleaned;
}

/**
 * Additive merge & de-duplication of parsed items into the draft.
 * Preserves user-confirmed fields and marks new/changed parsed fields appropriately.
 */
export function mergeParsedIntoDraft(
  draft: SetupDraft,
  parsedItems: ParsedActivityInput[]
): { draft: SetupDraft; mergedCount: number; addedCount: number } {
  const nextActivities = [...draft.activities];
  let mergedCount = 0;
  let addedCount = 0;

  for (let idx = 0; idx < parsedItems.length; idx++) {
    const item = parsedItems[idx];
    const norm = normalizeActivityTitle(item.title);
    if (!norm) continue;

    const existingIdx = nextActivities.findIndex(
      (a) => normalizeActivityTitle(a.title) === norm
    );

    const days = item.days && item.days.length > 0 ? item.days : [...ALL_DAYS];
    const start = item.start ?? 9 * 60;
    const duration = item.duration ?? 60;

    const newSlots: DraftSlot[] = [
      {
        id: `slot-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        days,
        start,
        duration,
        repeat: { everyNWeeks: 1 },
      },
      ...(item.extraSlots ?? []).map((es, eIdx) => ({
        id: `slot-${Date.now()}-${idx}-ex${eIdx}`,
        days: es.days,
        start: es.start,
        duration: es.duration,
        repeat: { everyNWeeks: 1 as const },
      })),
    ];

    if (existingIdx >= 0) {
      const existing = { ...nextActivities[existingIdx] };
      const hasUserConfirmed =
        existing.fieldStatus.days === "user-confirmed" ||
        existing.fieldStatus.time === "user-confirmed";

      if (hasUserConfirmed) {
        // Keep confirmed slots; append only non-overlapping day slots
        const confirmedDays = new Set(existing.slots.flatMap((s) => s.days));
        const additiveSlots = newSlots
          .map((s) => ({
            ...s,
            days: s.days.filter((d) => !confirmedDays.has(d)),
          }))
          .filter((s) => s.days.length > 0);

        if (additiveSlots.length > 0) {
          existing.slots = [...existing.slots, ...additiveSlots];
          existing.fieldStatus = {
            ...existing.fieldStatus,
            variation: "parsed-uncertain",
          };
          existing.updatedFromSpeech = true;
        } else {
          existing.speechConflictNote = `Kept your confirmed ${existing.title} schedule.`;
        }
      } else {
        existing.slots = newSlots;
        existing.fieldStatus = {
          days:
            item.daysConfidence === "confident" ? "parsed-confident" : "parsed-uncertain",
          time:
            item.timeConfidence === "confident" ? "parsed-confident" : "parsed-uncertain",
          variation:
            newSlots.length > 1 || item.variationConfidence === "confident"
              ? "parsed-confident"
              : "default",
        };
        existing.updatedFromSpeech = true;
      }

      nextActivities[existingIdx] = existing;
      mergedCount++;
    } else {
      const newAct: DraftActivity = {
        id: `act-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        title: item.title.trim(),
        kind: "custom",
        source: "parsed",
        flexibility: getDefaultFlexibility(item.title, "parsed"),
        imageKey: item.imageKey ?? "star",
        slots: newSlots,
        fieldStatus: {
          days:
            item.daysConfidence === "confident" ? "parsed-confident" : "parsed-uncertain",
          time:
            item.timeConfidence === "confident" ? "parsed-confident" : "parsed-uncertain",
          variation:
            newSlots.length > 1 || item.variationConfidence === "confident"
              ? "parsed-confident"
              : "default",
        },
      };
      nextActivities.push(newAct);
      addedCount++;
    }
  }

  return {
    draft: { ...draft, activities: nextActivities },
    mergedCount,
    addedCount,
  };
}

/**
 * Deterministic goal placement engine ("Make time for what matters").
 * Computes free gaps from expandToDay, leaves buffers around fixed blocks,
 * avoids heavy exercise near sleep or meals, spreads across days, and never shrinks goals.
 */
export function suggestPlacements(draft: SetupDraft, seed = 0): DraftGoal[] {
  const FIXED_BUFFER = 10;
  const MEAL_BUFFER = 45;
  const EXERCISE_SLEEP_BUFFER = 60;

  // Track already accepted placements + newly placed ones per day so goals don't stack
  const dayGoalCount: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const extraOccupiedByDay: Record<number, { start: number; end: number }[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  };

  for (const g of draft.goals) {
    for (const p of g.placements) {
      if (p.accepted) {
        const exp = expandToDay(draft, p.day);
        const offset = (p.start - exp.wake + 1440) % 1440;
        extraOccupiedByDay[p.day].push({
          start: offset,
          end: offset + p.duration + FIXED_BUFFER,
        });
        dayGoalCount[p.day]++;
      }
    }
  }

  return draft.goals.map((goal) => {
    const existingAccepted = goal.placements.filter((p) => p.accepted);
    const needed = Math.max(0, goal.timesPerWeek - existingAccepted.length);
    if (needed === 0) {
      return {
        ...goal,
        status: "placed",
        statusMessage: `All ${goal.timesPerWeek} sessions scheduled.`,
      };
    }

    const lowerTitle = goal.title.toLowerCase();
    const isExercise =
      lowerTitle.includes("exercise") ||
      lowerTitle.includes("gym") ||
      lowerTitle.includes("run") ||
      lowerTitle.includes("workout");
    const isWindDown =
      lowerTitle.includes("meditat") ||
      lowerTitle.includes("read") ||
      lowerTitle.includes("journal") ||
      lowerTitle.includes("wind");

    // Compute candidate gaps per day
    type Candidate = {
      day: DayIndex;
      startOffset: number;
      freeTotal: number;
      inPreferred: boolean;
      score: number;
    };

    const dayCandidates: Record<number, Candidate[]> = {};
    const dayFreeTotal: Record<number, number> = {};

    for (const day of ALL_DAYS) {
      const expanded = expandToDay(draft, day);
      const waking = expanded.wakingDuration;

      // Cap sensible hours if schedule is completely empty
      const minStart = expanded.blocks.length === 0 ? Math.min(60, Math.floor(waking * 0.1)) : 0;
      const maxEnd = isExercise
        ? Math.max(minStart, waking - EXERCISE_SLEEP_BUFFER)
        : expanded.blocks.length === 0 && !isWindDown
        ? Math.max(minStart, waking - 60)
        : waking;

      const occupied: { start: number; end: number }[] = [
        ...expanded.blocks
          .filter((b) => b.startOffset < waking)
          .map((b) => {
            const buf = b.flexibility === "fixed" ? FIXED_BUFFER : 5;
            const isMeal =
              b.title.toLowerCase().includes("lunch") ||
              b.title.toLowerCase().includes("dinner") ||
              b.title.toLowerCase().includes("breakfast");
            const postBuf = isExercise && isMeal ? MEAL_BUFFER : buf;
            return {
              start: Math.max(0, b.startOffset - buf),
              end: Math.min(waking, b.endOffset + postBuf),
            };
          }),
        ...extraOccupiedByDay[day],
      ].sort((a, b) => a.start - b.start);

      // Build free gaps inside [minStart, maxEnd]
      const gaps: { start: number; end: number }[] = [];
      let cursor = minStart;
      for (const occ of occupied) {
        if (occ.start > cursor) {
          const end = Math.min(occ.start, maxEnd);
          if (end - cursor >= goal.durationMin) {
            gaps.push({ start: cursor, end });
          }
        }
        cursor = Math.max(cursor, occ.end);
      }
      if (maxEnd > cursor && maxEnd - cursor >= goal.durationMin) {
        gaps.push({ start: cursor, end: maxEnd });
      }

      dayFreeTotal[day] = gaps.reduce((acc, g) => acc + (g.end - g.start), 0);

      // Window bounds relative to user's waking window
      const winBounds = getPreferredWindowBounds(goal.preferredWindow, waking);
      const cands: Candidate[] = [];

      for (const g of gaps) {
        const overlapsPref =
          goal.preferredWindow === "any" ||
          (g.end > winBounds.start && g.start < winBounds.end);

        let chosenOffset = g.start;
        if (goal.preferredWindow !== "any" && overlapsPref) {
          const clampedStart = Math.max(g.start, winBounds.start);
          if (g.end - clampedStart >= goal.durationMin) {
            chosenOffset = clampedStart;
          }
        }

        // Apply deterministic seed offset within the gap if gap has slack
        const slack = Math.max(0, g.end - chosenOffset - goal.durationMin);
        const stepShift = slack >= 30 ? ((seed * 15) % Math.min(slack, 60)) : 0;
        chosenOffset += stepShift;

        const inPreferred =
          goal.preferredWindow === "any" ||
          (chosenOffset >= winBounds.start &&
            chosenOffset + goal.durationMin <= winBounds.end);

        cands.push({
          day,
          startOffset: chosenOffset,
          freeTotal: dayFreeTotal[day],
          inPreferred,
          score:
            (inPreferred ? 1000 : 0) +
            dayFreeTotal[day] -
            dayGoalCount[day] * 300,
        });
      }

      dayCandidates[day] = cands.sort((a, b) => b.score - a.score);
    }

    // Order days: spread non-consecutively when timesPerWeek <= 4, preferring most free time
    const orderedDays = [...ALL_DAYS]
      .filter((d) => !existingAccepted.some((p) => p.day === d))
      .sort((a, b) => {
        const aBest = dayCandidates[a][0]?.score ?? -9999;
        const bBest = dayCandidates[b][0]?.score ?? -9999;
        return bBest - aBest;
      });

    const newPlacements: DraftGoalPlacement[] = [];
    const usedDays = new Set<DayIndex>(existingAccepted.map((p) => p.day));

    // Pass 1: Spread (skip consecutive days when timesPerWeek <= 4)
    for (const day of orderedDays) {
      if (newPlacements.length >= needed) break;
      if (dayCandidates[day].length === 0) continue;

      if (goal.timesPerWeek <= 4) {
        const prevD = ((day + 6) % 7) as DayIndex;
        const nextD = ((day + 1) % 7) as DayIndex;
        if (usedDays.has(prevD) || usedDays.has(nextD)) continue;
      }

      const best = dayCandidates[day][0];
      const exp = expandToDay(draft, day);
      const startMin = (exp.wake + best.startOffset) % 1440;

      newPlacements.push({
        id: `gp-${goal.id}-d${day}`,
        day,
        start: startMin,
        duration: goal.durationMin,
        accepted: false,
        fallbackNote:
          !best.inPreferred && goal.preferredWindow !== "any"
            ? `No free ${goal.preferredWindow} slot on ${DAY_NAMES[day]}, so we picked ${getWindowLabel(best.startOffset, exp.wakingDuration)}.`
            : undefined,
      });
      usedDays.add(day);
      dayGoalCount[day]++;
      extraOccupiedByDay[day].push({
        start: best.startOffset,
        end: best.startOffset + goal.durationMin + FIXED_BUFFER,
      });
    }

    // Pass 2: Allow consecutive days if still short
    if (newPlacements.length < needed) {
      for (const day of orderedDays) {
        if (newPlacements.length >= needed) break;
        if (usedDays.has(day) || dayCandidates[day].length === 0) continue;

        const best = dayCandidates[day][0];
        const exp = expandToDay(draft, day);
        const startMin = (exp.wake + best.startOffset) % 1440;

        newPlacements.push({
          id: `gp-${goal.id}-d${day}`,
          day,
          start: startMin,
          duration: goal.durationMin,
          accepted: false,
          fallbackNote:
            !best.inPreferred && goal.preferredWindow !== "any"
              ? `No free ${goal.preferredWindow} slot on ${DAY_NAMES[day]}, so we picked ${getWindowLabel(best.startOffset, exp.wakingDuration)}.`
              : undefined,
        });
        usedDays.add(day);
        dayGoalCount[day]++;
        extraOccupiedByDay[day].push({
          start: best.startOffset,
          end: best.startOffset + goal.durationMin + FIXED_BUFFER,
        });
      }
    }

    const totalPlaced = existingAccepted.length + newPlacements.length;
    const status: GoalStatus =
      totalPlaced === 0
        ? "unplaceable"
        : totalPlaced < goal.timesPerWeek
        ? "partial"
        : "placed";

    const statusMessage =
      status === "unplaceable"
        ? `No open ${goal.durationMin}-minute slots found for ${goal.title}.`
        : status === "partial"
        ? `Found ${totalPlaced} of ${goal.timesPerWeek} slots for ${goal.title}.`
        : undefined;

    return {
      ...goal,
      status,
      statusMessage,
      placements: [...existingAccepted, ...newPlacements],
    };
  });
}

function getPreferredWindowBounds(
  window: PreferredWindow,
  waking: number
): { start: number; end: number } {
  if (window === "morning") return { start: 0, end: Math.round(waking * 0.36) };
  if (window === "afternoon")
    return { start: Math.round(waking * 0.36), end: Math.round(waking * 0.7) };
  if (window === "evening") return { start: Math.round(waking * 0.7), end: waking };
  return { start: 0, end: waking };
}

function getWindowLabel(offset: number, waking: number): string {
  if (offset < waking * 0.36) return "morning";
  if (offset < waking * 0.7) return "afternoon";
  return "evening";
}

/**
 * Deterministic, idempotent compiler from SetupDraft -> RoutineItem[].
 * Groups identical Wake/Sleep day-profile anchors and splits slots with breaks.
 */
export function compileDraftToRoutines(draft: SetupDraft): RoutineItem[] {
  const items: RoutineItem[] = [];
  let order = 1;

  // 1. Group Wake Up and Sleep anchors by identical (wake, sleep) across days
  const wakeGroups = new Map<number, DayIndex[]>();
  const sleepGroups = new Map<number, DayIndex[]>();

  for (const day of ALL_DAYS) {
    const { wake, sleep } = getWakeSleepForDay(draft, day);
    wakeGroups.set(wake, [...(wakeGroups.get(wake) ?? []), day]);
    sleepGroups.set(sleep, [...(sleepGroups.get(sleep) ?? []), day]);
  }

  for (const [wakeMin, days] of wakeGroups.entries()) {
    items.push({
      id: `zen-wake-${wakeMin}`,
      task: "Wake Up",
      description: "Start your day with a clear mind.",
      imageKey: "wakeup",
      time: minutesToTime12h(wakeMin),
      duration: 10,
      daysOfWeek: days,
      insertionOrder: order++,
    });
  }

  for (const [sleepMin, days] of sleepGroups.entries()) {
    items.push({
      id: `zen-sleep-${sleepMin}`,
      task: "Sleep",
      description: "Rest deeply and recharge.",
      imageKey: "sleep",
      time: minutesToTime12h(sleepMin),
      duration: 30,
      daysOfWeek: days,
      insertionOrder: order++,
    });
  }

  // 2. Compile each activity slot (splitting around breaks into contiguous segments)
  for (const act of draft.activities) {
    for (const slot of act.slots) {
      const segments = splitSlotWithBreaks(slot);
      for (const seg of segments) {
        items.push({
          id: `zen-act-${act.id}-${slot.id}-${seg.segIndex}`,
          task: act.title,
          description: act.description ?? "",
          imageKey: act.imageKey,
          time: minutesToTime12h(seg.start),
          duration: seg.duration,
          daysOfWeek: [...slot.days],
          insertionOrder: order++,
          ...(slot.repeat.everyNWeeks > 1
            ? {
                repeatIntervalWeeks: slot.repeat.everyNWeeks,
                repeatAnchorWeek: slot.repeat.anchorWeek ?? 0,
              }
            : {}),
        });
      }
    }
  }

  // Sort chronologically relative to default wake time
  const defaultWake = draft.dayProfile.default.wake;
  items.sort((a, b) => {
    const aOff = (timeStrToMinutes(a.time) - defaultWake + 1440) % 1440;
    const bOff = (timeStrToMinutes(b.time) - defaultWake + 1440) % 1440;
    return aOff - bOff;
  });

  return items.map((item, idx) => ({ ...item, insertionOrder: idx + 1 }));
}

export function generateSetupId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
}
