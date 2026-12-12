import { getCategoryColor, FALLBACK_CATEGORY_COLORS } from '../../constants/categoryColors';
import { RoutineItem } from '../../utils/utils';

export const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const DAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function fmtDateKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function normalizeDay(d: Date): Date {
    const out = new Date(d);
    out.setHours(0, 0, 0, 0);
    return out;
}

export function getWeekStart(date: Date): Date {
    const d = normalizeDay(date);
    d.setDate(d.getDate() - d.getDay());
    return d;
}

export function getWeekDates(date: Date): Date[] {
    const sunday = getWeekStart(date);
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        return d;
    });
}

export function buildMonthGrid(year: number, month: number): (Date | null)[][] {
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);

    const weeks: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
        weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
}

export function fmtTime12h(time?: string): string {
    if (!time) return '';
    const ampmMatch = time.trim().match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])$/);
    if (ampmMatch) {
        const h12 = parseInt(ampmMatch[1], 10) % 12 || 12;
        const mins = ampmMatch[2];
        return `${h12}:${mins}${ampmMatch[3].toLowerCase()}`;
    }
    const parts = time.split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1] ?? '0', 10);
    if (isNaN(h)) return time;
    const suffix = h < 12 ? 'am' : 'pm';
    const hour = h % 12 || 12;
    const mins = isNaN(m) ? '00' : String(m).padStart(2, '0');
    return `${hour}:${mins}${suffix}`;
}

export function getTaskColor(item: RoutineItem, idx: number, isDark = true): string {
    return getCategoryColor(item.imageKey, isDark) ?? FALLBACK_CATEGORY_COLORS[idx % FALLBACK_CATEGORY_COLORS.length];
}
