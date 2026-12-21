import {
    MAX_BACKUP_BYTES,
    parseAndValidateBackupPayload,
} from '../utils/storageBackup';
import { pruneOldHistory } from '../utils/stats';

jest.mock('@react-native-async-storage/async-storage', () =>
    require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

describe('Storage Backup & Restore Utility', () => {
    it('validates all entries from a valid backup envelope', () => {
        const backupPayload = {
            version: 1,
            exportedAt: new Date().toISOString(),
            keysCount: 2,
            data: {
                '@zen_user_profile': JSON.stringify({ name: 'Sarvesh', role: 'Dev' }),
                '@zen_user_settings_v2': JSON.stringify({ autoTheme: true }),
            },
        };

        const result = parseAndValidateBackupPayload(JSON.stringify(backupPayload));
        expect(result.success).toBe(true);
        expect(result.entries).toEqual([
            ['@zen_user_profile', backupPayload.data['@zen_user_profile']],
            ['@zen_user_settings_v2', backupPayload.data['@zen_user_settings_v2']],
        ]);
    });

    it('rejects corrupted or unparseable JSON gracefully', () => {
        const result = parseAndValidateBackupPayload('invalid { corrupted json');
        expect(result.success).toBe(false);
        expect(result.entries).toEqual([]);
        expect(result.error).toBeDefined();
    });

    it('rejects invalid envelope structure without version 1 or data payload', () => {
        const result = parseAndValidateBackupPayload(JSON.stringify({ someField: 'value' }));
        expect(result.success).toBe(false);
        expect(result.entries).toEqual([]);
        expect(result.error).toContain('Invalid backup envelope');
    });

    it('prunes old history entries keeping only the latest maxDays entries', () => {
        const history: Record<string, { tasks: number; focusMinutes: number }> = {
            '2024-01-01': { tasks: 1, focusMinutes: 20 },
            '2024-01-02': { tasks: 2, focusMinutes: 40 },
            '2024-01-03': { tasks: 3, focusMinutes: 60 },
        };
        pruneOldHistory(history, 2);
        expect(Object.keys(history)).toEqual(['2024-01-02', '2024-01-03']);
    });

    it('rejects foreign keys and prototype-pollution keys during validation', () => {
        const maliciousPayload = JSON.stringify({
            version: 1,
            exportedAt: new Date().toISOString(),
            keysCount: 3,
            data: {
                '@zen_tasks': JSON.stringify([{ id: '1', title: 'Safe Task' }]),
                foreign_arbitrary_key: 'should_not_be_written',
                __proto__: '{"polluted":true}',
                constructor: 'bad',
            },
        });

        const result = parseAndValidateBackupPayload(maliciousPayload);
        expect(result.success).toBe(true);
        expect(result.entries).toEqual([
            ['@zen_tasks', JSON.stringify([{ id: '1', title: 'Safe Task' }])],
        ]);
        expect(result.skippedKeys).toContain('foreign_arbitrary_key');
    });

    it('rejects oversized backup payloads exceeding MAX_BACKUP_BYTES', () => {
        const oversized = 'a'.repeat(MAX_BACKUP_BYTES + 1);
        const result = parseAndValidateBackupPayload(oversized);
        expect(result.success).toBe(false);
        expect(result.error).toContain('2 MB');
    });

    it('validates flat backup objects for RestoreModal while skipping unknown keys', () => {
        const flatPayload = JSON.stringify({
            '@zen_routine': [{ task: 'Wake Up', time: '07:00 AM' }],
            unrelated_key: 'ignored',
        });
        const result = parseAndValidateBackupPayload(flatPayload, { allowFlatObject: true });
        expect(result.success).toBe(true);
        expect(result.entries).toHaveLength(1);
        expect(result.entries[0][0]).toBe('@zen_routine');
        expect(result.skippedKeys).toEqual(['unrelated_key']);
    });
});
