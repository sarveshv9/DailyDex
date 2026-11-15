import { parseTime, RoutineItem } from "./utils";
import { ActivityTemplate } from "../components/setup/stepPick/types";

export type DraftItem = Omit<RoutineItem, "id" | "insertionOrder" | "description"> & {
    id: string;
    description?: string;
    duration?: number;
};

export interface ScheduleConflict {
    type: "overlap" | "outside_waking_hours";
    message: string;
    details?: string;
}

export interface ScheduleOverflowInfo {
    totalWakingMinutes: number;
    totalRequiredMinutes: number;
    overflowMinutes: number;
    isOverflowing: boolean;
}

export function computeScheduleOverflow(
    items: DraftItem[],
    wakeTimeStr: string,
    sleepTimeStr: string
): ScheduleOverflowInfo {
    const wakeMin = parseToMinutes(wakeTimeStr);
    const sleepMin = parseToMinutes(sleepTimeStr);
    const totalWakingMinutes = (sleepMin - wakeMin + 1440) % 1440 || 1440;

    const wakeItem = items.find((i) => i.task.toLowerCase().trim() === "wake up");
    const middleItems = items.filter(
        (i) => i.task.toLowerCase().trim() !== "wake up" && i.task.toLowerCase().trim() !== "sleep"
    );

    const wakeDuration = wakeItem ? (wakeItem.duration || 10) : 0;
    const middleDurations = middleItems.reduce((acc, item) => acc + (item.duration || 30), 0);
    const breathers = middleItems.length * 5;

    const totalRequiredMinutes =
        middleItems.length > 0
            ? wakeDuration + middleDurations + breathers
            : wakeDuration;

    const overflowMinutes = Math.max(0, totalRequiredMinutes - totalWakingMinutes);

    return {
        totalWakingMinutes,
        totalRequiredMinutes,
        overflowMinutes,
        isOverflowing: overflowMinutes > 0,
    };
}

export function formatOverflowMessage(overflowMinutes: number): string {
    return `Schedule exceeds waking window by ${overflowMinutes} min. Shorten task durations or remove an activity to fit your day.`;
}

export function parseToMinutes(timeStr: string): number {
    const { hours, minutes, isValid } = parseTime(timeStr);
    if (!isValid) return 0;
    return hours * 60 + minutes;
}

export function formatMinutesToTime(totalMinutes: number): string {
    const norm = ((totalMinutes % 1440) + 1440) % 1440;
    const h24 = Math.floor(norm / 60);
    const m = norm % 60;
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function computeRoutineConflicts(
    routines: DraftItem[],
    wakeTimeStr: string,
    sleepTimeStr: string
): Record<string, ScheduleConflict> {
    const conflicts: Record<string, ScheduleConflict> = {};
    if (routines.length === 0) return conflicts;

    const wakeMin = parseToMinutes(wakeTimeStr);
    const sleepMin = parseToMinutes(sleepTimeStr);
    const wakingDuration = (sleepMin - wakeMin + 1440) % 1440;
    const sleepDuration = 1440 - wakingDuration;
    const sleepMidpointElapsed = wakingDuration + Math.floor(sleepDuration / 2);

    // 1. Outside waking hours check (for non-anchor items)
    for (const item of routines) {
        const isAnchor =
            item.task.toLowerCase().trim() === "wake up" ||
            item.task.toLowerCase().trim() === "sleep";

        if (isAnchor) continue;

        const rawMin = parseToMinutes(item.time);
        const duration = item.duration || 30;
        const elapsed = (rawMin - wakeMin + 1440) % 1440;

        // Check if item starts inside the sleeping window
        if (elapsed >= wakingDuration) {
            if (elapsed >= sleepMidpointElapsed) {
                conflicts[item.id] = {
                    type: "outside_waking_hours",
                    message: "Before wake-up",
                    details: `Scheduled for ${item.time}, before your ${wakeTimeStr} wake-up.`,
                };
            } else {
                conflicts[item.id] = {
                    type: "outside_waking_hours",
                    message: "Past bedtime",
                    details: `Scheduled for ${item.time}, after your ${sleepTimeStr} bedtime.`,
                };
            }
            continue;
        }

        // Check if task starts in waking window but ends past bedtime
        if (elapsed + duration > wakingDuration) {
            conflicts[item.id] = {
                type: "outside_waking_hours",
                message: "Overlaps bedtime",
                details: `Runs past your ${sleepTimeStr} bedtime.`,
            };
        }
    }

    // 2. Overlapping activities check between items in chronological waking flow
    const wakingItems = routines.map((item) => {
        const rawMin = parseToMinutes(item.time);
        const elapsed = (rawMin - wakeMin + 1440) % 1440;
        return {
            ...item,
            rawMin,
            elapsed,
            duration: item.duration || 30,
        };
    });

    wakingItems.sort((a, b) => a.elapsed - b.elapsed);

    for (let i = 0; i < wakingItems.length; i++) {
        const current = wakingItems[i];
        if (current.task.toLowerCase().trim() === "sleep") continue;
        const currentEnd = current.elapsed + current.duration;

        for (let j = i + 1; j < wakingItems.length; j++) {
            const next = wakingItems[j];
            if (next.task.toLowerCase().trim() === "sleep") break;

            if (next.elapsed >= currentEnd) {
                break;
            }

            const overlapMins = currentEnd - next.elapsed;
            if (!conflicts[current.id]) {
                conflicts[current.id] = {
                    type: "overlap",
                    message: `Overlaps with ${next.task}`,
                    details: `Ends ${overlapMins}m after ${next.task} begins (${next.time}).`,
                };
            }
            if (!conflicts[next.id]) {
                conflicts[next.id] = {
                    type: "overlap",
                    message: `Overlaps with ${current.task}`,
                    details: `Starts before ${current.task} completes (${current.duration}m).`,
                };
            }
        }
    }

    const overflowInfo = computeScheduleOverflow(routines, wakeTimeStr, sleepTimeStr);
    Object.defineProperty(conflicts, "overflowMinutes", {
        value: overflowInfo.overflowMinutes,
        enumerable: false,
        writable: true,
        configurable: true,
    });

    return conflicts;
}

export function harmonizeRoutines(
    items: DraftItem[],
    wakeTimeStr: string,
    sleepTimeStr: string
): DraftItem[] {
    if (items.length <= 1) return items;

    const wakeMin = parseToMinutes(wakeTimeStr);
    const sleepMin = parseToMinutes(sleepTimeStr);
    const totalWakingMinutes = (sleepMin - wakeMin + 1440) % 1440;

    // 1. Reset misplaced meal anchors & re-anchor pre-wake habits to morning
    const prepared = items.map((item) => {
        const taskLo = item.task.toLowerCase().trim();
        if (taskLo === "wake up") {
            return { ...item, time: wakeTimeStr };
        }
        if (taskLo === "sleep") {
            return { ...item, time: sleepTimeStr };
        }

        const rawMin = parseToMinutes(item.time);

        if (rawMin >= 4 * 60 && rawMin < wakeMin) {
            return { ...item, time: formatMinutesToTime(wakeMin + 15) };
        }

        if (taskLo.includes("dinner") && rawMin < 17 * 60) {
            return { ...item, time: "07:00 PM" };
        }
        if (taskLo.includes("lunch") && (rawMin < 11 * 60 + 30 || rawMin > 15 * 60)) {
            return { ...item, time: "01:00 PM" };
        }
        if (taskLo.includes("breakfast") && (rawMin < 6 * 60 || rawMin > 11 * 60)) {
            return { ...item, time: "08:30 AM" };
        }

        return item;
    });

    const wakeItem = prepared.find((i) => i.task.toLowerCase().trim() === "wake up");
    const sleepItem = prepared.find((i) => i.task.toLowerCase().trim() === "sleep");
    const middleItems = prepared.filter(
        (i) => i.task.toLowerCase().trim() !== "wake up" && i.task.toLowerCase().trim() !== "sleep"
    );

    const withElapsed = middleItems.map((item) => {
        const rawMin = parseToMinutes(item.time);
        const elapsed = (rawMin - wakeMin + 1440) % 1440;
        return {
            ...item,
            startElapsed: elapsed,
            duration: item.duration || 30,
        };
    });

    withElapsed.sort((a, b) => a.startElapsed - b.startElapsed);

    // 2. PASS 1: Forward stagger to eliminate overlaps with a 5-minute breather
    let prevEndElapsed = wakeItem ? (wakeItem.duration || 10) : 0;
    for (let i = 0; i < withElapsed.length; i++) {
        if (withElapsed[i].startElapsed < prevEndElapsed + 5) {
            withElapsed[i].startElapsed = prevEndElapsed + 5;
        }
        prevEndElapsed = withElapsed[i].startElapsed + withElapsed[i].duration;
    }

    // 3. PASS 2: Backward relaxation from bedtime if schedule overflows
    if (totalWakingMinutes > 0 && withElapsed.length > 0) {
        const lastIdx = withElapsed.length - 1;
        const lastItemEnd = withElapsed[lastIdx].startElapsed + withElapsed[lastIdx].duration;

        if (lastItemEnd > totalWakingMinutes) {
            let targetNextStart = totalWakingMinutes;

            for (let i = lastIdx; i >= 0; i--) {
                const item = withElapsed[i];
                const requiredEnd = targetNextStart - 5;
                if (item.startElapsed + item.duration > requiredEnd) {
                    item.startElapsed = requiredEnd - item.duration;
                }
                targetNextStart = item.startElapsed;
            }

            const minAllowedElapsed = (wakeItem ? (wakeItem.duration || 10) : 0) + 5;
            let forwardCursor = minAllowedElapsed;
            for (let i = 0; i < withElapsed.length; i++) {
                if (withElapsed[i].startElapsed < forwardCursor) {
                    withElapsed[i].startElapsed = forwardCursor;
                }
                forwardCursor = withElapsed[i].startElapsed + withElapsed[i].duration + 5;
            }
        }
    }

    const harmonizedMiddle: DraftItem[] = withElapsed.map((item) => {
        const absoluteMinutes = (wakeMin + item.startElapsed) % 1440;
        const formattedTime = formatMinutesToTime(absoluteMinutes);

        return {
            id: item.id,
            task: item.task,
            description: item.description,
            imageKey: item.imageKey,
            time: formattedTime,
            duration: item.duration,
        };
    });

    const result: DraftItem[] = [];
    if (wakeItem) {
        result.push({ ...wakeItem, time: wakeTimeStr, duration: wakeItem.duration || 10 });
    }
    result.push(...harmonizedMiddle);
    if (sleepItem) {
        result.push({ ...sleepItem, time: sleepTimeStr, duration: sleepItem.duration || 30 });
    }

    const overflowInfo = computeScheduleOverflow(items, wakeTimeStr, sleepTimeStr);
    Object.defineProperty(result, "overflowMinutes", {
        value: overflowInfo.overflowMinutes,
        enumerable: false,
        writable: true,
        configurable: true,
    });

    return result;
}

export interface MergeRoutinesOptions {
    existingRoutines: DraftItem[];
    selectedTasks: string[];
    allTemplates: ActivityTemplate[];
    wakeTime: string;
    sleepTime: string;
}

export function mergeRoutinesWithSelection({
    existingRoutines,
    selectedTasks,
    allTemplates,
    wakeTime,
    sleepTime,
}: MergeRoutinesOptions): DraftItem[] {
    const isAnchor = (name: string) => {
        const lower = name.trim().toLowerCase();
        return lower === "wake up" || lower === "sleep";
    };

    // 1. Resolve Wake Up anchor
    const existingWake = existingRoutines.find((r) => r.task.trim().toLowerCase() === "wake up");
    const wakeItem: DraftItem = existingWake
        ? { ...existingWake, time: wakeTime }
        : {
              id: "draft-wake-up",
              task: "Wake Up",
              description: "Start your day with a clear mind.",
              imageKey: "wakeup",
              time: wakeTime,
              duration: 10,
          };

    // 2. Resolve Sleep anchor
    const existingSleep = existingRoutines.find((r) => r.task.trim().toLowerCase() === "sleep");
    const sleepItem: DraftItem = existingSleep
        ? { ...existingSleep, time: sleepTime }
        : {
              id: "draft-sleep",
              task: "Sleep",
              description: "Rest deeply and recharge.",
              imageKey: "sleep",
              time: sleepTime,
              duration: 30,
          };

    // 3. Process middle items keyed by ID and task membership
    const selectedTaskSet = new Set(
        selectedTasks
            .filter((t) => !isAnchor(t))
            .map((t) => t.trim().toLowerCase())
    );

    // Keep all existing non-anchor items whose task name is still selected
    const keptMiddleItems = existingRoutines
        .filter((r) => !isAnchor(r.task))
        .filter((r) => selectedTaskSet.has(r.task.trim().toLowerCase()));

    // Find which selected tasks don't exist in keptMiddleItems yet
    const existingTaskNames = new Set(keptMiddleItems.map((r) => r.task.trim().toLowerCase()));
    const newlyAddedTasks = selectedTasks.filter(
        (t) => !isAnchor(t) && !existingTaskNames.has(t.trim().toLowerCase())
    );

    const newlyDraftedItems: DraftItem[] = newlyAddedTasks.map((t, idx) => {
        const tmpl = allTemplates.find((x) => x.task.toLowerCase() === t.toLowerCase()) || {
            task: t,
            description: "",
            imageKey: "breathe",
            defaultTime: "09:00 AM",
            category: "morning" as const,
            minutes: 30,
        };

        return {
            id: `draft-${t.toLowerCase().replace(/[^a-z0-9]/g, "_")}-${Date.now()}-${idx}`,
            task: tmpl.task,
            description: tmpl.description,
            imageKey: tmpl.imageKey,
            time: tmpl.defaultTime,
            duration: tmpl.minutes || 30,
        };
    });

    // Detect if wake or sleep anchors changed compared to existing items
    const anchorsChanged =
        (existingWake && existingWake.time !== wakeTime) ||
        (existingSleep && existingSleep.time !== sleepTime);

    // If initial entry, new tasks were added, or anchors changed, harmonize to fit waking hours
    if (existingRoutines.length === 0 || newlyDraftedItems.length > 0 || anchorsChanged) {
        const combined = [wakeItem, ...keptMiddleItems, ...newlyDraftedItems, sleepItem];
        return harmonizeRoutines(combined, wakeTime, sleepTime);
    }

    // If user just navigated back and forward without adding tasks or changing anchors, preserve all middle items
    const wakeMin = parseToMinutes(wakeTime);
    const sortedMiddle = [...keptMiddleItems].sort(
        (a, b) =>
            (parseToMinutes(a.time) - wakeMin + 1440) % 1440 -
            (parseToMinutes(b.time) - wakeMin + 1440) % 1440
    );

    return [wakeItem, ...sortedMiddle, sleepItem];
}
