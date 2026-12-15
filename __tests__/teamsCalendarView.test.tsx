import React from 'react';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { CollapsibleDateHeader, EXPANDED_ROWS, MONTH_GRID_HEIGHT, WEEK_STRIP_HEIGHT } from '../components/dashboard/CollapsibleDateHeader';
import { DayTimelineView } from '../components/dashboard/DayTimelineView';
import { ThemeProvider } from '../context/ThemeContext';
import { RoutineItem } from '../utils/utils';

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

const sampleRoutines: RoutineItem[] = [
    {
        id: 'task-1',
        task: 'Morning Focus',
        description: '',
        time: '09:00',
        duration: 45,
        imageKey: 'focus',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    },
    {
        id: 'task-2',
        task: 'Evening Walk',
        description: '',
        time: '18:00',
        duration: 30,
        imageKey: 'walk',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    },
];

describe('DayTimelineView (Teams-style Calendar)', () => {
    it('renders collapsible date header and synced agenda list without view toggle', async () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const onSelectDate = jest.fn();

        const { getByTestId, queryByTestId } = await render(
            <ThemeProvider>
                <DayTimelineView
                    selectedDate={today}
                    onSelectDate={onSelectDate}
                    routineItems={sampleRoutines}
                />
            </ThemeProvider>
        );

        // Default view is Teams-style Agenda
        expect(getByTestId('day-timeline-view')).toBeTruthy();
        expect(getByTestId('agenda-section-list')).toBeTruthy();
        expect(getByTestId('date-header-drag-handle')).toBeTruthy();
        expect(queryByTestId('view-toggle-btn')).toBeNull();

        // Today button is hidden when today is already selected
        expect(queryByTestId('today-jump-btn')).toBeNull();

        // Toggle month drawer via header button
        const monthToggle = getByTestId('month-drawer-toggle');
        expect(monthToggle.props.accessibilityLabel).toBe('Expand month calendar');
        await fireEvent.press(monthToggle);
        expect(getByTestId('month-drawer-toggle').props.accessibilityLabel).toBe('Collapse month calendar');
    });

    it('shows Today jump button when a non-today date is selected and jumps back to today', async () => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0, 0, 0, 0);
        const onSelectDate = jest.fn();

        const { getByTestId } = await render(
            <ThemeProvider>
                <DayTimelineView
                    selectedDate={yesterday}
                    onSelectDate={onSelectDate}
                    routineItems={sampleRoutines}
                />
            </ThemeProvider>
        );

        const todayBtn = getByTestId('today-jump-btn');
        await fireEvent.press(todayBtn);
        expect(onSelectDate).toHaveBeenCalledTimes(1);
        const calledDate: Date = onSelectDate.mock.calls[0][0];
        const now = new Date();
        expect(calledDate.getFullYear()).toBe(now.getFullYear());
        expect(calledDate.getMonth()).toBe(now.getMonth());
        expect(calledDate.getDate()).toBe(now.getDate());
    });

    it('collapses and expands all tasks for a date when its day header is pressed', async () => {
        jest.useFakeTimers();
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

            const { getByTestId, queryByTestId } = await render(
                <ThemeProvider>
                    <DayTimelineView
                        selectedDate={today}
                        onSelectDate={jest.fn()}
                        routineItems={sampleRoutines}
                    />
                </ThemeProvider>
            );

            const firstTaskId = `agenda-task-${todayKey}-task-1`;
            expect(getByTestId(firstTaskId)).toBeTruthy();

            const dayHeader = getByTestId(`agenda-day-header-${todayKey}`);
            expect(dayHeader.props.accessibilityState.expanded).toBe(true);

            await fireEvent.press(dayHeader);
            expect(getByTestId(`agenda-day-header-${todayKey}`).props.accessibilityState.expanded).toBe(false);

            // Wait for staggered exit animation to finish before section collapses
            await act(async () => {
                jest.advanceTimersByTime(600);
            });
            expect(queryByTestId(firstTaskId)).toBeNull();

            await fireEvent.press(getByTestId(`agenda-day-header-${todayKey}`));
            expect(getByTestId(`agenda-day-header-${todayKey}`).props.accessibilityState.expanded).toBe(true);
            expect(getByTestId(firstTaskId)).toBeTruthy();
        } finally {
            jest.useRealTimers();
        }
    });

    it('keeps today selected when routineItems loads asynchronously after mount', async () => {
        jest.useFakeTimers();
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const onSelectDate = jest.fn();

            const { rerender } = await render(
                <ThemeProvider>
                    <DayTimelineView
                        selectedDate={today}
                        onSelectDate={onSelectDate}
                        routineItems={[]}
                    />
                </ThemeProvider>
            );

            await rerender(
                <ThemeProvider>
                    <DayTimelineView
                        selectedDate={today}
                        onSelectDate={onSelectDate}
                        routineItems={sampleRoutines}
                    />
                </ThemeProvider>
            );

            await act(async () => {
                jest.advanceTimersByTime(1000);
            });

            expect(onSelectDate).not.toHaveBeenCalled();
        } finally {
            jest.useRealTimers();
        }
    });

    it('renders 4-row continuous week grid in expanded mode including next month dates', async () => {
        expect(EXPANDED_ROWS).toBe(4);
        expect(MONTH_GRID_HEIGHT).toBe(WEEK_STRIP_HEIGHT * 4);

        const dec15 = new Date(2026, 11, 15);
        dec15.setHours(0, 0, 0, 0);

        const { getByTestId } = await render(
            <ThemeProvider>
                <CollapsibleDateHeader
                    selectedDate={dec15}
                    today={dec15}
                    routineItems={sampleRoutines}
                    isExpanded={true}
                    onToggleExpanded={jest.fn()}
                    onSelectDate={jest.fn()}
                    theme={{
                        isDarkMode: true,
                        colors: {
                            primary: '#64C7FF',
                            primaryText: '#64C7FF',
                            onPrimary: '#000000',
                            primarySoft: 'rgba(100,199,255,0.15)',
                            background: '#000000',
                            surface: '#1C1C1E',
                            text: '#FFFFFF',
                            textSecondary: '#888888',
                            border: '#222222',
                        } as never,
                        fonts: {
                            bold: 'System',
                            medium: 'System',
                            regular: 'System',
                        } as never,
                    } as never}
                />
            </ThemeProvider>
        );

        const expandedGrid = getByTestId('expanded-week-grid');
        expect(expandedGrid).toBeTruthy();
        // Current week (Dec 13) + subsequent weeks crossing into January (Jan 2)
        const dec13Cell = within(expandedGrid).getByLabelText(new Date(2026, 11, 13).toDateString());
        const jan2Cell = within(expandedGrid).getByLabelText(new Date(2027, 0, 2).toDateString());
        expect(dec13Cell).toBeTruthy();
        expect(jan2Cell).toBeTruthy();
        expect(dec13Cell.props.style).toEqual(
            expect.arrayContaining([expect.objectContaining({ backgroundColor: '#000000' })])
        );
        expect(jan2Cell.props.style).toEqual(
            expect.arrayContaining([expect.objectContaining({ backgroundColor: '#1C1C1E' })])
        );
    });

    it('sticks active date header at top and highlights it in the date header when scrolling', async () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        const tomorrowKey = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
        const onSelectDate = jest.fn();

        const { getByTestId } = await render(
            <ThemeProvider>
                <DayTimelineView
                    selectedDate={today}
                    onSelectDate={onSelectDate}
                    routineItems={sampleRoutines}
                />
            </ThemeProvider>
        );

        const list = getByTestId('agenda-section-list');
        // Initial section index is 60 (today); scroll past today's section (~186px) into tomorrow (index 61)
        const todayLayout = list.props.getItemLayout(null, 60);
        const tomorrowOffset = todayLayout.offset + todayLayout.length + 10;

        await fireEvent(list, 'scrollBeginDrag');
        await fireEvent.scroll(list, {
            nativeEvent: {
                contentOffset: { x: 0, y: tomorrowOffset },
                contentSize: { width: 390, height: 20000 },
                layoutMeasurement: { width: 390, height: 600 },
            },
        });

        expect(getByTestId(`agenda-sticky-header-${tomorrowKey}`)).toBeTruthy();
        expect(onSelectDate).toHaveBeenCalled();
        const selectedArg: Date = onSelectDate.mock.calls[onSelectDate.mock.calls.length - 1][0];
        expect(selectedArg.getDate()).toBe(tomorrow.getDate());
        expect(selectedArg.getMonth()).toBe(tomorrow.getMonth());
    });

    it('collapses expanded date header when clicking on the date timeline', async () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const { getByTestId } = await render(
            <ThemeProvider>
                <DayTimelineView
                    selectedDate={today}
                    onSelectDate={jest.fn()}
                    routineItems={sampleRoutines}
                />
            </ThemeProvider>
        );

        const monthToggle = getByTestId('month-drawer-toggle');
        await fireEvent.press(monthToggle);
        expect(getByTestId('month-drawer-toggle').props.accessibilityLabel).toBe('Collapse month calendar');

        await fireEvent(getByTestId('agenda-timeline-container'), 'touchEnd');
        expect(getByTestId('month-drawer-toggle').props.accessibilityLabel).toBe('Expand month calendar');
    });
});
