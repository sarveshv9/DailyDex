import { useCallback, useEffect, useRef, useState } from "react";
import type {
    ExpoSpeechRecognitionErrorCode,
    ExpoSpeechRecognitionErrorEvent,
    ExpoSpeechRecognitionModule as ExpoSpeechRecognitionModuleType,
    ExpoSpeechRecognitionOptions,
    ExpoSpeechRecognitionResultEvent,
} from "expo-speech-recognition";

type SpeechRecognitionModule = typeof ExpoSpeechRecognitionModuleType;

type EventSubscription = {
    remove: () => void;
};

const DEFAULT_CONTEXTUAL_STRINGS = [
    "wake up",
    "breakfast",
    "lunch",
    "dinner",
    "gym",
    "workout",
    "work from home",
    "deep work",
    "commute",
    "study",
    "meditate",
    "sleep",
    "midnight",
    "a.m.",
    "p.m.",
    "o'clock",
];

function getSpeechRecognitionModule(): SpeechRecognitionModule | null {
    try {
        // Lazy require so environments without the native module (e.g. Expo Go)
        // degrade gracefully instead of crashing on import.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mod = require("expo-speech-recognition");
        return mod?.ExpoSpeechRecognitionModule ?? null;
    } catch {
        return null;
    }
}

/**
 * Normalize volumechange values (-2..10) into a 0..1 range for UI metering.
 */
export function normalizeSpeechVolume(value: number): number {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.min(1, value / 10);
}

/**
 * Merge a finalized speech segment into committed segments, avoiding duplicates
 * and handling cumulative transcripts emitted by iOS/Android recognizers.
 */
export function mergeFinalSegment(
    committed: string[],
    nextTranscript: string
): string[] {
    const trimmed = nextTranscript.trim();
    if (!trimmed) return committed;
    if (committed.length === 0) return [trimmed];

    const last = committed[committed.length - 1];
    const lastNorm = last.toLowerCase();
    const nextNorm = trimmed.toLowerCase();

    if (nextNorm === lastNorm) return committed;

    // Cumulative recognizer emitted a shorter/older prefix of what we already committed
    if (lastNorm.startsWith(nextNorm) && /^[\s.,!?;:]/.test(lastNorm.slice(nextNorm.length))) {
        return committed;
    }

    // Cumulative recognizer extended the previous committed segment
    if (
        nextNorm.startsWith(lastNorm) &&
        /^[\s.,!?;:]/.test(nextNorm.slice(lastNorm.length))
    ) {
        return [...committed.slice(0, -1), trimmed];
    }

    return [...committed, trimmed];
}

/**
 * Join existing text with finalized and interim speech segments using clean spacing.
 */
export function joinTranscriptParts(
    baseText: string,
    committedSegments: string[],
    interimText: string
): string {
    const spokenParts = [...committedSegments, interimText]
        .map((part) => part.trim())
        .filter(Boolean);

    const spoken = spokenParts.join(" ");
    if (!spoken) return baseText;
    if (!baseText.trim()) return spoken;

    const endsWithWhitespace = /\s$/.test(baseText);
    return endsWithWhitespace ? `${baseText}${spoken}` : `${baseText} ${spoken}`;
}

export function mapSpeechErrorMessage(
    code: ExpoSpeechRecognitionErrorCode | string,
    fallbackMessage?: string
): string | null {
    switch (code) {
        case "aborted":
            return null;
        case "not-allowed":
            return "Microphone or speech recognition permission was denied. Enable it in Settings to dictate.";
        case "service-not-allowed":
            return "Speech recognition is currently unavailable on this device.";
        case "no-speech":
        case "speech-timeout":
            return "Didn't catch any speech. Tap the mic and try again.";
        case "network":
            return "Network error during speech recognition. Check your connection and try again.";
        case "language-not-supported":
            return "Speech recognition is not supported for this language on your device.";
        case "interrupted":
            return "Voice input was interrupted by another audio session.";
        case "busy":
            return "Speech recognizer is busy. Wait a moment and try again.";
        case "audio-capture":
            return "Could not access the microphone. Check that no other app is using it.";
        default:
            return fallbackMessage?.trim() || "Voice input failed. Please try again.";
    }
}

export interface UseSpeechToTextOptions {
    lang?: string;
    contextualStrings?: string[];
    onTranscriptChange: (fullText: string) => void;
    onListeningChange?: (listening: boolean) => void;
}

export interface UseSpeechToTextReturn {
    isAvailable: boolean;
    isListening: boolean;
    isPreparing: boolean;
    volume: number;
    interimTranscript: string;
    error: string | null;
    start: (currentText?: string) => Promise<boolean>;
    stop: () => void;
    cancel: () => void;
    clearError: () => void;
}

export function useSpeechToText({
    lang = "en-US",
    contextualStrings = DEFAULT_CONTEXTUAL_STRINGS,
    onTranscriptChange,
    onListeningChange,
}: UseSpeechToTextOptions): UseSpeechToTextReturn {
    const moduleRef = useRef<SpeechRecognitionModule | null>(null);

    const [isAvailable, setIsAvailable] = useState<boolean>(() => {
        const mod = getSpeechRecognitionModule();
        if (!mod) return false;
        try {
            return mod.isRecognitionAvailable();
        } catch {
            return false;
        }
    });
    const [isListening, setIsListening] = useState(false);
    const [isPreparing, setIsPreparing] = useState(false);
    const [volume, setVolume] = useState(0);
    const [interimTranscript, setInterimTranscript] = useState("");
    const [error, setError] = useState<string | null>(null);

    const baseTextRef = useRef("");
    const committedSegmentsRef = useRef<string[]>([]);
    const lastInterimRef = useRef("");
    const isActiveRef = useRef(false);
    const isIntentionalStopRef = useRef(false);
    const prepareTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const onTranscriptChangeRef = useRef(onTranscriptChange);
    const onListeningChangeRef = useRef(onListeningChange);

    const clearPrepareTimeout = useCallback(() => {
        if (prepareTimeoutRef.current !== null) {
            clearTimeout(prepareTimeoutRef.current);
            prepareTimeoutRef.current = null;
        }
    }, []);

    useEffect(() => {
        onTranscriptChangeRef.current = onTranscriptChange;
    }, [onTranscriptChange]);

    useEffect(() => {
        onListeningChangeRef.current = onListeningChange;
    }, [onListeningChange]);

    useEffect(() => {
        const mod = getSpeechRecognitionModule();
        moduleRef.current = mod;
        if (!mod) {
            return;
        }

        const subscriptions: EventSubscription[] = [];

        subscriptions.push(
            mod.addListener("start", () => {
                clearPrepareTimeout();
                isActiveRef.current = true;
                setIsPreparing(false);
                setIsListening(true);
                setError(null);
                onListeningChangeRef.current?.(true);
            })
        );

        subscriptions.push(
            mod.addListener("end", () => {
                clearPrepareTimeout();
                isActiveRef.current = false;
                if (lastInterimRef.current) {
                    committedSegmentsRef.current = mergeFinalSegment(
                        committedSegmentsRef.current,
                        lastInterimRef.current
                    );
                    lastInterimRef.current = "";
                    onTranscriptChangeRef.current(
                        joinTranscriptParts(
                            baseTextRef.current,
                            committedSegmentsRef.current,
                            ""
                        )
                    );
                }
                setIsPreparing(false);
                setIsListening(false);
                setVolume(0);
                setInterimTranscript("");
                isIntentionalStopRef.current = false;
                onListeningChangeRef.current?.(false);
            })
        );

        subscriptions.push(
            mod.addListener("result", (event: ExpoSpeechRecognitionResultEvent) => {
                const transcript = event.results?.[0]?.transcript?.trim() ?? "";
                if (!transcript) return;

                if (event.isFinal) {
                    lastInterimRef.current = "";
                    committedSegmentsRef.current = mergeFinalSegment(
                        committedSegmentsRef.current,
                        transcript
                    );
                    setInterimTranscript("");
                    onTranscriptChangeRef.current(
                        joinTranscriptParts(baseTextRef.current, committedSegmentsRef.current, "")
                    );
                } else {
                    lastInterimRef.current = transcript;
                    setInterimTranscript(transcript);
                    onTranscriptChangeRef.current(
                        joinTranscriptParts(baseTextRef.current, committedSegmentsRef.current, transcript)
                    );
                }
            })
        );

        subscriptions.push(
            mod.addListener("volumechange", (event: { value: number }) => {
                setVolume(normalizeSpeechVolume(event.value));
            })
        );

        subscriptions.push(
            mod.addListener("error", (event: ExpoSpeechRecognitionErrorEvent) => {
                clearPrepareTimeout();
                isActiveRef.current = false;
                lastInterimRef.current = "";
                setIsPreparing(false);
                setIsListening(false);
                setVolume(0);
                setInterimTranscript("");
                onListeningChangeRef.current?.(false);

                if (isIntentionalStopRef.current && event.error === "aborted") {
                    isIntentionalStopRef.current = false;
                    return;
                }

                const mapped = mapSpeechErrorMessage(event.error, event.message);
                if (mapped) {
                    setError(mapped);
                }
            })
        );

        return () => {
            clearPrepareTimeout();
            subscriptions.forEach((sub) => sub.remove());
            if (isActiveRef.current) {
                isActiveRef.current = false;
                try {
                    mod.abort();
                } catch {
                    // Ignore cleanup errors if recognition is already inactive
                }
            }
        };
    }, [clearPrepareTimeout]);

    const start = useCallback(
        async (currentText = ""): Promise<boolean> => {
            const mod = moduleRef.current;
            if (!mod) {
                setError(
                    "Voice dictation isn't available in this runtime. Use a development build or supported browser."
                );
                return false;
            }

            if (isActiveRef.current) {
                return false;
            }

            setError(null);
            setIsPreparing(true);
            isIntentionalStopRef.current = false;

            try {
                if (!mod.isRecognitionAvailable()) {
                    setIsAvailable(false);
                    setIsPreparing(false);
                    setError("Speech recognition is not available on this device or browser.");
                    return false;
                }

                const permission = await mod.requestPermissionsAsync();
                if (!permission.granted) {
                    setIsPreparing(false);
                    setError(
                        "Microphone & speech recognition permissions are required to dictate your day."
                    );
                    return false;
                }

                baseTextRef.current = currentText;
                committedSegmentsRef.current = [];
                lastInterimRef.current = "";
                setInterimTranscript("");

                const options: ExpoSpeechRecognitionOptions = {
                    lang,
                    interimResults: true,
                    continuous: true,
                    addsPunctuation: true,
                    maxAlternatives: 1,
                    contextualStrings,
                    iosTaskHint: "dictation",
                    volumeChangeEventOptions: {
                        enabled: true,
                        intervalMillis: 80,
                    },
                };

                isActiveRef.current = true;
                clearPrepareTimeout();
                prepareTimeoutRef.current = setTimeout(() => {
                    if (!isActiveRef.current) return;
                    isActiveRef.current = false;
                    setIsPreparing(false);
                    setIsListening(false);
                    try {
                        mod.abort();
                    } catch {
                        // Ignore
                    }
                    setError("Speech recognition took too long to start. Please try again.");
                }, 7000);

                mod.start(options);
                return true;
            } catch (err) {
                clearPrepareTimeout();
                isActiveRef.current = false;
                setIsPreparing(false);
                setIsListening(false);
                const message =
                    err instanceof Error ? err.message : "Could not start voice dictation.";
                setError(message);
                return false;
            }
        },
        [clearPrepareTimeout, contextualStrings, lang]
    );

    const stop = useCallback(() => {
        const mod = moduleRef.current;
        if (!mod || !isActiveRef.current) return;
        clearPrepareTimeout();
        isIntentionalStopRef.current = true;
        try {
            mod.stop();
        } catch {
            isActiveRef.current = false;
            setIsListening(false);
            setIsPreparing(false);
            setVolume(0);
        }
    }, [clearPrepareTimeout]);

    const cancel = useCallback(() => {
        clearPrepareTimeout();
        const mod = moduleRef.current;
        const wasActive = isActiveRef.current;
        isActiveRef.current = false;
        lastInterimRef.current = "";
        if (mod && wasActive) {
            isIntentionalStopRef.current = true;
            try {
                mod.abort();
            } catch {
                // Ignore
            }
        }
        setIsListening(false);
        setIsPreparing(false);
        setVolume(0);
        setInterimTranscript("");
    }, [clearPrepareTimeout]);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    return {
        isAvailable,
        isListening,
        isPreparing,
        volume,
        interimTranscript,
        error,
        start,
        stop,
        cancel,
        clearError,
    };
}
