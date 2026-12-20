
export function calculateRemainingSeconds(
  targetEndTime: number | null | undefined,
  now = Date.now()
): number {
  if (!targetEndTime || typeof targetEndTime !== "number") {
    return 0;
  }
  return Math.max(0, Math.ceil((targetEndTime - now) / 1000));
}

export function formatSecondsToMMSS(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function parseTime(
  timeStr: string
): { hours: number; minutes: number; isValid: boolean } {
  if (!timeStr || typeof timeStr !== "string") {
    return { hours: 0, minutes: 0, isValid: false };
  }

  const cleanTime = timeStr.trim().toUpperCase();
  const timeRegex = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/;
  const match = cleanTime.match(timeRegex);

  if (!match) {
    return { hours: 0, minutes: 0, isValid: false };
  }

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2] || "0", 10);
  const ampm = match[3];

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return { hours: 0, minutes: 0, isValid: false };
  }

  if (ampm) {
    if (hours < 1 || hours > 12) {
      return { hours: 0, minutes: 0, isValid: false };
    }

    if (ampm === "PM" && hours !== 12) {
      hours += 12;
    } else if (ampm === "AM" && hours === 12) {
      hours = 0;
    }
  }

  return { hours, minutes, isValid: true };
}

export function timeToMinutes(timeStr: string): number {
  const { hours, minutes, isValid } = parseTime(timeStr);
  if (!isValid) {
    return Number.MAX_SAFE_INTEGER;
  }
  const adjustedHours = hours < 4 ? hours + 24 : hours;
  return adjustedHours * 60 + minutes;
}

export function minutesToTimeStr(totalMinutes: number): string {
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(m / 60);
  const mins = m % 60;
  const ampm = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${mins.toString().padStart(2, "0")} ${ampm}`;
}

export function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const { hours, minutes, isValid } = parseTime(timeStr);
  if (!isValid) return timeStr;
  const total = hours * 60 + minutes + minutesToAdd;
  return minutesToTimeStr(total);
}
