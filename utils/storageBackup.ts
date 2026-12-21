import { STORAGE_KEYS } from '../constants/storageKeys';

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;

export const ALLOWED_BACKUP_KEYS = new Set<string>(Object.values(STORAGE_KEYS));

const FORBIDDEN_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

export interface BackupValidationResult {
    success: boolean;
    entries: [string, string][];
    skippedKeys: string[];
    error?: string;
}

export function isAllowedBackupKey(key: string): boolean {
    return !FORBIDDEN_KEYS.has(key) && ALLOWED_BACKUP_KEYS.has(key);
}

export function parseAndValidateBackupPayload(
    jsonStr: string,
    options: { allowFlatObject?: boolean } = {}
): BackupValidationResult {
    if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
        return { success: false, entries: [], skippedKeys: [], error: 'Backup payload is empty' };
    }
    if (jsonStr.length > MAX_BACKUP_BYTES) {
        return {
            success: false,
            entries: [],
            skippedKeys: [],
            error: 'Backup payload exceeds the 2 MB maximum size limit',
        };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(jsonStr);
    } catch (e: unknown) {
        return {
            success: false,
            entries: [],
            skippedKeys: [],
            error: e instanceof Error ? e.message : 'Failed to parse JSON backup string',
        };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
            success: false,
            entries: [],
            skippedKeys: [],
            error: 'Invalid backup format: expected a JSON object',
        };
    }

    const record = parsed as Record<string, unknown>;
    const isEnvelope =
        record.version === 1 &&
        record.data !== null &&
        typeof record.data === 'object' &&
        !Array.isArray(record.data);

    let sourceData: Record<string, unknown>;
    if (isEnvelope) {
        sourceData = record.data as Record<string, unknown>;
    } else if (options.allowFlatObject) {
        sourceData = record;
    } else {
        return {
            success: false,
            entries: [],
            skippedKeys: [],
            error: 'Invalid backup envelope format: missing version 1 or data payload',
        };
    }

    const entries: [string, string][] = [];
    const skippedKeys: string[] = [];

    for (const key of Object.keys(sourceData)) {
        if (!isAllowedBackupKey(key)) {
            skippedKeys.push(key);
            continue;
        }
        const val = sourceData[key];
        if (val === undefined || val === null) continue;
        const valStr = typeof val === 'string' ? val : JSON.stringify(val);
        entries.push([key, valStr]);
    }

    if (entries.length === 0) {
        return {
            success: false,
            entries: [],
            skippedKeys,
            error: 'No valid DailyDex backup keys were found in the payload',
        };
    }

    return { success: true, entries, skippedKeys };
}
