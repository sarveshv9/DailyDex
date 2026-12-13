import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    BackHandler,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { SkyBackground, StepTime } from "../components/SetupTimeSteps";
import { AddHabitModal } from "../components/setup/AddHabitModal";
import {
    PhaseProgressIndicator,
    SetupPhase,
} from "../components/setup/PhaseProgressIndicator";
import { PokemonWelcome } from "../components/setup/PokemonWelcome";
import { StepActivityDays } from "../components/setup/StepActivityDays";
import { StepActivityRecap } from "../components/setup/StepActivityRecap";
import { StepActivitySplits } from "../components/setup/StepActivitySplits";
import { StepActivityTime } from "../components/setup/StepActivityTime";
import { StepActivityVariation } from "../components/setup/StepActivityVariation";
import { StepDayCapture } from "../components/setup/StepDayCapture";
import { StepDayVariation } from "../components/setup/StepDayVariation";
import { StepDone } from "../components/setup/StepDone";
import { StepExtras } from "../components/setup/StepExtras";
import { StepGoals } from "../components/setup/StepGoals";
import { StepHarmonize } from "../components/setup/StepHarmonize";
import { StepReview } from "../components/setup/StepReview";
import { StepTimelineReview } from "../components/setup/StepTimelineReview";
import { TEMPLATES } from "../components/setup/stepPick/templates";
import { ActivityTemplate } from "../components/setup/stepPick/types";
import { Button } from "../components/ui/Button";
import { MOTION } from "../constants/motion";
import { ROUTINE_STORAGE_KEY, SETUP_STORAGE_KEY } from "../constants/storageKeys";
import { useTheme } from "../context/ThemeContext";
import { showDialog } from "../stores/dialogStore";
import { useSetupStore } from "../stores/setupStore";
import { Theme } from "../styles/shared";
import * as Haptics from "../utils/haptics";
import { scheduleRoutineNotifications } from "../utils/notifications";
import {
    ALL_DAYS,
    compileDraftToRoutines,
    createEmptyDraft,
    DayIndex,
    detectDraftConflicts,
    DraftActivity,
    getDefaultFlexibility,
    minutesToTime12h,
    normalizeActivityTitle,
    SetupDraft,
    timeStrToMinutes,
} from "../utils/setupDraft";
import { RoutineItem } from "../utils/utils";
import { G2View } from "../components/ui/G2View";
export {
    computeRoutineConflicts,
    computeScheduleOverflow, DraftItem, formatMinutesToTime, formatOverflowMessage,
    harmonizeRoutines,
    MergeRoutinesOptions,
    mergeRoutinesWithSelection, parseToMinutes, ScheduleConflict,
    ScheduleOverflowInfo
} from "../utils/setupRoutines";

export interface StepDescriptor {
    id: string;
    kind:
    | "welcome"
    | "wake"
    | "sleep"
    | "day-variation"
    | "day-capture"
    | "activity-days"
    | "activity-time"
    | "activity-variation"
    | "activity-splits"
    | "activity-recap"
    | "extras"
    | "goals"
    | "timeline-review"
    | "harmonize"
    | "final-review"
    | "done";
    phase: SetupPhase;
    activityId?: string;
    shouldShow: (draft: SetupDraft) => boolean;
}

function needsSplitQuestion(act: DraftActivity): boolean {
    if (act.slots.some((s) => (s.breaks && s.breaks.length > 0)) || act.slots.length > 1) {
        return false;
    }
    if (act.slots.some((s) => s.duration > 240)) return true;
    const lower = act.title.toLowerCase();
    return (
        lower.includes("work") ||
        lower.includes("college") ||
        lower.includes("study") ||
        act.kind === "custom"
    );
}

export function buildSetupSteps(draft: SetupDraft): StepDescriptor[] {
    const steps: StepDescriptor[] = [
        { id: "welcome", kind: "welcome", phase: "Your day", shouldShow: () => true },
        { id: "wake", kind: "wake", phase: "Your day", shouldShow: () => true },
        { id: "sleep", kind: "sleep", phase: "Your day", shouldShow: () => true },
        { id: "day-variation", kind: "day-variation", phase: "Your day", shouldShow: () => true },
        { id: "day-capture", kind: "day-capture", phase: "Your routine", shouldShow: () => true },
    ];

    for (const act of draft.activities) {
        steps.push(
            {
                id: `activity-days:${act.id}`,
                kind: "activity-days",
                phase: "Your routine",
                activityId: act.id,
                shouldShow: (d) => {
                    const a = d.activities.find((x) => x.id === act.id);
                    if (!a) return false;
                    return (
                        a.fieldStatus.days === "default" ||
                        a.fieldStatus.days === "parsed-uncertain"
                    );
                },
            },
            {
                id: `activity-time:${act.id}`,
                kind: "activity-time",
                phase: "Your routine",
                activityId: act.id,
                shouldShow: (d) => {
                    const a = d.activities.find((x) => x.id === act.id);
                    if (!a) return false;
                    return (
                        a.fieldStatus.time === "default" ||
                        a.fieldStatus.time === "parsed-uncertain"
                    );
                },
            },
            {
                id: `activity-variation:${act.id}`,
                kind: "activity-variation",
                phase: "Your routine",
                activityId: act.id,
                shouldShow: (d) => {
                    const a = d.activities.find((x) => x.id === act.id);
                    if (!a) return false;
                    const totalDays = new Set(a.slots.flatMap((s) => s.days)).size;
                    return (
                        totalDays >= 2 &&
                        (a.fieldStatus.variation === "default" ||
                            a.fieldStatus.variation === "parsed-uncertain")
                    );
                },
            },
            {
                id: `activity-splits:${act.id}`,
                kind: "activity-splits",
                phase: "Your routine",
                activityId: act.id,
                shouldShow: (d) => {
                    const a = d.activities.find((x) => x.id === act.id);
                    if (!a) return false;
                    return needsSplitQuestion(a);
                },
            },
            {
                id: `activity-recap:${act.id}`,
                kind: "activity-recap",
                phase: "Your routine",
                activityId: act.id,
                shouldShow: (d) => d.activities.some((x) => x.id === act.id),
            }
        );
    }

    steps.push(
        { id: "extras", kind: "extras", phase: "Your routine", shouldShow: () => true },
        { id: "goals", kind: "goals", phase: "Review", shouldShow: () => true },
        { id: "timeline-review", kind: "timeline-review", phase: "Review", shouldShow: () => true },
        {
            id: "harmonize",
            kind: "harmonize",
            phase: "Review",
            shouldShow: (d) => detectDraftConflicts(d).length > 0,
        },
        { id: "final-review", kind: "final-review", phase: "Review", shouldShow: () => true },
        { id: "done", kind: "done", phase: "Review", shouldShow: () => true }
    );

    return steps;
}

export default function SetupScreen() {
    const router = useRouter();
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const draft = useSetupStore((s) => s.draft);
    const setDraft = useSetupStore((s) => s.setDraft);
    const customActivities = useSetupStore((s) => s.customActivities);
    const addCustomActivity = useSetupStore((s) => s.addCustomActivity);
    const loadPersistedDraft = useSetupStore((s) => s.loadPersistedDraft);
    const clearPersistedDraft = useSetupStore((s) => s.clearPersistedDraft);
    const resetDraft = useSetupStore((s) => s.resetDraft);

    const [resumeDraftCandidate, setResumeDraftCandidate] = useState<SetupDraft | null>(null);
    const [skipModalVisible, setSkipModalVisible] = useState(false);
    const [addHabitModalVisible, setAddHabitModalVisible] = useState(false);
    const [timelineFocusDay, setTimelineFocusDay] = useState<DayIndex | undefined>(undefined);
    const [doneStatus, setDoneStatus] = useState<"saving" | "saved" | "error">("saving");
    const [savedRoutineCount, setSavedRoutineCount] = useState(0);

    const skyProgress = useSharedValue(0);
    const stepTimeEntrance = useSharedValue(0);
    const prevStepIdRef = useRef<string>("welcome");
    const lastNavAtRef = useRef<number>(0);

    // Check for persisted draft on mount
    useEffect(() => {
        loadPersistedDraft().then((persisted) => {
            if (
                persisted &&
                (persisted.currentStepId !== "welcome" ||
                    persisted.activities.length > 0 ||
                    persisted.goals.length > 0)
            ) {
                setResumeDraftCandidate(persisted);
            }
        });
    }, [loadPersistedDraft]);

    const steps = useMemo(() => buildSetupSteps(draft), [draft]);
    const currentStep = useMemo(
        () => steps.find((s) => s.id === draft.currentStepId) ?? steps[0],
        [steps, draft.currentStepId]
    );

    const phaseProgress = useMemo(() => {
        const visibleInPhase = steps.filter(
            (s) => s.phase === currentStep.phase && s.shouldShow(draft)
        );
        const idx = visibleInPhase.findIndex((s) => s.id === currentStep.id);
        if (idx < 0 || visibleInPhase.length === 0) return 1;
        return (idx + 1) / visibleInPhase.length;
    }, [steps, currentStep, draft]);

    const wakeTimeStr = useMemo(
        () => minutesToTime12h(draft.dayProfile.default.wake),
        [draft.dayProfile.default.wake]
    );
    const sleepTimeStr = useMemo(
        () => minutesToTime12h(draft.dayProfile.default.sleep),
        [draft.dayProfile.default.sleep]
    );

    // Sky transition effect
    useEffect(() => {
        const prev = prevStepIdRef.current;
        prevStepIdRef.current = currentStep.id;
        const skyEase = Easing.bezier(0.37, 0, 0.2, 1);

        if (currentStep.id === "wake") {
            if (prev === "sleep") {
                const distance = Math.min(1, Math.max(0.25, skyProgress.value));
                skyProgress.value = withTiming(0, {
                    duration: Math.round(1500 * distance),
                    easing: skyEase,
                });
            } else {
                skyProgress.value = 0;
                stepTimeEntrance.value = 0;
                stepTimeEntrance.value = withTiming(1, {
                    duration: 320,
                    easing: Easing.out(Easing.cubic),
                });
            }
        } else if (currentStep.id === "sleep") {
            if (prev === "wake") {
                const distance = Math.min(1, Math.max(0.25, 1 - skyProgress.value));
                skyProgress.value = withTiming(1, {
                    duration: Math.round(1500 * distance),
                    easing: skyEase,
                });
            } else {
                skyProgress.value = 1;
                stepTimeEntrance.value = 0;
                stepTimeEntrance.value = withTiming(1, {
                    duration: 320,
                    easing: Easing.out(Easing.cubic),
                });
            }
        } else if (currentStep.id === "welcome") {
            skyProgress.value = 0;
            stepTimeEntrance.value = 0;
        } else {
            skyProgress.value = 1;
            stepTimeEntrance.value = 0;
        }
    }, [currentStep.id, skyProgress, stepTimeEntrance]);

    const [navDirection, setNavDirection] = useState<"forward" | "back">("forward");
    const reduceMotion = useReducedMotion();

    const goToStep = useCallback(
        (targetId: string, direction?: "forward" | "back") => {
            const now = Date.now();
            if (now - lastNavAtRef.current < 160) return;
            lastNavAtRef.current = now;
            if (direction) {
                setNavDirection(direction);
            } else {
                const curIdx = steps.findIndex((s) => s.id === currentStep.id);
                const targetIdx = steps.findIndex((s) => s.id === targetId);
                setNavDirection(targetIdx !== -1 && curIdx !== -1 && targetIdx < curIdx ? "back" : "forward");
            }
            setDraft((prev) => ({ ...prev, currentStepId: targetId }));
        },
        [setDraft, steps, currentStep.id]
    );

    const goNext = useCallback(
        (overrideDraft?: SetupDraft) => {
            const now = Date.now();
            if (now - lastNavAtRef.current < 160) return;
            lastNavAtRef.current = now;

            const activeDraft = overrideDraft ?? draft;
            const list = buildSetupSteps(activeDraft);
            const curIdx = list.findIndex((s) => s.id === activeDraft.currentStepId);
            for (let i = curIdx + 1; i < list.length; i++) {
                if (list[i].shouldShow(activeDraft)) {
                    setNavDirection("forward");
                    setDraft((prev) => ({ ...prev, currentStepId: list[i].id }));
                    return;
                }
            }
        },
        [draft, setDraft]
    );

    const goBack = useCallback(() => {
        const now = Date.now();
        if (now - lastNavAtRef.current < 160) return;
        lastNavAtRef.current = now;

        const curIdx = steps.findIndex((s) => s.id === currentStep.id);
        for (let i = curIdx - 1; i >= 0; i--) {
            if (steps[i].shouldShow(draft)) {
                setNavDirection("back");
                setDraft((prev) => ({ ...prev, currentStepId: steps[i].id }));
                return;
            }
        }
    }, [steps, currentStep.id, draft, setDraft]);

    useEffect(() => {
        const onBackPress = () => {
            if (skipModalVisible) {
                setSkipModalVisible(false);
                return true;
            }
            if (currentStep.id !== "welcome" && currentStep.id !== "done") {
                goBack();
                return true;
            }
            return false;
        };
        const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
        return () => sub.remove();
    }, [currentStep.id, skipModalVisible, goBack]);

    const persistCompiledRoutines = useCallback(async (items: RoutineItem[]): Promise<boolean> => {
        try {
            await AsyncStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(items));
            await AsyncStorage.setItem(SETUP_STORAGE_KEY, "true");
            useSetupStore.getState().setIsSetupComplete(true);
            scheduleRoutineNotifications(items).catch((err) => {
                console.warn("Could not schedule routine notifications:", err);
            });
            return true;
        } catch (e) {
            console.error("Failed to save setup data", e);
            return false;
        }
    }, []);

    const runSaveForDoneStep = useCallback(async () => {
        setDoneStatus("saving");
        const items = compileDraftToRoutines(draft);
        setSavedRoutineCount(items.length);
        const ok = await persistCompiledRoutines(items);
        setDoneStatus(ok ? "saved" : "error");
    }, [draft, persistCompiledRoutines]);

    useEffect(() => {
        if (currentStep.id === "done") {
            runSaveForDoneStep();
        }
    }, [currentStep.id]);

    const handleSkipSaveMinimal = async () => {
        const minimal = compileDraftToRoutines(
            createEmptyDraft(draft.dayProfile.default.wake, draft.dayProfile.default.sleep)
        );
        const ok = await persistCompiledRoutines(minimal);
        if (ok) {
            resetDraft();
            router.replace("/(tabs)");
        }
    };

    const handleSkipSaveEntered = async () => {
        const items = compileDraftToRoutines(draft);
        const ok = await persistCompiledRoutines(items);
        if (ok) {
            resetDraft();
            router.replace("/(tabs)");
        }
    };

    const stepOpacity = useSharedValue(1);
    const stepShiftX = useSharedValue(0);
    const prevTransitionStepRef = useRef<string | null>(null);

    // Unified, non-overlapping step transition (no flex sibling collision)
    useEffect(() => {
        if (prevTransitionStepRef.current === null) {
            prevTransitionStepRef.current = currentStep.id;
            return;
        }
        if (prevTransitionStepRef.current === currentStep.id) {
            return;
        }
        prevTransitionStepRef.current = currentStep.id;

        if (
            currentStep.id === "welcome" ||
            currentStep.id === "wake" ||
            currentStep.id === "sleep"
        ) {
            stepOpacity.value = 1;
            stepShiftX.value = 0;
            return;
        }

        if (reduceMotion) {
            stepShiftX.value = 0;
            stepOpacity.value = 0.65;
            stepOpacity.value = withTiming(1, {
                duration: MOTION.duration.instant,
                easing: MOTION.easing.easeOut,
            });
            return;
        }

        stepOpacity.value = 0;
        stepShiftX.value = navDirection === "back" ? -20 : 20;
        stepOpacity.value = withTiming(1, {
            duration: MOTION.duration.normal,
            easing: MOTION.easing.easeOut,
        });
        stepShiftX.value = withTiming(0, {
            duration: MOTION.duration.normal,
            easing: MOTION.easing.easeOut,
        });
    }, [currentStep.id, navDirection, reduceMotion, stepOpacity, stepShiftX]);

    const stepTimeEntranceStyle = useAnimatedStyle(() => ({
        opacity: stepTimeEntrance.value,
    }));

    const stepTransitionStyle = useAnimatedStyle(() => ({
        opacity: stepOpacity.value,
        transform: [{ translateX: stepShiftX.value }],
    }));

    const isTimeStep = currentStep.id === "wake" || currentStep.id === "sleep";

    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar
                style={
                    currentStep.id === "sleep"
                        ? "light"
                        : currentStep.id === "wake"
                            ? "dark"
                            : theme.isDarkMode
                                ? "light"
                                : "dark"
                }
                animated
            />

            <Animated.View
                style={[
                    StyleSheet.absoluteFill,
                    stepTimeEntranceStyle,
                    !isTimeStep && { display: "none" },
                ]}
                pointerEvents="none"
            >
                <SkyBackground progress={skyProgress} />
            </Animated.View>

            {currentStep.id !== "welcome" && (
                <PhaseProgressIndicator
                    currentPhase={currentStep.phase}
                    phaseProgress={phaseProgress}
                    isSkyStep={isTimeStep}
                    skyProgress={skyProgress}
                />
            )}

            {currentStep.id === "welcome" && (
                <View style={styles.stepContainer}>
                    <PokemonWelcome
                        onStart={() => goToStep("wake")}
                        onSkip={() => setSkipModalVisible(true)}
                    />
                </View>
            )}

            <Animated.View
                style={[
                    styles.stepContainer,
                    stepTimeEntranceStyle,
                    !isTimeStep && { display: "none" },
                ]}
                pointerEvents={isTimeStep ? "auto" : "none"}
                accessibilityElementsHidden={!isTimeStep}
                importantForAccessibility={isTimeStep ? "auto" : "no-hide-descendants"}
            >
                <StepTime
                    mode={currentStep.id === "sleep" ? "night" : "day"}
                    wakeTime={wakeTimeStr}
                    sleepTime={sleepTimeStr}
                    onUpdateWake={(val) =>
                        setDraft((prev) => ({
                            ...prev,
                            dayProfile: {
                                ...prev.dayProfile,
                                default: {
                                    ...prev.dayProfile.default,
                                    wake: timeStrToMinutes(val),
                                },
                            },
                        }))
                    }
                    onUpdateSleep={(val) =>
                        setDraft((prev) => ({
                            ...prev,
                            dayProfile: {
                                ...prev.dayProfile,
                                default: {
                                    ...prev.dayProfile.default,
                                    sleep: timeStrToMinutes(val),
                                },
                            },
                        }))
                    }
                    onNext={() => {
                        if (currentStep.id === "wake") {
                            goToStep("sleep", "forward");
                        } else {
                            if (draft.dayProfile.default.wake === draft.dayProfile.default.sleep) {
                                showDialog({
                                    title: "Identical Times",
                                    message:
                                        "Your wake time and sleep time cannot be the same. Please set a restorative sleep window.",
                                    tone: "warning",
                                });
                                return;
                            }
                            goNext();
                        }
                    }}
                    onBack={() => {
                        if (currentStep.id === "wake") goToStep("welcome", "back");
                        else goToStep("wake", "back");
                    }}
                    onSkip={() => setSkipModalVisible(true)}
                    skyProgress={skyProgress}
                />
            </Animated.View>

            {currentStep.id !== "welcome" && !isTimeStep && (
                <View style={styles.stepsViewport}>
                    <Animated.View style={[styles.stepContainer, stepTransitionStyle]}>

                        {currentStep.kind === "day-variation" && (
                            <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                <StepDayVariation
                                    dayProfile={draft.dayProfile}
                                    onChangeDayProfile={(nextProfile) =>
                                        setDraft((prev) => ({ ...prev, dayProfile: nextProfile }))
                                    }
                                    onContinue={() => goNext()}
                                    onBack={goBack}
                                    onSkipAll={() => setSkipModalVisible(true)}
                                />
                            </Animated.View>
                        )}

                        {currentStep.kind === "day-capture" && (
                            <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                <StepDayCapture
                                    draft={draft}
                                    onChangeDraft={(next) => setDraft(next)}
                                    onContinue={(updated) => goNext(updated)}
                                    onBack={goBack}
                                    onSkipAll={() => setSkipModalVisible(true)}
                                />
                            </Animated.View>
                        )}

                        {currentStep.kind === "activity-days" && currentStep.activityId && (() => {
                            const actIdx = draft.activities.findIndex((a) => a.id === currentStep.activityId);
                            const act = draft.activities[actIdx];
                            if (!act) return null;
                            return (
                                <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                    <StepActivityDays
                                        activity={act}
                                        activityIndex={actIdx}
                                        totalActivities={draft.activities.length}
                                        onUpdateActivity={(updated) =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                activities: prev.activities.map((a) =>
                                                    a.id === updated.id ? updated : a
                                                ),
                                            }))
                                        }
                                        onRemoveActivity={() => {
                                            const nextActivities = draft.activities.filter((a) => a.id !== act.id);
                                            const nextDraft = { ...draft, activities: nextActivities };
                                            setDraft(nextDraft);
                                            goNext(nextDraft);
                                        }}
                                        onContinue={(confirmed) => {
                                            const nextDraft = {
                                                ...draft,
                                                activities: draft.activities.map((a) =>
                                                    a.id === confirmed.id ? confirmed : a
                                                ),
                                            };
                                            goNext(nextDraft);
                                        }}
                                        onBack={goBack}
                                        onSkipAll={() => setSkipModalVisible(true)}
                                    />
                                </Animated.View>
                            );
                        })()}

                        {currentStep.kind === "activity-time" && currentStep.activityId && (() => {
                            const actIdx = draft.activities.findIndex((a) => a.id === currentStep.activityId);
                            const act = draft.activities[actIdx];
                            if (!act) return null;
                            return (
                                <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                    <StepActivityTime
                                        activity={act}
                                        activityIndex={actIdx}
                                        totalActivities={draft.activities.length}
                                        onUpdateActivity={(updated) =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                activities: prev.activities.map((a) =>
                                                    a.id === updated.id ? updated : a
                                                ),
                                            }))
                                        }
                                        onContinue={(confirmed) => {
                                            const nextDraft = {
                                                ...draft,
                                                activities: draft.activities.map((a) =>
                                                    a.id === confirmed.id ? confirmed : a
                                                ),
                                            };
                                            goNext(nextDraft);
                                        }}
                                        onBack={goBack}
                                        onSkipAll={() => setSkipModalVisible(true)}
                                    />
                                </Animated.View>
                            );
                        })()}

                        {currentStep.kind === "activity-variation" && currentStep.activityId && (() => {
                            const actIdx = draft.activities.findIndex((a) => a.id === currentStep.activityId);
                            const act = draft.activities[actIdx];
                            if (!act) return null;
                            return (
                                <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                    <StepActivityVariation
                                        activity={act}
                                        activityIndex={actIdx}
                                        totalActivities={draft.activities.length}
                                        onUpdateActivity={(updated) =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                activities: prev.activities.map((a) =>
                                                    a.id === updated.id ? updated : a
                                                ),
                                            }))
                                        }
                                        onContinue={(confirmed) => {
                                            const nextDraft = {
                                                ...draft,
                                                activities: draft.activities.map((a) =>
                                                    a.id === confirmed.id ? confirmed : a
                                                ),
                                            };
                                            goNext(nextDraft);
                                        }}
                                        onBack={goBack}
                                        onSkipAll={() => setSkipModalVisible(true)}
                                    />
                                </Animated.View>
                            );
                        })()}

                        {currentStep.kind === "activity-splits" && currentStep.activityId && (() => {
                            const actIdx = draft.activities.findIndex((a) => a.id === currentStep.activityId);
                            const act = draft.activities[actIdx];
                            if (!act) return null;
                            return (
                                <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                    <StepActivitySplits
                                        activity={act}
                                        activityIndex={actIdx}
                                        totalActivities={draft.activities.length}
                                        onUpdateActivity={(updated) =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                activities: prev.activities.map((a) =>
                                                    a.id === updated.id ? updated : a
                                                ),
                                            }))
                                        }
                                        onContinue={() => goNext()}
                                        onBack={goBack}
                                        onSkipAll={() => setSkipModalVisible(true)}
                                    />
                                </Animated.View>
                            );
                        })()}

                        {currentStep.kind === "activity-recap" && currentStep.activityId && (() => {
                            const actIdx = draft.activities.findIndex((a) => a.id === currentStep.activityId);
                            const act = draft.activities[actIdx];
                            if (!act) return null;
                            return (
                                <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                    <StepActivityRecap
                                        activity={act}
                                        activityIndex={actIdx}
                                        totalActivities={draft.activities.length}
                                        onUpdateActivity={(updated) =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                activities: prev.activities.map((a) =>
                                                    a.id === updated.id ? updated : a
                                                ),
                                            }))
                                        }
                                        onEditField={(field) => goToStep(`activity-${field}:${act.id}`)}
                                        onConfirm={(confirmed) => {
                                            const nextDraft = {
                                                ...draft,
                                                activities: draft.activities.map((a) =>
                                                    a.id === confirmed.id ? confirmed : a
                                                ),
                                            };
                                            goNext(nextDraft);
                                        }}
                                        onBack={goBack}
                                        onSkipAll={() => setSkipModalVisible(true)}
                                    />
                                </Animated.View>
                            );
                        })()}

                        {currentStep.kind === "extras" && (
                            <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                <StepExtras
                                    draft={draft}
                                    onChangeDraft={(next) => setDraft(next)}
                                    onContinue={() => goNext()}
                                    onBack={goBack}
                                    onSkipAll={() => setSkipModalVisible(true)}
                                />
                            </Animated.View>
                        )}

                        {currentStep.kind === "goals" && (
                            <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                <StepGoals
                                    draft={draft}
                                    onChangeDraft={(next) => setDraft(next)}
                                    onContinue={(updated) => goNext(updated)}
                                    onBack={goBack}
                                    onSkipAll={() => setSkipModalVisible(true)}
                                />
                            </Animated.View>
                        )}

                        {currentStep.kind === "timeline-review" && (
                            <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                <StepTimelineReview
                                    draft={draft}
                                    initialDay={timelineFocusDay}
                                    onChangeDraft={(next) => setDraft(next)}
                                    onContinue={() => {
                                        setTimelineFocusDay(undefined);
                                        goNext();
                                    }}
                                    onBack={goBack}
                                    onSkipAll={() => setSkipModalVisible(true)}
                                />
                            </Animated.View>
                        )}

                        {currentStep.kind === "harmonize" && (
                            <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                <StepHarmonize
                                    draft={draft}
                                    onChangeDraft={(next) => setDraft(next)}
                                    onResolvedContinue={(updated) => goNext(updated)}
                                    onAdjustMyself={(day) => {
                                        setTimelineFocusDay(day);
                                        goToStep("timeline-review");
                                    }}
                                    onSkipAll={() => setSkipModalVisible(true)}
                                />
                            </Animated.View>
                        )}

                        {currentStep.kind === "final-review" && (
                            <Animated.View key={currentStep.id} style={styles.stepContainer}>
                                <StepReview
                                    draft={draft}
                                    onChangeDraft={(next) => setDraft(next)}
                                    onOpenAddHabit={() => setAddHabitModalVisible(true)}
                                    onContinue={() => goToStep("done")}
                                    onBack={goBack}
                                    onSkipAll={() => setSkipModalVisible(true)}
                                />
                                <AddHabitModal
                                    visible={addHabitModalVisible}
                                    selectedTasks={draft.activities.map((a) => a.title)}
                                    customActivities={customActivities}
                                    onToggleTask={(taskName) => {
                                        const norm = normalizeActivityTitle(taskName);
                                        const exists = draft.activities.find(
                                            (a) => normalizeActivityTitle(a.title) === norm
                                        );
                                        if (exists) {
                                            setDraft((prev) => ({
                                                ...prev,
                                                activities: prev.activities.filter((a) => a.id !== exists.id),
                                            }));
                                        } else {
                                            const tpl = [...TEMPLATES, ...customActivities].find(
                                                (t) => normalizeActivityTitle(t.task) === norm
                                            );
                                            const newAct: DraftActivity = {
                                                id: `habit-${Date.now()}`,
                                                title: tpl?.task ?? taskName,
                                                kind: "preset",
                                                source: "manual",
                                                flexibility: getDefaultFlexibility(taskName, "manual"),
                                                imageKey: tpl?.imageKey ?? "star",
                                                description: tpl?.description ?? "",
                                                slots: [
                                                    {
                                                        id: `slot-h-${Date.now()}`,
                                                        days: [...ALL_DAYS],
                                                        start: tpl?.defaultTime
                                                            ? timeStrToMinutes(tpl.defaultTime)
                                                            : 9 * 60,
                                                        duration: tpl?.minutes ?? 30,
                                                        repeat: { everyNWeeks: 1 },
                                                    },
                                                ],
                                                fieldStatus: {
                                                    days: "user-confirmed",
                                                    time: "user-confirmed",
                                                    variation: "user-confirmed",
                                                },
                                            };
                                            setDraft((prev) => ({
                                                ...prev,
                                                activities: [...prev.activities, newAct],
                                            }));
                                        }
                                    }}
                                    onAddCustom={(activity: ActivityTemplate) => {
                                        addCustomActivity(activity);
                                        const newAct: DraftActivity = {
                                            id: `habit-c-${Date.now()}`,
                                            title: activity.task,
                                            kind: "custom",
                                            source: "manual",
                                            flexibility: getDefaultFlexibility(activity.task, "manual"),
                                            imageKey: activity.imageKey,
                                            description: activity.description,
                                            slots: [
                                                {
                                                    id: `slot-hc-${Date.now()}`,
                                                    days: [...ALL_DAYS],
                                                    start: timeStrToMinutes(activity.defaultTime),
                                                    duration: activity.minutes ?? 30,
                                                    repeat: { everyNWeeks: 1 },
                                                },
                                            ],
                                            fieldStatus: {
                                                days: "user-confirmed",
                                                time: "user-confirmed",
                                                variation: "user-confirmed",
                                            },
                                        };
                                        setDraft((prev) => ({
                                            ...prev,
                                            activities: [...prev.activities, newAct],
                                        }));
                                    }}
                                    onClose={() => setAddHabitModalVisible(false)}
                                />
                            </Animated.View>
                        )}

                        {currentStep.id === "done" && (
                            <Animated.View key="done" style={styles.stepContainer}>
                                <StepDone
                                    routineCount={savedRoutineCount}
                                    status={doneStatus}
                                    onRetrySave={runSaveForDoneStep}
                                    onEnterApp={() => {
                                        resetDraft();
                                        router.replace("/(tabs)");
                                    }}
                                    onBack={goBack}
                                />
                            </Animated.View>
                        )}
                    </Animated.View>
                </View>
            )}

            {/* Resume Draft Modal */}
            <Modal
                visible={resumeDraftCandidate !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setResumeDraftCandidate(null)}
            >
                <View style={styles.modalBackdrop}>
                    <G2View style={styles.modalCard}>
                        <G2View style={styles.modalIconWrap}>
                            <Ionicons name="refresh-outline" size={26} color={theme.colors.primary} />
                        </G2View>
                        <Text style={styles.modalTitle}>Resume your setup?</Text>
                        <Text style={styles.modalSubtitle}>
                            You have an unfinished schedule saved from earlier. Would you like to pick up where you left off?
                        </Text>
                        <View style={styles.modalActions}>
                            <Button
                                title="Resume Setup"
                                variant="primary"
                                fullWidth
                                haptic="none"
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    if (resumeDraftCandidate) {
                                        setDraft(resumeDraftCandidate);
                                    }
                                    setResumeDraftCandidate(null);
                                }}
                            />
                            <Button
                                title="Start Fresh"
                                variant="secondary"
                                fullWidth
                                haptic="none"
                                onPress={() => {
                                    Haptics.softAsync();
                                    clearPersistedDraft();
                                    setResumeDraftCandidate(null);
                                }}
                            />
                        </View>
                    </G2View>
                </View>
            </Modal>

            {/* Skip Confirmation Modal */}
            <Modal
                visible={skipModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setSkipModalVisible(false)}
            >
                <Pressable
                    style={styles.modalBackdrop}
                    onPress={() => setSkipModalVisible(false)}
                >
                    <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
                        <G2View style={styles.modalIconWrap}>
                            <Ionicons
                                name={
                                    draft.activities.length > 0
                                        ? "sparkles-outline"
                                        : "information-circle-outline"
                                }
                                size={28}
                                color={theme.colors.primary}
                            />
                        </G2View>
                        <Text style={styles.modalTitle}>
                            {draft.activities.length > 0 ? "Save Selected Habits?" : "Skip Setup?"}
                        </Text>
                        <Text style={styles.modalSubtitle}>
                            {draft.activities.length > 0
                                ? `You've added ${draft.activities.length} activit${draft.activities.length > 1 ? "ies" : "y"
                                }. Keep what you've entered or discard everything?`
                                : `We'll set up your daily rhythm with Wake Up (${wakeTimeStr}) and Sleep (${sleepTimeStr}).`}
                        </Text>
                        <View style={styles.modalActions}>
                            {draft.activities.length > 0 ? (
                                <>
                                    <Button
                                        title="Keep What I've Entered"
                                        variant="primary"
                                        fullWidth
                                        onPress={() => {
                                            setSkipModalVisible(false);
                                            handleSkipSaveEntered();
                                        }}
                                    />
                                    <Button
                                        title="Discard Everything"
                                        variant="secondary"
                                        fullWidth
                                        onPress={() => {
                                            setSkipModalVisible(false);
                                            handleSkipSaveMinimal();
                                        }}
                                    />
                                </>
                            ) : (
                                <Button
                                    title="Yes, Skip Setup"
                                    variant="primary"
                                    fullWidth
                                    onPress={() => {
                                        setSkipModalVisible(false);
                                        handleSkipSaveMinimal();
                                    }}
                                />
                            )}
                            <Button
                                title="Keep Editing"
                                variant="ghost"
                                fullWidth
                                onPress={() => setSkipModalVisible(false)}
                            />
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

const getStyles = (theme: Theme) =>
    StyleSheet.create({
        safeArea: {
            flex: 1,
            backgroundColor: theme.colors.background,
        },
        stepsViewport: {
            flex: 1,
            overflow: "hidden",
        },
        stepContainer: {
            flex: 1,
        },
        modalBackdrop: {
            flex: 1,
            backgroundColor: theme.colors.scrim,
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
        },
        modalCard: {
            width: "100%",
            maxWidth: 360,
            backgroundColor: theme.colors.surface,
            borderRadius: 24,
            borderCurve: "continuous",
            padding: 24,
            alignItems: "center",
            borderWidth: 0,
        },
        modalIconWrap: {
            width: 56,
            height: 56,
            borderRadius: 20,
            borderCurve: "continuous",
            backgroundColor: theme.colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
        },
        modalTitle: {
            fontSize: 20,
            fontFamily: theme.fonts.bold,
            color: theme.colors.text,
            textAlign: "center",
            marginBottom: 8,
        },
        modalSubtitle: {
            fontSize: 14,
            fontFamily: theme.fonts.regular,
            color: theme.colors.textSecondary,
            textAlign: "center",
            lineHeight: 20,
            marginBottom: 20,
        },
        modalActions: {
            width: "100%",
            gap: 10,
        },
    });
