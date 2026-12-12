import React, { ProfilerOnRenderCallback, useState } from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { AgendaView } from '../components/dashboard/AgendaView';
import { DayTimelineView } from '../components/dashboard/DayTimelineView';
import { fmtDateKey } from '../components/dashboard/calendarUtils';
import { ThemeProvider } from '../context/ThemeContext';
import { computeTheme } from '../stores/themeStore';
import { RoutineItem } from '../utils/utils';

const testTheme = computeTheme('zen', false, {});

jest.mock('@expo/vector-icons', () => ({
    Ionicons: 'Ionicons',
}));

jest.mock('@react-native-async-storage/async-storage', () =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('react-native-reanimated', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { View } = require('react-native');
    return {
        __esModule: true,
        default: { View },
        FadeIn: { duration: () => ({}) },
        FadeOut: { duration: () => ({}) },
        useSharedValue: (init: number) => ({ value: init }),
        useAnimatedStyle: () => ({}),
        useReducedMotion: () => false,
        withSpring: (val: number) => val,
        withTiming: (val: number) => val,
        withDelay: (_ms: number, val: unknown) => val,
        Easing: {
            inOut: (fn?: unknown) => fn,
            out: (fn?: unknown) => fn,
            cubic: () => 0,
        },
    };
});

jest.mock('expo-router', () => ({
    useRouter: () => ({ back: jest.fn() }),
}));

jest.mock('../utils/haptics', () => ({
    selectionAsync: jest.fn(),
    impactAsync: jest.fn(),
    ImpactFeedbackStyle: { Light: 'Light' },
}));

interface ProfilerCommit {
    id: string;
    phase: 'mount' | 'update' | 'nested-update';
    actualDuration: number;
    baseDuration: number;
}

function addDays(base: Date, offset: number): Date {
    const d = new Date(base);
    d.setDate(d.getDate() + offset);
    d.setHours(0, 0, 0, 0);
    return d;
}

/**
 * Generates a realistic workload of 34 RoutineItems spanning:
 * - 12 recurring tasks (daily, weekdays, weekends, MWF, TTh)
 * - 16 one-off tasks across +/-30 days
 * - 6 skipped / overridden recurring occurrences
 */
function buildRealisticRoutineItems(today: Date): RoutineItem[] {
    const items: RoutineItem[] = [
        {
            id: 'rec-wakeup',
            task: 'Wake Up & Hydrate',
            description: 'Morning water',
            time: '06:30',
            duration: 15,
            imageKey: 'wakeup',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        },
        {
            id: 'rec-gym',
            task: 'Strength Training',
            description: 'Upper/Lower split',
            time: '07:15',
            duration: 60,
            imageKey: 'gym',
            daysOfWeek: [1, 3, 5],
        },
        {
            id: 'rec-yoga',
            task: 'Morning Mobility',
            description: '20m flow',
            time: '07:30',
            duration: 25,
            imageKey: 'yoga',
            daysOfWeek: [2, 4, 6],
        },
        {
            id: 'rec-breakfast',
            task: 'Protein Breakfast',
            description: '',
            time: '08:30',
            duration: 25,
            imageKey: 'breakfast',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        },
        {
            id: 'rec-deep-work-1',
            task: 'Deep Work Block',
            description: 'Core engineering',
            time: '09:30',
            duration: 90,
            imageKey: 'focus',
            daysOfWeek: [1, 2, 3, 4, 5],
        },
        {
            id: 'rec-standup',
            task: 'Team Standup',
            description: 'Daily sync',
            time: '11:15',
            duration: 15,
            imageKey: 'work',
            daysOfWeek: [1, 2, 3, 4, 5],
        },
        {
            id: 'rec-lunch',
            task: 'Lunch Break',
            description: 'Step away from desk',
            time: '12:30',
            duration: 45,
            imageKey: 'lunch',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        },
        {
            id: 'rec-deep-work-2',
            task: 'Afternoon Focus',
            description: 'Code reviews & specs',
            time: '14:00',
            duration: 90,
            imageKey: 'study',
            daysOfWeek: [1, 2, 3, 4, 5],
        },
        {
            id: 'rec-walk',
            task: 'Evening Walk',
            description: 'Sunset steps',
            time: '18:00',
            duration: 30,
            imageKey: 'walk',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        },
        {
            id: 'rec-dinner',
            task: 'Dinner',
            description: '',
            time: '19:30',
            duration: 45,
            imageKey: 'dinner',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        },
        {
            id: 'rec-reading',
            task: 'Reading Session',
            description: 'Non-fiction',
            time: '21:00',
            duration: 30,
            imageKey: 'reading',
            daysOfWeek: [0, 2, 4, 6],
        },
        {
            id: 'rec-sleep',
            task: 'Wind Down & Sleep',
            description: 'Lights out',
            time: '22:30',
            duration: 30,
            imageKey: 'sleep',
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        },
    ];

    const oneOffOffsets = [-25, -14, -7, -3, -2, -1, 0, 0, 1, 2, 3, 5, 7, 10, 18, 28];
    oneOffOffsets.forEach((offset, idx) => {
        items.push({
            id: `oneoff-${idx + 1}`,
            task: `One-Off Task #${idx + 1}`,
            description: 'Scheduled item',
            time: `${String(10 + (idx % 9)).padStart(2, '0')}:45`,
            duration: 30,
            imageKey: idx % 2 === 0 ? 'work' : 'errands',
            date: fmtDateKey(addDays(today, offset)),
        });
    });

    // 5 skipped recurring occurrences + 1 modified recurring occurrence
    const skippedOffsets = [-2, -1, 1, 3, 6];
    skippedOffsets.forEach((offset, idx) => {
        items.push({
            id: `skip-${idx + 1}`,
            parentId: 'rec-walk',
            task: 'Evening Walk',
            description: '',
            time: '18:00',
            duration: 30,
            imageKey: 'walk',
            date: fmtDateKey(addDays(today, offset)),
            isSkipped: true,
        });
    });

    items.push({
        id: 'override-lunch-today',
        parentId: 'rec-lunch',
        task: 'Team Lunch Out',
        description: 'Rescheduled occurrence',
        time: '13:00',
        duration: 60,
        imageKey: 'lunch',
        date: fmtDateKey(today),
        isSkipped: false,
    });

    return items;
}

describe('AgendaView & DayTimelineView performance benchmarks', () => {
    it('1. measures initial mount render count and commit latency with 34 routineItems across 121 days', async () => {
        const today = addDays(new Date(), 0);
        const routineItems = buildRealisticRoutineItems(today);
        expect(routineItems.length).toBe(34);

        const dayTimelineCommits: ProfilerCommit[] = [];
        const onDayTimelineRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
            dayTimelineCommits.push({ id, phase, actualDuration, baseDuration });
        };

        const t0 = performance.now();
        const { getByTestId } = await render(
            <ThemeProvider>
                <React.Profiler id="DayTimelineView" onRender={onDayTimelineRender}>
                    <DayTimelineView
                        selectedDate={today}
                        onSelectDate={jest.fn()}
                        routineItems={routineItems}
                    />
                </React.Profiler>
            </ThemeProvider>
        );
        const mountWallMs = performance.now() - t0;

        const list = getByTestId('agenda-section-list');
        expect(list.props.data).toHaveLength(121);
        expect(dayTimelineCommits.length).toBeGreaterThanOrEqual(1);
        expect(dayTimelineCommits.length).toBeLessThanOrEqual(2);
        expect(mountWallMs).toBeLessThan(3000);

        // Also benchmark AgendaView in isolation
        const agendaCommits: ProfilerCommit[] = [];
        const onAgendaRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
            agendaCommits.push({ id, phase, actualDuration, baseDuration });
        };

        const t1 = performance.now();
        await render(
            <React.Profiler id="AgendaView" onRender={onAgendaRender}>
                <AgendaView
                    selectedDate={today}
                    today={today}
                    routineItems={routineItems}
                    scrollToken={0}
                    onScrollActiveDate={jest.fn()}
                    theme={testTheme}
                />
            </React.Profiler>
        );
        const agendaMountWallMs = performance.now() - t1;

        expect(agendaCommits.length).toBe(1);
        expect(agendaMountWallMs).toBeLessThan(2000);

        console.info(
            `[PERF:MOUNT] DayTimelineView commits=${dayTimelineCommits.length} actual=${dayTimelineCommits
                .reduce((s, c) => s + c.actualDuration, 0)
                .toFixed(2)}ms wall=${mountWallMs.toFixed(2)}ms | AgendaView commits=${
                agendaCommits.length
            } actual=${agendaCommits[0].actualDuration.toFixed(2)}ms wall=${agendaMountWallMs.toFixed(2)}ms`
        );
    });

    it('2. commits 0 extra renders in AgendaView when selectedDate updates via scroll (onViewableItemsChanged)', async () => {
        jest.useFakeTimers();
        try {
            const today = addDays(new Date(), 0);
            const routineItems = buildRealisticRoutineItems(today);

            // A) Verify AgendaView's React.memo comparator short-circuits (0 extra renders)
            // when selectedDate changes across 5 different days
            const agendaMemoCompare = (
                AgendaView as unknown as {
                    compare?: (prev: Record<string, unknown>, next: Record<string, unknown>) => boolean;
                }
            ).compare;
            expect(typeof agendaMemoCompare).toBe('function');

            const onScrollActiveDate = jest.fn();
            const baseProps = {
                selectedDate: today,
                today,
                routineItems,
                scrollToken: 0,
                onScrollActiveDate,
                theme: testTheme,
            };

            let bailedOutCount = 0;
            for (const offset of [1, 2, 5, 14, 32]) {
                const isEqual = agendaMemoCompare!(baseProps, {
                    ...baseProps,
                    selectedDate: addDays(today, offset),
                });
                if (isEqual) bailedOutCount++;
            }
            expect(bailedOutCount).toBe(5);

            // Also measure Profiler commit cost when parent rerenders AgendaView with 5 new selectedDates
            const directCommits: ProfilerCommit[] = [];
            const onDirectRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
                directCommits.push({ id, phase, actualDuration, baseDuration });
            };

            const { rerender } = await render(
                <React.Profiler id="AgendaViewDirect" onRender={onDirectRender}>
                    <AgendaView {...baseProps} />
                </React.Profiler>
            );

            const mountCommits = directCommits.length;
            expect(mountCommits).toBe(1);

            for (const offset of [1, 2, 5, 14, 32]) {
                await rerender(
                    <React.Profiler id="AgendaViewDirect" onRender={onDirectRender}>
                        <AgendaView
                            {...baseProps}
                            selectedDate={addDays(today, offset)}
                        />
                    </React.Profiler>
                );
            }
            const updateCommits = directCommits.slice(mountCommits);
            const totalUpdateActualMs = updateCommits.reduce((s, c) => s + c.actualDuration, 0);
            // Because AgendaView bails out via React.memo, update actualDuration is ~0ms (vs ~50ms mount)
            expect(totalUpdateActualMs).toBeLessThan(10);

            // B) Full DayTimelineView scroll simulation: onScrollBeginDrag -> onViewableItemsChanged
            const timelineCommits: ProfilerCommit[] = [];
            const onTimelineRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
                timelineCommits.push({ id, phase, actualDuration, baseDuration });
            };

            const Harness: React.FC = () => {
                const [selectedDate, setSelectedDate] = useState<Date | null>(today);
                return (
                    <ThemeProvider>
                        <React.Profiler id="DayTimelineScroll" onRender={onTimelineRender}>
                            <DayTimelineView
                                selectedDate={selectedDate}
                                onSelectDate={setSelectedDate}
                                routineItems={routineItems}
                            />
                        </React.Profiler>
                    </ThemeProvider>
                );
            };

            const { getByTestId } = await render(<Harness />);
            const list = getByTestId('agenda-section-list');

            // Allow initial programmatic scroll guard (450ms) to clear
            await act(async () => {
                jest.advanceTimersByTime(500);
            });

            // Simulate user drag start so hasUserScrolled becomes true
            await act(async () => {
                list.props.onScrollBeginDrag();
            });

            const commitsBeforeScroll = timelineCommits.length;
            const tScrollStart = performance.now();

            // Simulate scrolling across 5 days (including across month boundary)
            const targetIndices = [61, 62, 65, 75, 92];
            for (const idx of targetIndices) {
                const section = list.props.data[idx];
                await act(async () => {
                    list.props.onViewableItemsChanged({
                        viewableItems: [{ item: section, isViewable: true }],
                        changed: [],
                    });
                });
            }

            const scrollWallMs = performance.now() - tScrollStart;
            const scrollCommits = timelineCommits.slice(commitsBeforeScroll);

            // DayTimelineView & CollapsibleDateHeader update for the 5 dates,
            // while AgendaView itself stays memoized with 0 extra commits (verified in A)
            expect(scrollCommits.length).toBeGreaterThanOrEqual(1);
            expect(scrollWallMs).toBeLessThan(1000);

            console.info(
                `[PERF:SCROLL] AgendaView memo bailouts=5/5 (0 extra renders, updateActual=${totalUpdateActualMs.toFixed(
                    2
                )}ms) | DayTimelineView 5x onViewableItemsChanged commits=${scrollCommits.length} wall=${scrollWallMs.toFixed(
                    2
                )}ms`
            );
        } finally {
            jest.useRealTimers();
        }
    });

    it('3. isolates day collapse/expand to minimal commits without rebuilding all 121 sections', async () => {
        jest.useFakeTimers();
        try {
            const today = addDays(new Date(), 0);
            const todayKey = fmtDateKey(today);
            const routineItems = buildRealisticRoutineItems(today);

            const agendaCommits: ProfilerCommit[] = [];
            const onAgendaRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
                agendaCommits.push({ id, phase, actualDuration, baseDuration });
            };

            const { getByTestId, queryByTestId } = await render(
                <React.Profiler id="AgendaCollapse" onRender={onAgendaRender}>
                    <AgendaView
                        selectedDate={today}
                        today={today}
                        routineItems={routineItems}
                        scrollToken={0}
                        onScrollActiveDate={jest.fn()}
                        theme={testTheme}
                    />
                </React.Profiler>
            );

            const firstTaskId = `agenda-task-${todayKey}-rec-wakeup`;
            expect(getByTestId(firstTaskId)).toBeTruthy();

            const commitsBeforeCollapse = agendaCommits.length;
            const tCollapseStart = performance.now();

            await fireEvent.press(getByTestId(`agenda-day-header-${todayKey}`));
            await act(async () => {
                jest.advanceTimersByTime(600);
            });

            const collapseWallMs = performance.now() - tCollapseStart;
            const collapseCommits = agendaCommits.slice(commitsBeforeCollapse);

            expect(queryByTestId(firstTaskId)).toBeNull();
            // Minimal commits (closing state + collapse completion), not rebuilding 121 sections
            expect(collapseCommits.length).toBeLessThanOrEqual(3);
            const collapseActualMs = collapseCommits.reduce((s, c) => s + c.actualDuration, 0);
            expect(collapseActualMs).toBeLessThan(500);

            const commitsBeforeExpand = agendaCommits.length;
            const tExpandStart = performance.now();

            await fireEvent.press(getByTestId(`agenda-day-header-${todayKey}`));
            await act(async () => {
                jest.advanceTimersByTime(600);
            });

            const expandWallMs = performance.now() - tExpandStart;
            const expandCommits = agendaCommits.slice(commitsBeforeExpand);

            expect(getByTestId(firstTaskId)).toBeTruthy();
            expect(expandCommits.length).toBeLessThanOrEqual(3);
            const expandActualMs = expandCommits.reduce((s, c) => s + c.actualDuration, 0);
            expect(expandActualMs).toBeLessThan(500);

            console.info(
                `[PERF:COLLAPSE_EXPAND] collapse commits=${collapseCommits.length} actual=${collapseActualMs.toFixed(
                    2
                )}ms wall=${collapseWallMs.toFixed(2)}ms | expand commits=${
                    expandCommits.length
                } actual=${expandActualMs.toFixed(2)}ms wall=${expandWallMs.toFixed(2)}ms`
            );
        } finally {
            jest.useRealTimers();
        }
    });

    it('4. executes getItemLayout in O(1) across all 121 sections', async () => {
        const today = addDays(new Date(), 0);
        const routineItems = buildRealisticRoutineItems(today);

        const { getByTestId } = await render(
            <AgendaView
                selectedDate={today}
                today={today}
                routineItems={routineItems}
                scrollToken={0}
                onScrollActiveDate={jest.fn()}
                theme={testTheme}
            />
        );

        const list = getByTestId('agenda-section-list');
        const data = list.props.data;
        const getItemLayout = list.props.getItemLayout as (
            d: unknown,
            index: number
        ) => { length: number; offset: number; index: number };

        expect(data).toHaveLength(121);

        // Verify prefix-sum correctness across all 121 sections
        let expectedOffset = 0;
        for (let i = 0; i < data.length; i++) {
            const layout = getItemLayout(data, i);
            expect(layout.index).toBe(i);
            expect(layout.length).toBeGreaterThan(0);
            expect(layout.offset).toBe(expectedOffset);
            expectedOffset += layout.length;
        }

        // Time 121-section single pass without assertion overhead
        let singleChecksum = 0;
        const tSinglePass = performance.now();
        for (let i = 0; i < data.length; i++) {
            singleChecksum += getItemLayout(data, i).offset;
        }
        const singlePassMs = performance.now() - tSinglePass;

        // Stress-test 100 full passes (12,100 O(1) lookups)
        const tBulkStart = performance.now();
        let checksum = 0;
        for (let pass = 0; pass < 100; pass++) {
            for (let i = 0; i < data.length; i++) {
                checksum += getItemLayout(data, i).offset;
            }
        }
        const bulkMs = performance.now() - tBulkStart;

        expect(singleChecksum).toBeGreaterThan(0);
        expect(checksum).toBeGreaterThan(0);
        expect(singlePassMs).toBeLessThan(10);
        expect(bulkMs).toBeLessThan(50);

        console.info(
            `[PERF:GET_ITEM_LAYOUT] 121-section single pass=${singlePassMs.toFixed(
                3
            )}ms | 12,100 lookups=${bulkMs.toFixed(3)}ms`
        );
    });

    it('5. extends future (+60 days via onEndReached) and past (+60 days via onViewableItemsChanged) chunks with fast commits', async () => {
        jest.useFakeTimers();
        try {
            const today = addDays(new Date(), 0);
            const routineItems = buildRealisticRoutineItems(today);

            const extendCommits: ProfilerCommit[] = [];
            const onExtendRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
                extendCommits.push({ id, phase, actualDuration, baseDuration });
            };

            const { getByTestId } = await render(
                <React.Profiler id="AgendaExtend" onRender={onExtendRender}>
                    <AgendaView
                        selectedDate={today}
                        today={today}
                        routineItems={routineItems}
                        scrollToken={0}
                        onScrollActiveDate={jest.fn()}
                        theme={testTheme}
                    />
                </React.Profiler>
            );

            // Allow initial programmatic scroll guard (450ms) to clear
            await act(async () => {
                jest.advanceTimersByTime(500);
            });

            const list = getByTestId('agenda-section-list');
            expect(list.props.data).toHaveLength(121);
            expect(list.props.data[0].dateKey).toBe(fmtDateKey(addDays(today, -60)));
            expect(list.props.data[120].dateKey).toBe(fmtDateKey(addDays(today, 60)));

            // 1) Extend future (+60 days) via onEndReached
            const commitsBeforeFuture = extendCommits.length;
            const tFutureStart = performance.now();
            await act(async () => {
                list.props.onEndReached();
            });
            const futureWallMs = performance.now() - tFutureStart;
            const futureCommits = extendCommits.slice(commitsBeforeFuture);
            const futureActualMs = futureCommits.reduce((s, c) => s + c.actualDuration, 0);

            expect(list.props.data).toHaveLength(181);
            expect(list.props.data[0].dateKey).toBe(fmtDateKey(addDays(today, -60)));
            expect(list.props.data[180].dateKey).toBe(fmtDateKey(addDays(today, 120)));
            expect(futureCommits.length).toBeLessThanOrEqual(2);
            expect(futureActualMs).toBeLessThan(500);

            // 2) Extend past (+60 days) via onScrollBeginDrag + onViewableItemsChanged near index <= 15
            await act(async () => {
                list.props.onScrollBeginDrag();
            });

            const commitsBeforePast = extendCommits.length;
            const tPastStart = performance.now();
            await act(async () => {
                list.props.onViewableItemsChanged({
                    viewableItems: [{ item: list.props.data[5], index: 5, isViewable: true }],
                    changed: [],
                });
            });
            const pastWallMs = performance.now() - tPastStart;
            const pastCommits = extendCommits.slice(commitsBeforePast);
            const pastActualMs = pastCommits.reduce((s, c) => s + c.actualDuration, 0);

            expect(list.props.data).toHaveLength(241);
            expect(list.props.data[0].dateKey).toBe(fmtDateKey(addDays(today, -120)));
            expect(list.props.data[240].dateKey).toBe(fmtDateKey(addDays(today, 120)));
            expect(pastCommits.length).toBeLessThanOrEqual(2);
            expect(pastActualMs).toBeLessThan(500);

            console.info(
                `[PERF:EXTEND] future(121->181) commits=${futureCommits.length} actual=${futureActualMs.toFixed(
                    2
                )}ms wall=${futureWallMs.toFixed(2)}ms | past(181->241) commits=${
                    pastCommits.length
                } actual=${pastActualMs.toFixed(2)}ms wall=${pastWallMs.toFixed(2)}ms`
            );
        } finally {
            jest.useRealTimers();
        }
    });

    it('6. recenters the 121-day window when jumping to a far-away date (+400 days)', async () => {
        const today = addDays(new Date(), 0);
        const targetDate = addDays(today, 400);
        const targetKey = fmtDateKey(targetDate);
        const routineItems = buildRealisticRoutineItems(today);

        // A) AgendaView direct scrollToken jump
        const jumpCommits: ProfilerCommit[] = [];
        const onJumpRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
            jumpCommits.push({ id, phase, actualDuration, baseDuration });
        };

        const { getByTestId, rerender } = await render(
            <React.Profiler id="AgendaJump" onRender={onJumpRender}>
                <AgendaView
                    selectedDate={today}
                    today={today}
                    routineItems={routineItems}
                    scrollToken={0}
                    onScrollActiveDate={jest.fn()}
                    theme={testTheme}
                />
            </React.Profiler>
        );

        const list = getByTestId('agenda-section-list');
        expect(list.props.data).toHaveLength(121);
        expect(
            (list.props.data as { dateKey: string }[]).some(s => s.dateKey === targetKey)
        ).toBe(false);

        const commitsBeforeJump = jumpCommits.length;
        const tJumpStart = performance.now();
        await rerender(
            <React.Profiler id="AgendaJump" onRender={onJumpRender}>
                <AgendaView
                    selectedDate={targetDate}
                    today={today}
                    routineItems={routineItems}
                    scrollToken={1}
                    onScrollActiveDate={jest.fn()}
                    theme={testTheme}
                />
            </React.Profiler>
        );
        const jumpWallMs = performance.now() - tJumpStart;
        const recenterCommits = jumpCommits.slice(commitsBeforeJump);
        const recenterActualMs = recenterCommits.reduce((s, c) => s + c.actualDuration, 0);

        expect(list.props.data).toHaveLength(121);
        expect(list.props.data[0].dateKey).toBe(fmtDateKey(addDays(today, 340)));
        expect(list.props.data[60].dateKey).toBe(targetKey);
        expect(list.props.data[120].dateKey).toBe(fmtDateKey(addDays(today, 460)));
        expect(recenterActualMs).toBeLessThan(500);

        // B) Full DayTimelineView integration: mount at +400 days and jump back to today via today-jump-btn (scrollToken)
        const timelineJumpCommits: ProfilerCommit[] = [];
        const onTimelineJumpRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
            timelineJumpCommits.push({ id, phase, actualDuration, baseDuration });
        };

        const JumpHarness: React.FC = () => {
            const [selectedDate, setSelectedDate] = useState<Date | null>(targetDate);
            return (
                <ThemeProvider>
                    <React.Profiler id="DayTimelineJump" onRender={onTimelineJumpRender}>
                        <DayTimelineView
                            selectedDate={selectedDate}
                            onSelectDate={setSelectedDate}
                            routineItems={routineItems}
                        />
                    </React.Profiler>
                </ThemeProvider>
            );
        };

        const timelineResult = await render(<JumpHarness />);
        const timelineList = timelineResult.getByTestId('agenda-section-list');
        expect(timelineList.props.data).toHaveLength(121);
        expect(timelineList.props.data[60].dateKey).toBe(targetKey);

        const commitsBeforeTimelineJump = timelineJumpCommits.length;
        const tTimelineJumpStart = performance.now();

        await fireEvent.press(timelineResult.getByTestId('today-jump-btn'));

        const timelineJumpWallMs = performance.now() - tTimelineJumpStart;
        const timelineRecenterCommits = timelineJumpCommits.slice(commitsBeforeTimelineJump);
        const timelineRecenterActualMs = timelineRecenterCommits.reduce((s, c) => s + c.actualDuration, 0);

        expect(timelineList.props.data).toHaveLength(121);
        expect(timelineList.props.data[60].dateKey).toBe(fmtDateKey(today));
        expect(timelineRecenterActualMs).toBeLessThan(500);

        console.info(
            `[PERF:JUMP_RECENTER] AgendaView(+400d) commits=${recenterCommits.length} actual=${recenterActualMs.toFixed(
                2
            )}ms wall=${jumpWallMs.toFixed(2)}ms | DayTimelineView(+400d->today) commits=${
                timelineRecenterCommits.length
            } actual=${timelineRecenterActualMs.toFixed(2)}ms wall=${timelineJumpWallMs.toFixed(2)}ms`
        );
    });
});
