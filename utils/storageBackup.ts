import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024; // 2 MB limit to prevent storage exhaustion

export const ALLOWED_BACKUP_KEYS = new Set<string>(Object.values(STORAGE_KEYS));

const FORBIDDEN_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

export interface ZenBackupEnvelope {
    version: 1;
    exportedAt: string;
    keysCount: number;
    data: Record<string, string>;
}

export interface BackupValidationResult {
    success: boolean;
    entries: [string, string][];
    skippedKeys: string[];
    error?: string;
}

export function isAllowedBackupKey(key: string): boolean {
    return !FORBIDDEN_KEYS.has(key) && ALLOWED_BACKUP_KEYS.has(key);
}

/**
 * Validates and extracts allowlisted backup entries from a JSON string.
 * Rejects oversized payloads, prototype-pollution keys, and unknown storage keys.
 */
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

/**
 * Exports all allowlisted `@zen_*` and `@todo_*` keys from AsyncStorage to a structured JSON string.
 */
export async function exportZenDataToJson(): Promise<string> {
    const allKeys = await AsyncStorage.getAllKeys();
    const zenKeys = allKeys.filter((key) => isAllowedBackupKey(key));

    const pairs = await AsyncStorage.multiGet(zenKeys);
    const data: Record<string, string> = {};

    for (const [key, val] of pairs) {
        if (val !== null) {
            data[key] = val;
        }
    }

    const envelope: ZenBackupEnvelope = {
        version: 1,
        exportedAt: new Date().toISOString(),
        keysCount: Object.keys(data).length,
        data,
    };

    return JSON.stringify(envelope, null, 2);
}

/**
 * Imports and restores allowlisted keys from a ZenBackupEnvelope JSON string into AsyncStorage.
 */
export async function importZenDataFromJson(
    jsonStr: string
): Promise<{ success: boolean; restoredCount: number; error?: string }> {
    const validated = parseAndValidateBackupPayload(jsonStr, { allowFlatObject: false });
    if (!validated.success) {
        return {
            success: false,
            restoredCount: 0,
            error: validated.error,
        };
    }

    try {
        if (validated.entries.length > 0) {
            await AsyncStorage.multiSet(validated.entries);
        }

        return {
            success: true,
            restoredCount: validated.entries.length,
        };
    } catch (e: unknown) {
        return {
            success: false,
            restoredCount: 0,
            error: e instanceof Error ? e.message : 'Failed to write backup data to storage',
        };
    }
}
