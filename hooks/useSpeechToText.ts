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
    const isIntentionalStopRef = useRef(false);
    const onTranscriptChangeRef = useRef(onTranscriptChange);
    const onListeningChangeRef = useRef(onListeningChange);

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
                setIsPreparing(false);
                setIsListening(true);
                setError(null);
                onListeningChangeRef.current?.(true);
            })
        );

        subscriptions.push(
            mod.addListener("end", () => {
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
                    const prev = committedSegmentsRef.current;
                    if (prev[prev.length - 1] !== transcript) {
                        committedSegmentsRef.current = [...prev, transcript];
                    }
                    setInterimTranscript("");
                    onTranscriptChangeRef.current(
                        joinTranscriptParts(baseTextRef.current, committedSegmentsRef.current, "")
                    );
                } else {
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
            subscriptions.forEach((sub) => sub.remove());
            try {
                mod.abort();
            } catch {
                // Ignore cleanup errors if recognition is already inactive
            }
        };
    }, []);

    const start = useCallback(
        async (currentText = ""): Promise<boolean> => {
            const mod = moduleRef.current;
            if (!mod) {
                setError(
                    "Voice dictation isn't available in this runtime. Use a development build or supported browser."
                );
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

                mod.start(options);
                return true;
            } catch (err) {
                setIsPreparing(false);
                setIsListening(false);
                const message =
                    err instanceof Error ? err.message : "Could not start voice dictation.";
                setError(message);
                return false;
            }
        },
        [contextualStrings, lang]
    );

    const stop = useCallback(() => {
        const mod = moduleRef.current;
        if (!mod) return;
        isIntentionalStopRef.current = true;
        try {
            mod.stop();
        } catch {
            setIsListening(false);
            setIsPreparing(false);
            setVolume(0);
        }
    }, []);

    const cancel = useCallback(() => {
        const mod = moduleRef.current;
        if (!mod) return;
        isIntentionalStopRef.current = true;
        try {
            mod.abort();
        } catch {
            // Ignore
        }
        setIsListening(false);
        setIsPreparing(false);
        setVolume(0);
        setInterimTranscript("");
    }, []);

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
