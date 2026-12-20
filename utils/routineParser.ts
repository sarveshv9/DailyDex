import { formatMinutesToTime, parseToMinutes } from "./setupRoutines";

/* ────────────────────────────────────────────────────────────────────────────
 * Types
 * ──────────────────────────────────────────────────────────────────────────── */

export interface ParsedDayBlock {
    id: string;
    task: string;
    time: string;
    duration: number;
    imageKey: string;
    description: string;
    isMajor?: boolean;
    daysOfWeek?: number[];
    timeSuggested?: boolean;
    durationSuggested?: boolean;

    // ── New (all optional, so existing consumers keep working) ──
    /** Formatted end time, e.g. "6:00 PM" */
    endTime?: string;
    /** Minutes since 00:00 of the wake day (can exceed 1440 for after-midnight) */
    startMinutes?: number;
    endMinutes?: number;
    /** high = everything stated; medium = AM/PM or duration guessed; low = position guessed */
    confidence?: "high" | "medium" | "low";
    /** Human-readable reasons for any guess, e.g. "Assumed 8:00 PM", "Placed after Work" */
    notes?: string[];
    /** Set when this block overlaps another one or runs outside wake/sleep. Both blocks are kept. */
    conflict?: string;
    /** The piece of the user's text this block came from */
    source?: string;
}

export interface ParseResult {
    blocks: ParsedDayBlock[];
    /** Things the parser could not use, e.g. a phrase it didn't understand */
    warnings: string[];
    /** Effective wake/sleep (the description can override the ones passed in) */
    wakeTime: string;
    sleepTime: string;
}

type Meridiem = "am" | "pm";
type Period = "morning" | "afternoon" | "evening" | "night";

interface RawTimeToken {
    hour: number;
    minute: number;
    meridiem?: Meridiem;
}

interface Draft {
    index: number;
    kind: "block" | "return";
    source: string;
    title: string;
    range?: { start: RawTimeToken; end: RawTimeToken };
    start?: RawTimeToken; // "at 6"
    end?: RawTimeToken; // "by 6", "until 6"
    duration: number | null;
    period: Period | null;
    cue?: { type: "after" | "before"; ref: string };
}

interface Placed {
    draft: Draft;
    task: string;
    imageKey: string;
    startAbs: number;
    endAbs: number;
    timeSuggested: boolean;
    durationSuggested: boolean;
    inferredMeridiem: boolean;
    notes: string[];
    /** placed purely "in order" (no clock time, cue or period) */
    seq: boolean;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Icons + default durations
 *
 * Matching is now WORD-based (not substring), so "restaurant" no longer matches
 * "rest", "steak" no longer matches "tea", "brunch" no longer matches "run", and
 * "home workout" no longer matches "work". The keyword that appears EARLIEST in
 * the title wins (ties go to the longer keyword).
 * ──────────────────────────────────────────────────────────────────────────── */

const IMAGE_KEY_RULES: { keywords: string[]; imageKey: string; defaultDuration: number; weak?: boolean }[] = [
    { keywords: ["home workout", "exercise", "calisthenics", "push ups", "pushups"], imageKey: "home_workout", defaultDuration: 30 },
    { keywords: ["gym", "workout", "work out", "lift", "lifting", "weights", "strength", "crossfit"], imageKey: "gym", defaultDuration: 60 },
    { keywords: ["run", "running", "jog", "jogging", "cardio", "sprint"], imageKey: "run", defaultDuration: 30 },
    { keywords: ["walk", "walking", "stroll"], imageKey: "walk", defaultDuration: 20 },
    { keywords: ["yoga", "stretch", "stretching"], imageKey: "yoga", defaultDuration: 20 },
    { keywords: ["breakfast", "brunch"], imageKey: "breakfast", defaultDuration: 25 },
    { keywords: ["lunch"], imageKey: "lunch", defaultDuration: 30 },
    { keywords: ["dinner", "supper"], imageKey: "dinner", defaultDuration: 30 },
    // weak = only used when no specific keyword matched ("cook dinner" -> dinner, not lunch)
    { keywords: ["meal", "eat", "eating", "food", "cook", "cooking", "snack"], imageKey: "lunch", defaultDuration: 30, weak: true },
    { keywords: ["coffee", "tea"], imageKey: "coffee", defaultDuration: 15 },
    { keywords: ["wfh", "work from home", "work", "working", "office", "job", "shift", "coding", "code", "meeting", "standup", "deep work", "emails", "email"], imageKey: "deep_work", defaultDuration: 60 },
    { keywords: ["study", "studying", "class", "classes", "lecture", "homework", "revision", "assignment"], imageKey: "study", defaultDuration: 60 },
    { keywords: ["family", "kids", "children", "parents", "wife", "husband"], imageKey: "family_time", defaultDuration: 60 },
    { keywords: ["read", "reading", "book"], imageKey: "read", defaultDuration: 30 },
    { keywords: ["meditate", "meditation"], imageKey: "meditate", defaultDuration: 15 },
    { keywords: ["journal", "journaling"], imageKey: "journal", defaultDuration: 15 },
    { keywords: ["shower", "bath"], imageKey: "cold_shower", defaultDuration: 15 },
    { keywords: ["skincare"], imageKey: "skincare", defaultDuration: 15 },
    { keywords: ["personal", "relax", "rest", "break", "nap", "chill", "downtime", "tv", "netflix", "movie", "series", "scroll", "scrolling", "gaming", "game", "games"], imageKey: "breathe", defaultDuration: 30, weak: true },
    { keywords: ["commute", "drive", "driving", "travel", "traveling"], imageKey: "commute", defaultDuration: 30 },
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");

const COMPILED_RULES = IMAGE_KEY_RULES.map((rule) => ({
    ...rule,
    regexes: rule.keywords.map((kw) => new RegExp(`\\b${escapeRe(kw)}(?:s|es|ed|ing)?\\b`, "i")),
}));

export function inferImageKeyAndDuration(title: string): { imageKey: string; defaultDuration: number } {
    type Hit = { rule: (typeof COMPILED_RULES)[number]; index: number; len: number };
    let best = null as Hit | null;
    for (const weakPass of [false, true]) {
        for (const rule of COMPILED_RULES) {
            if (!!rule.weak !== weakPass) continue;
            for (const re of rule.regexes) {
                const m = re.exec(title);
                if (!m) continue;
                if (!best || m.index < best.index || (m.index === best.index && m[0].length > best.len)) {
                    best = { rule, index: m.index, len: m[0].length };
                }
            }
        }
        if (best) break;
    }
    return best
        ? { imageKey: best.rule.imageKey, defaultDuration: best.rule.defaultDuration }
        : { imageKey: "star", defaultDuration: 30 };
}

export function formatDurationLabel(minutes: number): string {
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Soft "natural" windows (minutes of day) used ONLY to decide between AM and PM
 * when the user didn't say which ("dinner at 8" -> 8 PM, "meeting at 3" -> 3 PM).
 */
const ACTIVITY_WINDOWS: Record<string, [number, number]> = {
    breakfast: [300, 660],
    lunch: [660, 930],
    dinner: [1050, 1350],
    deep_work: [360, 1200],
    study: [360, 1380],
};

const BREAK_KEYS = new Set(["breakfast", "lunch", "dinner", "coffee", "breathe"]);
const CONTAINER_KEYS = new Set(["deep_work", "study", "commute"]);

/** Earliest sensible start for untimed blocks of this kind ("lunch" never lands at 8 AM). */
const ACTIVITY_START: Record<string, number> = {
    lunch: 12 * 60,
    dinner: 18 * 60,
};

/* ────────────────────────────────────────────────────────────────────────────
 * Small helpers
 * ──────────────────────────────────────────────────────────────────────────── */

const MIN_DURATION = 5;
const MAX_DURATION = 1440 - 15;
const clampDuration = (m: number) => Math.max(MIN_DURATION, Math.min(MAX_DURATION, Math.round(m)));
const timeOfDay = (abs: number) => ((abs % 1440) + 1440) % 1440;

function inPeriod(abs: number, p: Period): boolean {
    const m = timeOfDay(abs);
    switch (p) {
        case "morning": return m >= 300 && m < 720;
        case "afternoon": return m >= 720 && m < 1020;
        case "evening": return m >= 1020 && m < 1260;
        case "night": return m >= 1260 || m < 300;
    }
}

const STOP_WORDS = new Set(["the", "a", "an", "my", "of", "to", "and", "at", "in", "on", "for", "with", "some", "your"]);
function stems(s: string): string[] {
    return s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w && !STOP_WORDS.has(w))
        .map((w) => (w.length > 3 ? w.replace(/(?:ing|es|s)$/, "") : w));
}

function matchesRef(title: string, imageKey: string, refText: string): boolean {
    const refKey = inferImageKeyAndDuration(refText).imageKey;
    if (refKey !== "star" && refKey === imageKey) return true;
    const ts = stems(title);
    return stems(refText).some((w) => ts.includes(w));
}

/* ────────────────────────────────────────────────────────────────────────────
 * Input normalisation + splitting
 * ──────────────────────────────────────────────────────────────────────────── */

const WORD_HOURS: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
    seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};

const WORD_TENS: Record<string, number> = {
    twenty: 20, thirty: 30, forty: 40, fifty: 50,
};

const WORD_SMALL: Record<string, number> = {
    ...WORD_HOURS,
    thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
    seventeen: 17, eighteen: 18, nineteen: 19,
};

function parseMinuteWords(w: string): number | null {
    const parts = w.toLowerCase().trim().split(/[\s-]+/);
    if (parts.length === 1) {
        if (parts[0] in WORD_TENS) return WORD_TENS[parts[0]];
        if (parts[0] in WORD_SMALL) return WORD_SMALL[parts[0]];
        return null;
    }
    if (parts.length === 2 && parts[0] in WORD_TENS && parts[1] in WORD_HOURS && WORD_HOURS[parts[1]] <= 9) {
        return WORD_TENS[parts[0]] + WORD_HOURS[parts[1]];
    }
    return null;
}

const HOUR_WORD_RE = String.raw`(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)`;
const MIN_WORD_RE = String.raw`(?:(?:twenty|thirty|forty|fifty)(?:[\s-]+(?:one|two|three|four|five|six|seven|eight|nine))?|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|five)`;
const DUR_NUM_WORD_RE = String.raw`(?:(?:twenty|thirty|forty|fifty)(?:[\s-]+(?:one|two|three|four|five|six|seven|eight|nine))?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)`;

function normalizeSpokenNumbers(s: string): string {
    let out = s;

    // Spoken durations: "twenty minutes", "two hours", "forty five mins"
    out = out.replace(
        new RegExp(String.raw`\b(${DUR_NUM_WORD_RE})\s+(hours?|hrs?|minutes?|mins?)\b`, "gi"),
        (m, numW, unit) => {
            const n = parseMinuteWords(numW);
            return n !== null ? `${n} ${unit}` : m;
        }
    );

    // "half past seven", "quarter past eight", "quarter to nine"
    out = out.replace(new RegExp(String.raw`\bhalf\s+past\s+(${HOUR_WORD_RE})\b`, "gi"), (_m, hw) => `${WORD_HOURS[hw.toLowerCase()]}:30`);
    out = out.replace(new RegExp(String.raw`\bquarter\s+past\s+(${HOUR_WORD_RE})\b`, "gi"), (_m, hw) => `${WORD_HOURS[hw.toLowerCase()]}:15`);
    out = out.replace(new RegExp(String.raw`\bquarter\s+to\s+(${HOUR_WORD_RE})\b`, "gi"), (_m, hw) => {
        const h = WORD_HOURS[hw.toLowerCase()];
        return `${h === 1 ? 12 : h - 1}:45`;
    });

    // "seven o'clock" -> "7 o'clock"
    out = out.replace(new RegExp(String.raw`\b(${HOUR_WORD_RE})\s+o'?clock\b`, "gi"), (_m, hw) => `${WORD_HOURS[hw.toLowerCase()]} o'clock`);

    // "six thirty pm" or "at six thirty" -> "6:30 pm" / "at 6:30"
    out = out.replace(
        new RegExp(String.raw`\b(${HOUR_WORD_RE})\s+(${MIN_WORD_RE})(?=\s*(?:am|pm)\b)`, "gi"),
        (m, hw, mw) => {
            const h = WORD_HOURS[hw.toLowerCase()];
            const min = parseMinuteWords(mw);
            return min !== null ? `${h}:${String(min).padStart(2, "0")}` : m;
        }
    );
    out = out.replace(
        new RegExp(String.raw`\b(at|by|from|to|until|till|around|about|before|after)\s+(${HOUR_WORD_RE})\s+(${MIN_WORD_RE})\b`, "gi"),
        (m, prep, hw, mw) => {
            const h = WORD_HOURS[hw.toLowerCase()];
            const min = parseMinuteWords(mw);
            return min !== null ? `${prep} ${h}:${String(min).padStart(2, "0")}` : m;
        }
    );

    // "seven am" / "seven pm"
    out = out.replace(
        new RegExp(String.raw`\b(${HOUR_WORD_RE})\s*(am|pm)\b`, "gi"),
        (_m, hw, mer) => `${WORD_HOURS[hw.toLowerCase()]}${mer.toLowerCase()}`
    );

    // "nine to five" / "from nine to five"
    out = out.replace(
        new RegExp(String.raw`\b(${HOUR_WORD_RE})\s+(to|until|till|-)\s+(${HOUR_WORD_RE})\b`, "gi"),
        (_m, h1, sep, h2) => `${WORD_HOURS[h1.toLowerCase()]} ${sep} ${WORD_HOURS[h2.toLowerCase()]}`
    );

    // "at seven", "by ten", "around eight" (not followed by a duration unit)
    out = out.replace(
        new RegExp(String.raw`\b(at|by|from|until|till|around|before|after)\s+(${HOUR_WORD_RE})\b(?!\s*(?:hours?|hrs?|minutes?|mins?|times?|days?|weeks?|months?|years?|x\b))`, "gi"),
        (_m, prep, hw) => `${prep} ${WORD_HOURS[hw.toLowerCase()]}`
    );

    return out;
}

function normalizeInput(s: string): string {
    const pre = s
        .replace(/[’‘]/g, "'")
        .replace(/(\d)\s*([ap])\.m\.?/gi, "$1$2m") // 9 a.m. -> 9am
        .replace(/\b([ap])\.m\.?/gi, "$1m")
        .replace(/\bbetween\s+([a-z0-9:.]+\s*(?:am|pm)?)\s+and\s+([a-z0-9:.]+\s*(?:am|pm)?)/gi, "from $1 to $2");

    return normalizeSpokenNumbers(pre)
        .replace(/(?:\bat\s+)?(\d{1,2})\s*o'?clock/gi, "at $1")
        .replace(/\bhalf\s+past\s+(\d{1,2})\b/gi, "$1:30")
        .replace(/\bquarter\s+past\s+(\d{1,2})\b/gi, "$1:15")
        .replace(/\bquarter\s+to\s+(\d{1,2})\b/gi, (_m, h) => `${Number(h) === 1 ? 12 : Number(h) - 1}:45`)
        .replace(/(\d)\s*ish\b/gi, "$1")
        .replace(/~\s*(\d)/g, "around $1")
        .replace(/\b12\s*noon\b/gi, "noon")
        .replace(/[ \t]+/g, " ");
}

const ACTIVITY_WORDS = Array.from(
    new Set([
        ...IMAGE_KEY_RULES.flatMap((r) => r.keywords).filter((k) => !k.includes(" ")),
        "go", "have", "take", "do", "start", "finish", "wake", "sleep", "head", "get",
    ])
).join("|");

const SPLIT_REGEX = new RegExp(
    [
        String.raw`[\n,;]+`,
        String.raw`\.\s+`,
        String.raw`\b(?:and\s+then|then|followed\s+by|after\s+that|afterwards)\b`,
        // "work 10 to 6 with a lunch break at noon" -> two activities
        String.raw`\bwith\s+an?\s+(?=(?:\w+\s+)?break\b)`,
        // "and" splits when a new clause/subject/time/activity follows (keeps "mac and cheese", "1 hour and 30 minutes")
        String.raw`\band\s+(?=(?:i\b|i'll\b|i'm\b|we\b|we'll\b|my\b|at\s+\d|noon\b|midnight\b|\d{1,2}(?::\d{2})?\s*(?:am|pm|to\b|-)|(?:${ACTIVITY_WORDS})\b))`,
    ].join("|"),
    "i"
);

/* ────────────────────────────────────────────────────────────────────────────
 * Time tokens
 * ──────────────────────────────────────────────────────────────────────────── */

const TIME_STRICT = String.raw`(?:\bnoon\b|\bmidnight\b|\d{1,2}[:.]\d{2}(?:\s*(?:am|pm)(?![a-z]))?|\d{1,2}\s*(?:am|pm)(?![a-z]))`;
const TIME_ANY = String.raw`(?:${TIME_STRICT}|\d{1,2})`;
const UNITS = String.raw`times?|x|hours?|hrs?|minutes?|mins?|km|kms|miles?|reps?|sets?|pages?|people|persons?|days?|weeks?|months?|years?|%|percent|kgs?|lbs?|books?|chapters?|episodes?|rounds?|laps?|items?|things?`;
const NOT_UNIT = String.raw`(?!\d|[:.]\d|\s*(?:${UNITS})(?![a-z]))`;

const RANGE_REGEX = new RegExp(
    String.raw`(?:\bfrom\s+)?(?<![\d:.])(${TIME_ANY})\s*(?:-|\u2013|\u2014|\bto\b|\buntil\b|\btill\b)\s*(${TIME_ANY})${NOT_UNIT}`,
    "i"
);
const PREP = String.raw`(?:\b(at|by|before|until|till|from|after|around)\s+|@\s*)`;
const STRICT_SINGLE = new RegExp(String.raw`${PREP}?(?<![\d:.])(${TIME_STRICT})(?![\d:])`, "i");
const BARE_WITH_PREP = new RegExp(String.raw`${PREP}(\d{1,2})${NOT_UNIT}`, "i");
const NON_TIME_PRECEDERS = new Set([
    "chapter", "page", "pages", "ch", "level", "part", "episode", "ep", "day", "week", "room", "unit",
    "lesson", "number", "no", "track", "set", "round", "floor", "route", "gate", "platform", "step",
]);

function parseRawTimeToken(token: string): RawTimeToken | null {
    const norm = token.trim().toLowerCase();
    if (norm === "noon") return { hour: 12, minute: 0, meridiem: "pm" };
    if (norm === "midnight") return { hour: 12, minute: 0, meridiem: "am" };

    const match = norm.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);
    if (!match) return null;

    const hour = parseInt(match[1], 10);
    const minute = match[2] ? parseInt(match[2], 10) : 0;
    const meridiem = match[3] as Meridiem | undefined;

    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    if (meridiem && (hour < 1 || hour > 12)) return null;
    return { hour, minute, meridiem };
}

/** Every absolute-minute reading of a token over today and tomorrow. */
function candidatesFor(tok: RawTimeToken): { values: number[]; ambiguous: boolean } {
    const { hour, minute, meridiem } = tok;
    let base: number[];
    let ambiguous = false;
    if (meridiem === "am") base = [(hour % 12) * 60 + minute];
    else if (meridiem === "pm") base = [((hour % 12) + 12) * 60 + minute];
    else if (hour === 0 || hour > 12) base = [hour * 60 + minute];
    else {
        base = [(hour % 12) * 60 + minute, ((hour % 12) + 12) * 60 + minute];
        ambiguous = true;
    }
    const values: number[] = [];
    for (const b of base) values.push(b, b + 1440);
    return { values: values.sort((a, b) => a - b), ambiguous };
}

/* ────────────────────────────────────────────────────────────────────────────
 * Per-segment extraction (duration, time, period, relative cue, title)
 * ──────────────────────────────────────────────────────────────────────────── */

function extractDuration(seg: string): { minutes: number | null; stripped: string } {
    const lead = String.raw`(?:\b(?:for|about|around|roughly)\s+)?`;
    const patterns: { re: RegExp; calc: (m: RegExpMatchArray) => number }[] = [
        { re: new RegExp(lead + String.raw`\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s*(?:and\s*)?(\d+)\s*(?:minutes?|mins?|m)\b`, "i"), calc: (m) => parseFloat(m[1]) * 60 + parseInt(m[2], 10) },
        { re: new RegExp(lead + String.raw`\b(\d+)h(\d{2})\b`, "i"), calc: (m) => parseInt(m[1], 10) * 60 + parseInt(m[2], 10) },
        { re: new RegExp(lead + String.raw`\b(\d+(?:\.\d+)?|an?|one)\s*(?:and\s+a\s+half|and\s+half|&\s*a\s*half)\s*(?:hours?|hrs?)\b`, "i"), calc: (m) => (/^\d/.test(m[1]) ? parseFloat(m[1]) : 1) * 60 + 30 },
        { re: new RegExp(lead + String.raw`\bhalf\s+(?:an?\s+)?hour\b`, "i"), calc: () => 30 },
        { re: new RegExp(lead + String.raw`\ba\s+couple\s+(?:of\s+)?hours?\b`, "i"), calc: () => 120 },
        { re: new RegExp(lead + String.raw`\b(?:an?|one)\s+hour\b`, "i"), calc: () => 60 },
        { re: new RegExp(lead + String.raw`\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b|` + lead + String.raw`\b(\d+(?:\.\d+)?)h\b`, "i"), calc: (m) => parseFloat(m[1] ?? m[2]) * 60 },
        { re: new RegExp(lead + String.raw`\b(\d+)\s*(?:minutes?|mins?)\b|` + lead + String.raw`\b(\d+)m\b`, "i"), calc: (m) => parseInt(m[1] ?? m[2], 10) },
    ];
    for (const p of patterns) {
        const m = seg.match(p.re);
        if (m) return { minutes: clampDuration(p.calc(m)), stripped: seg.replace(m[0], " ") };
    }
    return { minutes: null, stripped: seg };
}

function extractRange(seg: string): { start: RawTimeToken; end: RawTimeToken; stripped: string } | null {
    const m = seg.match(RANGE_REGEX);
    if (!m) return null;
    const start = parseRawTimeToken(m[1]);
    const end = parseRawTimeToken(m[2]);
    if (!start || !end) return null;
    return { start, end, stripped: seg.replace(m[0], " ") };
}

function extractSingleTime(seg: string): { tok: RawTimeToken; role: "start" | "end"; stripped: string } | null {
    const roleOf = (prep?: string): "start" | "end" =>
        prep && ["by", "before", "until", "till"].includes(prep.toLowerCase()) ? "end" : "start";

    let m = seg.match(STRICT_SINGLE);
    if (m) {
        const tok = parseRawTimeToken(m[2]);
        if (tok) return { tok, role: roleOf(m[1]), stripped: seg.replace(m[0], " ") };
    }

    m = seg.match(BARE_WITH_PREP);
    if (m) {
        const tok = parseRawTimeToken(m[2]);
        if (tok && tok.hour >= 1) return { tok, role: roleOf(m[1]), stripped: seg.replace(m[0], " ") };
    }

    // "dinner 8" (bare number at the very end), but not "chapter 3" / "page 12"
    m = seg.match(/(?:^|\s)(\d{1,2})$/);
    if (m && m.index !== undefined) {
        const before = seg.slice(0, m.index).trim().split(/\s+/).pop()?.toLowerCase() ?? "";
        const tok = parseRawTimeToken(m[1]);
        if (tok && tok.hour >= 1 && before && !NON_TIME_PRECEDERS.has(before)) {
            return { tok, role: "start", stripped: seg.slice(0, m.index) };
        }
    }

    // "7 breakfast", "6 run" (bare number at the very start), but not "10 push ups" / "2 books"
    const t = seg.trim();
    m = t.match(/^(\d{1,2})\s+(?=[a-z])/i);
    if (m) {
        const rest = t.slice(m[0].length);
        const tok = parseRawTimeToken(m[1]);
        const looksLikeCount = new RegExp(`^(?:${UNITS}|push|pull|sit|squats?|burpees?|jumping)(?![a-z])`, "i").test(rest);
        if (tok && tok.hour >= 1 && tok.hour <= 12 && !looksLikeCount) {
            return { tok, role: "start", stripped: rest };
        }
    }
    return null;
}

const PERIOD_PATTERNS: { re: RegExp; period: Period }[] = [
    { re: /\b(?:late\s+at\s+night|at\s+night|late\s+night|before\s+(?:going\s+to\s+)?(?:bed|sleep|sleeping)|before\s+bedtime)\b/i, period: "night" },
    { re: /\btonight\b/i, period: "evening" },
    { re: /\b(?:(?:in|during)\s+the\s+|this\s+)?morning\b/i, period: "morning" },
    { re: /\b(?:(?:in|during)\s+the\s+|this\s+)?afternoon\b/i, period: "afternoon" },
    { re: /\b(?:(?:in|during)\s+the\s+|this\s+)?evening\b/i, period: "evening" },
];

function extractPeriod(seg: string): { period: Period | null; stripped: string } {
    for (const p of PERIOD_PATTERNS) {
        const m = seg.match(p.re);
        if (m) return { period: p.period, stripped: seg.replace(m[0], " ") };
    }
    return { period: null, stripped: seg };
}

const REF_SUFFIX = new Set(["out", "up", "home", "session", "class", "meeting", "time", "shift", "call", "break"]);
const CUE_REGEX = /\b(after|before|post|following)\s+(?:(?:the|my|your|i|we)\s+)*([a-z]+)(\s+[a-z]+)?/i;

/** "dinner after work" -> cue {after, "work"}, remaining "dinner" */
function extractCue(seg: string): { cue?: { type: "after" | "before"; ref: string }; stripped: string } {
    const m = seg.match(CUE_REGEX);
    if (!m) return { stripped: seg };
    const word1 = m[2].toLowerCase();
    const word2 = (m[3] ?? "").trim().toLowerCase();
    const useWord2 = !!word2 && REF_SUFFIX.has(word2);
    const used = useWord2 ? m[0] : m[0].slice(0, m[0].length - (m[3] ?? "").length);
    if (["that", "this", "it", "then"].includes(word1)) return { stripped: seg.replace(used, " ") };
    const type = m[1].toLowerCase() === "before" ? "before" : "after";
    return { cue: { type, ref: useWord2 ? `${word1} ${word2}` : word1 }, stripped: seg.replace(used, " ") };
}

const UPPER_ACRONYMS = new Set(["wfh", "tv", "hr", "ui", "ux", "qa", "ai", "hiit", "ceo", "vpn", "pt"]);
const SMALL_WORDS = new Set(["of", "and", "to", "in", "on", "at", "for", "with", "the", "a", "an", "from", "by", "or"]);

function buildTitle(raw: string): string {
    let t = raw
        .replace(/[^a-zA-Z0-9\s/&'-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    // Only trim glue words from the EDGES. Words in the middle ("Work From Home", "Call My Mom") are kept.
    const LEAD =
        /^(?:(?:and|then|also|so|next|tomorrow|today|usually|normally|always|generally|typically|just|first|finally|later|maybe|probably|start|starting|begin|i|i'd|id|i'll|i'm|ill|im|we|we'll|we're|will|would|like\s+to|plan\s+to|planning\s+to|want\s+to|going\s+to|gonna|need\s+to|have\s+to|got\s+to|gotta|should|to|go|have|having|do|doing|take|got|my|the|a|an|some|at|by|from|for|around|about|until|till|after|before|-)\s+)+/i;
    const TRAIL = /(?:\s+(?:and|then|at|by|from|for|to|until|till|around|about|in|on|the|a|an|my|of|with|-))+$/i;

    const stripped = t.replace(LEAD, "").replace(TRAIL, "").trim();
    t = stripped;
    if (!t || /^(?:and|then|at|by|from|for|to|in|on|the|a|an|my|of|with|go|have|do|take|i)$/i.test(t)) return "";
    // needs at least one real word ("123", "25 to 30" are not activities)
    if (!t.split(" ").some((w) => /[a-z]{2}/i.test(w) && !SMALL_WORDS.has(w.toLowerCase()))) return "";

    return t
        .split(" ")
        .map((word, i) => {
            const lower = word.toLowerCase();
            if (UPPER_ACRONYMS.has(lower)) return lower.toUpperCase();
            if (i > 0 && SMALL_WORDS.has(lower)) return lower;
            return word.charAt(0).toUpperCase() + word.slice(1);
        })
        .join(" ");
}

/**
 * Pure "getting home" phrases ("come home", "go home", "get back home", "reach home").
 * These describe the transition between activities, not an activity. When they carry no
 * time or duration they are skipped; the next block simply follows the previous one.
 */
const TRANSIT_ONLY =
    /^(?:(?:come|coming|get|getting|reach|reaching|arrive|arriving|return|returning|head|heading|go|going|be|am)\s+)?(?:back\s+)?(?:home|back)$/i;

const RETURN_CUE = /^(?:i\s+)?(?:(?:come|coming|get|getting)\s+back|back\s+home|back|home|return|finish|end|be\s+home)\s*(?:home\s*)?(?:by|at|around)\b/i;

function parseSegment(rawSeg: string): Draft {
    const source = rawSeg.trim().replace(/[.!?]+$/, "").trim();
    const draft: Draft = { index: 0, kind: "block", source, title: "", duration: null, period: null };

    if (RETURN_CUE.test(source)) {
        const t = extractSingleTime(source);
        if (t) return { ...draft, kind: "return", end: t.tok };
    }

    let rest = source;

    const range = extractRange(rest);
    if (range) {
        draft.range = { start: range.start, end: range.end };
        rest = range.stripped;
    }

    const dur = extractDuration(rest);
    draft.duration = dur.minutes;
    rest = dur.stripped;

    if (!range) {
        const single = extractSingleTime(rest);
        if (single) {
            if (single.role === "end") draft.end = single.tok;
            else draft.start = single.tok;
            rest = single.stripped;
        }
    }

    const per = extractPeriod(rest);
    draft.period = per.period;
    rest = per.stripped;

    const cue = extractCue(rest);
    if (cue.cue) draft.cue = cue.cue;
    rest = cue.stripped;

    draft.title = buildTitle(rest);
    return draft;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Wake / sleep anchors written inside the description ("wake up at 6:30", "sleep at 11")
 * ──────────────────────────────────────────────────────────────────────────── */

const ANCHOR_LEAD = String.raw`^(?:(?:i|then|and|also|so|finally|usually|normally|always|generally|typically|just|first|tomorrow|today|later)\s+)*(?:(?:i'll|i will)\s+)?`;
const WAKE_ANCHOR = new RegExp(ANCHOR_LEAD + String.raw`(?:(?:wake|woke|waking|get|getting)\s*up\b|(?:up|awake|wake)(?=\s+(?:at|by|around)\s+\d))`, "i");
const SLEEP_ANCHOR = new RegExp(
    ANCHOR_LEAD + String.raw`(?:(?:go|going|head|heading)\s+to\s+(?:bed|sleep)|bed\s*time|lights\s+out|sleep|sleeping|hit\s+the\s+(?:bed|sack)|bed(?=\s+(?:(?:at|by|around)\s+)?\d))\b`,
    "i"
);

/* ────────────────────────────────────────────────────────────────────────────
 * Multi-time run-on speech splitter
 * ──────────────────────────────────────────────────────────────────────────── */

interface TimeSpan {
    start: number;
    end: number;
}

function findTimeSpans(seg: string): TimeSpan[] {
    const spans: TimeSpan[] = [];
    const overlaps = (s: number, e: number) => spans.some((sp) => s < sp.end && e > sp.start);

    const rangeRe = new RegExp(RANGE_REGEX.source, "gi");
    let m: RegExpExecArray | null;
    while ((m = rangeRe.exec(seg)) !== null) {
        if (parseRawTimeToken(m[1]) && parseRawTimeToken(m[2])) {
            spans.push({ start: m.index, end: m.index + m[0].length });
        }
    }

    for (const src of [STRICT_SINGLE.source, BARE_WITH_PREP.source]) {
        const re = new RegExp(src, "gi");
        while ((m = re.exec(seg)) !== null) {
            const s = m.index;
            const e = m.index + m[0].length;
            if (overlaps(s, e)) continue;
            const tok = parseRawTimeToken(m[2]);
            if (tok && (src === STRICT_SINGLE.source || tok.hour >= 1)) {
                spans.push({ start: s, end: e });
            }
        }
    }

    return spans.sort((a, b) => a.start - b.start);
}

const TRAILING_MOD_RE =
    /^\s*(?:(?:for|about|around|roughly)\s+\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?|m)\b|(?:in|during)\s+the\s+(?:morning|afternoon|evening)\b|at\s+night\b|tonight\b)/i;

function splitMultiTimeSegments(seg: string): string[] {
    const out: string[] = [];
    let rest = seg.trim();

    for (let guard = 0; guard < 20 && rest; guard++) {
        const spans = findTimeSpans(rest);
        if (spans.length < 2) {
            out.push(rest);
            break;
        }
        const t0 = spans[0];
        const t1 = spans[1];
        const prefix = rest.slice(0, t0.start).trim();
        let cut: number;

        if (prefix.length > 0) {
            cut = t0.end;
            const tailMod = rest.slice(cut, t1.start).match(TRAILING_MOD_RE);
            if (tailMod) {
                cut += tailMod[0].length;
            }
        } else {
            cut = t1.start;
        }

        if (cut <= 0 || cut >= rest.length) {
            out.push(rest);
            break;
        }

        const head = rest.slice(0, cut).trim();
        if (head) out.push(head);
        rest = rest.slice(cut).trim();
    }

    return out;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Main parser
 * ──────────────────────────────────────────────────────────────────────────── */

export function parseRoutineDescriptionDetailed(
    input: string,
    wakeTimeStr: string,
    sleepTimeStr: string
): ParseResult {
    const warnings: string[] = [];
    const text = normalizeInput(input.trim());

    let wakeMin = parseToMinutes(wakeTimeStr);
    let sleepRaw = parseToMinutes(sleepTimeStr) % 1440;

    const empty: ParseResult = { blocks: [], warnings, wakeTime: wakeTimeStr, sleepTime: sleepTimeStr };
    if (!text) return empty;

    let segments = text
        .split(SPLIT_REGEX)
        .flatMap((s) => splitMultiTimeSegments(s))
        .map((s) => s.trim())
        .filter(Boolean);

    /* ── 1. Pull wake/sleep anchors out of the text ───────────────────────── */
    let wakeOverridden = false;
    let sleepOverridden = false;
    segments = segments.filter((seg) => {
        const isWake = WAKE_ANCHOR.test(seg);
        const isSleep = !isWake && SLEEP_ANCHOR.test(seg);
        if (!isWake && !isSleep) return true;

        const noDuration = extractDuration(seg).minutes === null;
        const t = extractSingleTime(seg);
        if (t && noDuration) {
            const vals = candidatesFor(t.tok).values.filter((v) => v < 1440);
            if (isWake) {
                wakeMin = vals.find((v) => v >= 180 && v < 780) ?? vals[0];
                wakeOverridden = true;
            } else {
                sleepRaw = vals.find((v) => v >= 1080 || v < 300) ?? vals[vals.length - 1];
                sleepOverridden = true;
            }
        }
        return false; // anchors never become blocks
    });
    let sleepMin = sleepRaw;
    while (sleepMin <= wakeMin) sleepMin += 1440;

    if (wakeOverridden) warnings.push(`Using wake-up time ${formatMinutesToTime(wakeMin)} from your description.`);
    if (sleepOverridden) warnings.push(`Using sleep time ${formatMinutesToTime(sleepMin)} from your description.`);

    /* ── 2. Segment -> Draft (empty-title segments like "after work," carry onto the next) ── */
    const drafts: Draft[] = [];
    let carry: Draft | null = null;

    for (const seg of segments) {
        const d = parseSegment(seg);

        if (carry && d.kind === "block") {
            if (!d.range && !d.start && !d.end) {
                d.range = carry.range;
                d.start = carry.start;
                d.end = carry.end;
            }
            if (d.duration === null) d.duration = carry.duration;
            if (!d.period) d.period = carry.period;
            if (!d.cue) d.cue = carry.cue;
            d.source = `${carry.source}, ${d.source}`;
            carry = null;
        }

        if (
            d.kind === "block" &&
            TRANSIT_ONLY.test(d.title) &&
            !d.range && !d.start && !d.end && d.duration === null
        ) {
            continue; // keep any pending carry (e.g. "after work, come home, gym")
        }

        if (d.kind === "block" && !d.title) {
            const hasInfo = d.range || d.start || d.end || d.period || d.cue || d.duration !== null;
            if (hasInfo) carry = d;
            else if (seg.replace(/[^a-z]/gi, "").length >= 3) warnings.push(`Couldn't understand "${seg}".`);
            continue;
        }

        d.index = drafts.length;
        drafts.push(d);
    }
    if (carry) warnings.push(`Couldn't tell what to schedule for "${carry.source}".`);

    /* ── 3. Placement ─────────────────────────────────────────────────────── */
    const placed: (Placed | undefined)[] = new Array(drafts.length).fill(undefined);
    const fmt = formatMinutesToTime;

    const prevPlaced = (idx: number): Placed | undefined => {
        for (let j = idx - 1; j >= 0; j--) if (placed[j]) return placed[j];
        return undefined;
    };
    const prevEndOf = (idx: number) => prevPlaced(idx)?.endAbs ?? wakeMin;

    /** Choose the most plausible absolute time for a clock token using context. */
    const chooseClock = (
        tok: RawTimeToken,
        cursor: number,
        period: Period | null,
        imageKey: string
    ): { abs: number; inferred: boolean } => {
        const { values, ambiguous } = candidatesFor(tok);
        const win = ACTIVITY_WINDOWS[imageKey];
        let bestScore = -Infinity;
        let bestAbs = values[0];
        for (const c of values) {
            let s = 0;
            if (c < wakeMin) s -= 8;
            else if (c > sleepMin) s -= 12; // next-day readings are the last resort
            if (period && inPeriod(c, period)) s += 12; // an explicit "in the morning" beats the wake-time penalty
            if (win) {
                const m = timeOfDay(c);
                if (m >= win[0] && m < win[1]) s += 4;
            }
            if (c >= cursor) s += 2;
            s -= (c >= cursor ? c - cursor : 1440 + (cursor - c)) / 10000;
            if (s > bestScore) {
                bestScore = s;
                bestAbs = c;
            }
        }
        return { abs: bestAbs, inferred: ambiguous };
    };

    const firstAfter = (tok: RawTimeToken, after: number): number =>
        candidatesFor(tok).values.find((v) => v > after) ?? after + 60;

    const periodWindow = (p: Period, dur: number): [number, number] => {
        switch (p) {
            case "morning": return [wakeMin + 15, Math.max(720, wakeMin + 60)];
            case "afternoon": return [780, 1020];
            case "evening": return [1080, 1260];
            case "night": return [Math.max(wakeMin + 15, sleepMin - dur - 15), sleepMin];
        }
    };

    const finalize = (
        d: Draft,
        imageKey: string,
        startAbs: number,
        dur: number,
        flags: Partial<Placed> & { notes?: string[] }
    ): Placed => ({
        draft: d,
        task: d.title,
        imageKey,
        startAbs,
        endAbs: startAbs + dur,
        timeSuggested: false,
        durationSuggested: d.duration === null,
        inferredMeridiem: false,
        notes: [],
        seq: false,
        ...flags,
    });

    const placeSequential = (d: Draft, extraNote?: string): Placed => {
        const { imageKey, defaultDuration } = inferImageKeyAndDuration(d.title);
        const dur = d.duration ?? defaultDuration;
        const prevEnd = prevEndOf(d.index);
        const notes: string[] = [];
        let start = prevEnd;
        let pureSequence = false;

        if (d.period) {
            const [ws, we] = periodWindow(d.period, dur);
            start = d.period === "night" ? we - dur - 15 : prevEnd >= ws && prevEnd + dur <= we ? prevEnd : ws;
            if (d.period === "night") start = Math.max(wakeMin + 15, sleepMin - dur - 15);
            notes.push(`Placed in the ${d.period === "night" ? "late evening" : d.period}`);
        } else {
            const as = ACTIVITY_START[imageKey];
            if (as !== undefined && start < as) {
                start = as;
                notes.push("Placed at a typical time");
            } else if (prevPlaced(d.index)) {
                notes.push(`Placed after ${prevPlaced(d.index)!.task}`);
                pureSequence = true;
            } else {
                notes.push("Placed at the start of your day");
                pureSequence = true;
            }
        }
        if (extraNote) notes.push(extraNote);
        return finalize(d, imageKey, start, dur, { timeSuggested: true, notes, seq: pureSequence });
    };

    const findRef = (d: Draft): Placed | undefined => {
        if (!d.cue) return undefined;
        const cands = placed.filter((p): p is Placed => !!p && p.draft.index !== d.index && matchesRef(p.task, p.imageKey, d.cue!.ref));
        if (!cands.length) return undefined;
        const earlier = cands.filter((p) => p.draft.index < d.index).sort((a, b) => b.draft.index - a.draft.index);
        const later = cands.filter((p) => p.draft.index > d.index).sort((a, b) => a.draft.index - b.draft.index);
        return d.cue.type === "after" ? earlier[0] ?? later[0] : later[0] ?? earlier[0];
    };

    const refersToWake = (ref: string) => /^(wak|get(?:ting)?\s*up|woke)/i.test(ref);

    const placeWithCue = (d: Draft, ref: Placed | "wake"): Placed => {
        const { imageKey, defaultDuration } = inferImageKeyAndDuration(d.title);
        const dur = d.duration ?? defaultDuration;
        const notes: string[] = [];
        let start: number;

        if (ref === "wake") {
            start = wakeMin;
            notes.push("Placed right after you wake up");
        } else if (d.cue!.type === "after") {
            start = ref.endAbs;
            const as = ACTIVITY_START[imageKey];
            if (as !== undefined && start < as) start = as;
            if (d.period) {
                const [ws] = periodWindow(d.period, dur);
                start = Math.max(start, ws);
            }
            notes.push(`Placed after ${ref.task}`);
        } else {
            start = ref.startAbs - dur;
            notes.push(`Placed before ${ref.task}`);
        }
        return finalize(d, imageKey, start, dur, { timeSuggested: true, notes });
    };

    const placeTimed = (d: Draft): Placed => {
        const { imageKey, defaultDuration } = inferImageKeyAndDuration(d.title);
        const cursor = prevEndOf(d.index);
        const notes: string[] = [];

        if (d.range) {
            const { start: sTok, end: eTok } = d.range;
            let startAbs: number;
            let inferred = false;
            let endAbs: number;

            const startAmbiguous = candidatesFor(sTok).ambiguous;
            if (startAmbiguous && eTok.meridiem) {
                // "10 to 2pm": resolve the end first, then the closest start before it
                endAbs = chooseClock(eTok, cursor, d.period, imageKey).abs;
                const below = candidatesFor(sTok).values.filter((v) => v < endAbs).sort((a, b) => b - a);
                startAbs = below[0] ?? endAbs - 60;
                inferred = true;
            } else {
                const s = chooseClock(sTok, cursor, d.period, imageKey);
                startAbs = s.abs;
                inferred = s.inferred;
                endAbs = firstAfter(eTok, startAbs);
            }
            const dur = Math.max(MIN_DURATION, Math.min(1440 - 30, endAbs - startAbs));
            if (inferred) notes.push(`Assumed ${fmt(startAbs)} – ${fmt(startAbs + dur)}`);
            return finalize(d, imageKey, startAbs, dur, { durationSuggested: false, inferredMeridiem: inferred, notes });
        }

        const dur = d.duration ?? defaultDuration;

        if (d.start) {
            const s = chooseClock(d.start, cursor, d.period, imageKey);
            if (s.inferred) notes.push(`Assumed ${fmt(s.abs)}`);
            if (d.duration === null) notes.push(`Assumed duration ${formatDurationLabel(dur)}`);
            return finalize(d, imageKey, s.abs, dur, { inferredMeridiem: s.inferred, notes });
        }

        // deadline: "finish work by 5", "work until 6"
        const e = chooseClock(d.end!, cursor, d.period, imageKey);
        let startAbs: number;
        let duration = dur;
        if (d.duration !== null) {
            startAbs = e.abs - dur;
        } else if (cursor < e.abs - MIN_DURATION) {
            startAbs = cursor;
            duration = e.abs - cursor;
        } else {
            startAbs = e.abs - dur;
        }
        notes.push(`Ends by ${fmt(e.abs)}`);
        return finalize(d, imageKey, startAbs, duration, {
            timeSuggested: true,
            durationSuggested: d.duration === null && !(cursor < e.abs - MIN_DURATION),
            inferredMeridiem: e.inferred,
            notes,
        });
    };

    const deferred: Draft[] = [];

    // Pass 1: text order
    for (const d of drafts) {
        if (d.kind === "return") {
            const prev = prevPlaced(d.index);
            if (!prev) {
                warnings.push(`Couldn't tell what "${d.source}" refers to.`);
                continue;
            }
            const endAbs = firstAfter(d.end!, prev.startAbs);
            prev.endAbs = endAbs;
            prev.durationSuggested = false;
            prev.notes = prev.notes.filter((n) => !n.startsWith("Assumed duration"));
            continue;
        }

        if (d.range || d.start || d.end) {
            placed[d.index] = placeTimed(d);
            continue;
        }

        if (d.cue) {
            if (d.cue.type === "after" && refersToWake(d.cue.ref)) {
                placed[d.index] = placeWithCue(d, "wake");
                continue;
            }
            const ref = findRef(d);
            if (ref) {
                placed[d.index] = placeWithCue(d, ref);
                continue;
            }
            const forwardExists = drafts.some(
                (o) => o.index > d.index && o.kind === "block" && !placed[o.index] && matchesRef(o.title, inferImageKeyAndDuration(o.title).imageKey, d.cue!.ref)
            );
            if (forwardExists) {
                deferred.push(d);
                continue;
            }
            // "relax after dinner" when no dinner was listed: use a typical dinner/lunch time
            const refKey = inferImageKeyAndDuration(d.cue.ref);
            if (d.cue.type === "after" && ACTIVITY_START[refKey.imageKey] !== undefined) {
                const { imageKey, defaultDuration } = inferImageKeyAndDuration(d.title);
                const dur = d.duration ?? defaultDuration;
                const typicalEnd = ACTIVITY_START[refKey.imageKey] + refKey.defaultDuration;
                placed[d.index] = finalize(d, imageKey, Math.max(typicalEnd, prevEndOf(d.index)), dur, {
                    timeSuggested: true,
                    notes: [`Placed after a typical ${d.cue.ref} time`],
                });
                continue;
            }
            warnings.push(`Couldn't find "${d.cue.ref}" in your day, so "${d.title}" was placed in order instead.`);
        }

        placed[d.index] = placeSequential(d);
    }

    // Pass 2: forward references ("gym before dinner, dinner at 8")
    let queue = deferred.slice();
    for (let round = 0; round < drafts.length && queue.length; round++) {
        const still: Draft[] = [];
        for (const d of queue) {
            const ref = findRef(d);
            if (ref) placed[d.index] = placeWithCue(d, ref);
            else still.push(d);
        }
        if (still.length === queue.length) break;
        queue = still;
    }
    for (const d of queue) {
        warnings.push(`Couldn't find "${d.cue!.ref}" in your day, so "${d.title}" was placed in order instead.`);
        placed[d.index] = placeSequential(d);
    }

    /* ── 3b. Squeeze guessed blocks that would spill into the next timed block ──
     * "brush teeth, get ready, breakfast 7.30" -> the two untimed blocks share the
     * gap before 7:30 instead of overlapping it. Only blocks whose duration was
     * guessed are shortened; a duration the user typed is never changed. */
    {
        const order = placed.filter((p): p is Placed => !!p);
        let i = 0;
        while (i < order.length) {
            if (!order[i].seq) { i++; continue; }
            let j = i;
            while (j < order.length && order[j].seq) j++;
            const run = order.slice(i, j);
            const next = order[j];
            if (next && run.every((p) => p.durationSuggested)) {
                const runStart = run[0].startAbs;
                const runEnd = run[run.length - 1].endAbs;
                const avail = next.startAbs - runStart;
                if (runEnd > next.startAbs && avail >= run.length * MIN_DURATION) {
                    const total = run.reduce((a, p) => a + (p.endAbs - p.startAbs), 0);
                    const sizes = run.map((p) => Math.max(MIN_DURATION, Math.floor(((p.endAbs - p.startAbs) * avail) / total)));
                    const used = sizes.slice(0, -1).reduce((a, b) => a + b, 0);
                    sizes[sizes.length - 1] = avail - used;
                    if (sizes[sizes.length - 1] < MIN_DURATION) sizes.fill(Math.floor(avail / run.length));
                    let t = runStart;
                    run.forEach((p, k) => {
                        p.startAbs = t;
                        p.endAbs = t + sizes[k];
                        t += sizes[k];
                        p.notes.push(`Shortened to fit before ${next.task}`);
                    });
                }
            }
            i = j;
        }
    }

    /* ── 4. Sort, flag conflicts, build output ────────────────────────────── */
    const list = placed.filter((p): p is Placed => !!p).sort((a, b) => a.startAbs - b.startAbs || a.draft.index - b.draft.index);
    const rangeLabel = (p: Placed) => `${fmt(p.startAbs)} – ${fmt(p.endAbs)}`;

    const blocks: ParsedDayBlock[] = list.map((p) => {
        const issues: string[] = [];
        for (const o of list) {
            if (o === p) continue;
            if (!(p.startAbs < o.endAbs && o.startAbs < p.endAbs)) continue;
            // A meal/coffee/break that sits fully inside a work/study/commute block is normal
            // ("work 9 to 6, lunch at 1"), so it is not reported as a conflict.
            const insideLongBlock =
                BREAK_KEYS.has(p.imageKey) && CONTAINER_KEYS.has(o.imageKey) && p.startAbs >= o.startAbs && p.endAbs <= o.endAbs;
            const containsBreak =
                BREAK_KEYS.has(o.imageKey) && CONTAINER_KEYS.has(p.imageKey) && o.startAbs >= p.startAbs && o.endAbs <= p.endAbs;
            if (insideLongBlock || containsBreak) continue;
            issues.push(`Overlaps with ${o.task} (${rangeLabel(o)})`);
        }
        if (p.startAbs < wakeMin) issues.push("Starts before your wake-up time");
        if (p.endAbs > sleepMin) issues.push("Runs past your sleep time");

        const duration = p.endAbs - p.startAbs;
        const confidence: ParsedDayBlock["confidence"] = p.timeSuggested
            ? "low"
            : p.inferredMeridiem || p.durationSuggested
              ? "medium"
              : "high";

        return {
            id: `parsed-${p.draft.index}-${p.task.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
            task: p.task,
            time: fmt(p.startAbs),
            duration,
            imageKey: p.imageKey,
            description: rangeLabel(p),
            isMajor: duration >= 45,
            timeSuggested: p.timeSuggested,
            durationSuggested: p.durationSuggested,
            endTime: fmt(p.endAbs),
            startMinutes: p.startAbs,
            endMinutes: p.endAbs,
            confidence,
            notes: p.notes,
            conflict: issues.length ? issues.join("; ") : undefined,
            source: p.draft.source,
        };
    });

    return { blocks, warnings, wakeTime: fmt(wakeMin), sleepTime: fmt(sleepMin) };
}

/**
 * Drop-in replacement for the old function: returns just the blocks.
 * Use parseRoutineDescriptionDetailed() if you also want warnings and the
 * effective wake/sleep times.
 */
export function parseRoutineDescription(
    input: string,
    wakeTimeStr: string,
    sleepTimeStr: string
): ParsedDayBlock[] {
    return parseRoutineDescriptionDetailed(input, wakeTimeStr, sleepTimeStr).blocks;
}
