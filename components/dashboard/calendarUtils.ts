import { getCategoryColor, FALLBACK_CATEGORY_COLORS } from '../../constants/categoryColors';
import { RoutineItem } from '../../utils/utils';

export const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const DAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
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

export function fmtTime12h(time?: string): string {
    if (!time) return '';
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
