import { ParsedDayBlock } from "../../utils/routineParser";
import { formatMinutesToTime, parseToMinutes } from "../../utils/setupRoutines";

export interface ActivityShortcut {
    id: string;
    label: string;
    task: string;
    imageKey: string;
    defaultDuration: number;
    preferredStartHour24?: number;
    isMajor: boolean;
    isCustom?: boolean;
}

export const MAJOR_ACTIVITY_SHORTCUTS: ActivityShortcut[] = [
    { id: "work", label: "Work", task: "Work", imageKey: "deep_work", defaultDuration: 480, preferredStartHour24: 9, isMajor: true },
    { id: "study", label: "Study", task: "Study", imageKey: "study", defaultDuration: 180, preferredStartHour24: 10, isMajor: true },
    { id: "gym", label: "Gym", task: "Gym", imageKey: "gym", defaultDuration: 90, preferredStartHour24: 18, isMajor: true },
    { id: "classes", label: "Classes", task: "Classes", imageKey: "study", defaultDuration: 180, preferredStartHour24: 9, isMajor: true },
    { id: "meals", label: "Meals", task: "Lunch", imageKey: "lunch", defaultDuration: 45, preferredStartHour24: 13, isMajor: true },
    { id: "family", label: "Family", task: "Family Time", imageKey: "family_time", defaultDuration: 90, preferredStartHour24: 19, isMajor: true },
    { id: "commute", label: "Commute", task: "Commute", imageKey: "commute", defaultDuration: 45, preferredStartHour24: 8, isMajor: true },
    { id: "custom-major", label: "Custom activity", task: "", imageKey: "star", defaultDuration: 60, isMajor: true, isCustom: true },
];

export const OPTIONAL_ACTIVITY_SHORTCUTS: ActivityShortcut[] = [
    { id: "reading", label: "Reading", task: "Reading", imageKey: "read", defaultDuration: 30, preferredStartHour24: 21, isMajor: false },
    { id: "meditation", label: "Meditation", task: "Meditation", imageKey: "meditate", defaultDuration: 15, preferredStartHour24: 7, isMajor: false },
    { id: "journaling", label: "Journaling", task: "Journaling", imageKey: "journal", defaultDuration: 15, preferredStartHour24: 21, isMajor: false },
    { id: "skincare", label: "Skincare", task: "Skincare", imageKey: "skincare", defaultDuration: 15, preferredStartHour24: 22, isMajor: false },
    { id: "exercise", label: "Exercise", task: "Exercise", imageKey: "home_workout", defaultDuration: 30, preferredStartHour24: 7, isMajor: false },
    { id: "personal", label: "Personal time", task: "Personal Time", imageKey: "breathe", defaultDuration: 30, preferredStartHour24: 20, isMajor: false },
    { id: "custom-minor", label: "Custom activity", task: "", imageKey: "sparkles", defaultDuration: 30, isMajor: false, isCustom: true },
];

export function computeEndTime(startTimeStr: string, durationMinutes: number): string {
    const startMin = parseToMinutes(startTimeStr);
    return formatMinutesToTime(startMin + durationMinutes);
}

export function computeDurationBetween(startTimeStr: string, endTimeStr: string): number {
    const startMin = parseToMinutes(startTimeStr);
    let endMin = parseToMinutes(endTimeStr);
    if (endMin <= startMin) endMin += 1440;
    return Math.max(15, Math.min(1440 - 15, endMin - startMin));
}

export function formatLongDuration(minutes: number): string {
    const safe = Math.max(1, Math.round(minutes));
    if (safe < 60) {
        return `${safe} ${safe === 1 ? "minute" : "minutes"}`;
    }
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    const hourStr = `${h} ${h === 1 ? "hour" : "hours"}`;
    if (m === 0) return hourStr;
    return `${hourStr} ${m} ${m === 1 ? "minute" : "minutes"}`;
}

export function getWakingWindowMinutes(wakeTime: string, sleepTime: string): number {
    const wakeMin = parseToMinutes(wakeTime);
    let sleepMin = parseToMinutes(sleepTime);
    if (sleepMin <= wakeMin) sleepMin += 1440;
    return Math.max(60, sleepMin - wakeMin);
}

export type DayCanvasSlot =
    | {
          type: "activity";
          id: string;
          block: ParsedDayBlock;
          endTime: string;
          startOffset: number;
          endOffset: number;
          overflowsSleep: boolean;
          overlapsPrevious: boolean;
      }
    | {
          type: "gap";
          id: string;
          startTime: string;
          endTime: string;
          duration: number;
          startOffset: number;
      };

const MIN_VISIBLE_GAP_MINUTES = 15;

/**
 * Builds an ordered timeline of activities and natural free-time gaps
 * anchored between wakeTime and sleepTime (supporting midnight-crossing bedtimes).
 */
export function buildDayCanvasSlots(
    blocks: ParsedDayBlock[],
    wakeTime: string,
    sleepTime: string
): { slots: DayCanvasSlot[]; totalWakingMinutes: number; scheduledMinutes: number; freeMinutes: number } {
    const wakeMin = parseToMinutes(wakeTime);
    const totalWakingMinutes = getWakingWindowMinutes(wakeTime, sleepTime);

    const sorted = [...blocks]
        .map((block) => {
            const startOffset = (parseToMinutes(block.time) - wakeMin + 1440) % 1440;
            const duration = Math.max(15, block.duration || 30);
            const endOffset = startOffset + duration;
            return { block, startOffset, endOffset, duration };
        })
        .sort((a, b) => a.startOffset - b.startOffset);

    const slots: DayCanvasSlot[] = [];
    let cursorOffset = 0;
    let scheduledMinutes = 0;

    for (let i = 0; i < sorted.length; i++) {
        const entry = sorted[i];
        const gapDuration = entry.startOffset - cursorOffset;

        if (gapDuration >= MIN_VISIBLE_GAP_MINUTES && cursorOffset < totalWakingMinutes) {
            const cappedEndOffset = Math.min(entry.startOffset, totalWakingMinutes);
            const visibleGap = cappedEndOffset - cursorOffset;
            if (visibleGap >= MIN_VISIBLE_GAP_MINUTES) {
                slots.push({
                    type: "gap",
                    id: `gap-${cursorOffset}-${cappedEndOffset}`,
                    startTime: formatMinutesToTime(wakeMin + cursorOffset),
                    endTime: formatMinutesToTime(wakeMin + cappedEndOffset),
                    duration: visibleGap,
                    startOffset: cursorOffset,
                });
            }
        }

        const overlapsPrevious = entry.startOffset < cursorOffset;
        const overflowsSleep = entry.endOffset > totalWakingMinutes;

        slots.push({
            type: "activity",
            id: entry.block.id,
            block: entry.block,
            endTime: computeEndTime(entry.block.time, entry.duration),
            startOffset: entry.startOffset,
            endOffset: entry.endOffset,
            overflowsSleep,
            overlapsPrevious,
        });

        const clippedStart = Math.max(0, Math.min(entry.startOffset, totalWakingMinutes));
        const clippedEnd = Math.max(clippedStart, Math.min(entry.endOffset, totalWakingMinutes));
        scheduledMinutes += Math.max(0, clippedEnd - Math.max(clippedStart, cursorOffset));

        cursorOffset = Math.max(cursorOffset, entry.endOffset);
    }

    if (cursorOffset < totalWakingMinutes) {
        const trailingGap = totalWakingMinutes - cursorOffset;
        if (trailingGap >= MIN_VISIBLE_GAP_MINUTES) {
            slots.push({
                type: "gap",
                id: `gap-${cursorOffset}-${totalWakingMinutes}`,
                startTime: formatMinutesToTime(wakeMin + cursorOffset),
                endTime: formatMinutesToTime(wakeMin + totalWakingMinutes),
                duration: trailingGap,
                startOffset: cursorOffset,
            });
        }
    }

    const freeMinutes = Math.max(0, totalWakingMinutes - scheduledMinutes);
    return { slots, totalWakingMinutes, scheduledMinutes, freeMinutes };
}

/**
 * Picks a sensible, non-intrusive default start/end time inside the user's waking window.
 */
export function suggestDefaultRange(
    shortcut: ActivityShortcut,
    existingBlocks: ParsedDayBlock[],
    wakeTime: string,
    sleepTime: string
): { startTime: string; endTime: string } {
    const wakeMin = parseToMinutes(wakeTime);
    const totalWaking = getWakingWindowMinutes(wakeTime, sleepTime);
    const duration = Math.min(shortcut.defaultDuration, Math.max(30, totalWaking - 30));

    // Try preferred hour if it fits inside waking window
    if (shortcut.preferredStartHour24 !== undefined) {
        const prefMin = shortcut.preferredStartHour24 * 60;
        const offset = (prefMin - wakeMin + 1440) % 1440;
        if (offset >= 0 && offset + duration <= totalWaking) {
            const startTime = formatMinutesToTime(wakeMin + offset);
            return { startTime, endTime: computeEndTime(startTime, duration) };
        }
    }

    // Otherwise find the first free-time gap that can accommodate at least 30 mins
    const { slots } = buildDayCanvasSlots(existingBlocks, wakeTime, sleepTime);
    const firstGap = slots.find((s) => s.type === "gap" && s.duration >= 30);
    if (firstGap && firstGap.type === "gap") {
        const dur = Math.min(duration, firstGap.duration);
        return {
            startTime: firstGap.startTime,
            endTime: computeEndTime(firstGap.startTime, dur),
        };
    }

    // Fallback: 30m after wake
    const fallbackStart = formatMinutesToTime(wakeMin + 30);
    return {
        startTime: fallbackStart,
        endTime: computeEndTime(fallbackStart, duration),
    };
}
