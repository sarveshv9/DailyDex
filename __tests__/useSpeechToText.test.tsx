import React from "react";
import renderer, { act } from "react-test-renderer";
import {
    joinTranscriptParts,
    mapSpeechErrorMessage,
    normalizeSpeechVolume,
    useSpeechToText,
    UseSpeechToTextReturn,
} from "../hooks/useSpeechToText";

type ListenerMap = Record<string, ((event: any) => void)[]>;

const mockListeners: ListenerMap = {};
const mockStart = jest.fn();
const mockStop = jest.fn();
const mockAbort = jest.fn();
const mockIsRecognitionAvailable = jest.fn(() => true);
const mockRequestPermissionsAsync = jest.fn(async () => ({ granted: true }));

function emitMockEvent(eventName: string, payload?: any) {
    const handlers = mockListeners[eventName] ?? [];
    handlers.forEach((fn) => fn(payload));
}

jest.mock("expo-speech-recognition", () => ({
    ExpoSpeechRecognitionModule: {
        isRecognitionAvailable: () => mockIsRecognitionAvailable(),
        requestPermissionsAsync: () => mockRequestPermissionsAsync(),
        start: (opts: any) => mockStart(opts),
        stop: () => mockStop(),
        abort: () => mockAbort(),
        addListener: (eventName: string, fn: (event: any) => void) => {
            if (!mockListeners[eventName]) {
                mockListeners[eventName] = [];
            }
            mockListeners[eventName].push(fn);
            return {
                remove: () => {
                    mockListeners[eventName] = (mockListeners[eventName] ?? []).filter(
                        (item) => item !== fn
                    );
                },
            };
        },
    },
}));

async function mountHook(onTranscriptChange: (text: string) => void) {
    let hookResult: UseSpeechToTextReturn | null = null;

    const TestComponent = () => {
        hookResult = useSpeechToText({ onTranscriptChange });
        return <></>;
    };

    let tree: renderer.ReactTestRenderer;
    await act(async () => {
        tree = renderer.create(<TestComponent />);
    });

    return {
        get current() {
            return hookResult!;
        },
        unmount: async () => {
            await act(async () => {
                tree!.unmount();
            });
        },
    };
}

describe("useSpeechToText helpers", () => {
    it("normalizes volume values into 0..1", () => {
        expect(normalizeSpeechVolume(-2)).toBe(0);
        expect(normalizeSpeechVolume(0)).toBe(0);
        expect(normalizeSpeechVolume(5)).toBe(0.5);
        expect(normalizeSpeechVolume(10)).toBe(1);
        expect(normalizeSpeechVolume(15)).toBe(1);
        expect(normalizeSpeechVolume(Number.NaN)).toBe(0);
    });

    it("joins base text, committed segments, and interim text cleanly", () => {
        expect(joinTranscriptParts("", [], "wake up at 7")).toBe("wake up at 7");
        expect(joinTranscriptParts("Wake up at 7", ["work 9 to 5"], "gym at 6")).toBe(
            "Wake up at 7 work 9 to 5 gym at 6"
        );
        expect(joinTranscriptParts("Wake up at 7 ", ["work 9 to 5"], "")).toBe(
            "Wake up at 7 work 9 to 5"
        );
        expect(joinTranscriptParts("Existing text", [], "")).toBe("Existing text");
    });

    it("maps speech error codes to friendly messages", () => {
        expect(mapSpeechErrorMessage("aborted")).toBeNull();
        expect(mapSpeechErrorMessage("not-allowed")).toContain("permission");
        expect(mapSpeechErrorMessage("no-speech")).toContain("Didn't catch any speech");
        expect(mapSpeechErrorMessage("network")).toContain("Network error");
    });
});

describe("useSpeechToText hook", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        Object.keys(mockListeners).forEach((key) => {
            delete mockListeners[key];
        });
        mockIsRecognitionAvailable.mockReturnValue(true);
        mockRequestPermissionsAsync.mockResolvedValue({ granted: true });
    });

    it("streams interim and final results while appending to existing text", async () => {
        const onTranscriptChange = jest.fn();
        const hook = await mountHook(onTranscriptChange);

        expect(hook.current.isAvailable).toBe(true);

        await act(async () => {
            const started = await hook.current.start("I wake up at 8");
            expect(started).toBe(true);
        });

        expect(mockStart).toHaveBeenCalledWith(
            expect.objectContaining({
                lang: "en-US",
                interimResults: true,
                continuous: true,
                addsPunctuation: true,
            })
        );

        await act(async () => {
            emitMockEvent("start");
        });
        expect(hook.current.isListening).toBe(true);

        await act(async () => {
            emitMockEvent("volumechange", { value: 6 });
        });
        expect(hook.current.volume).toBe(0.6);

        await act(async () => {
            emitMockEvent("result", {
                isFinal: false,
                results: [{ transcript: "and work", confidence: 0, segments: [] }],
            });
        });
        expect(onTranscriptChange).toHaveBeenLastCalledWith("I wake up at 8 and work");

        await act(async () => {
            emitMockEvent("result", {
                isFinal: true,
                results: [{ transcript: "and work 9 to 5", confidence: 0.95, segments: [] }],
            });
        });
        expect(onTranscriptChange).toHaveBeenLastCalledWith("I wake up at 8 and work 9 to 5");

        await act(async () => {
            emitMockEvent("result", {
                isFinal: false,
                results: [{ transcript: "then gym", confidence: 0, segments: [] }],
            });
        });
        expect(onTranscriptChange).toHaveBeenLastCalledWith(
            "I wake up at 8 and work 9 to 5 then gym"
        );

        await act(async () => {
            hook.current.stop();
            emitMockEvent("end");
        });
        expect(mockStop).toHaveBeenCalledTimes(1);
        expect(hook.current.isListening).toBe(false);
        expect(hook.current.volume).toBe(0);

        await hook.unmount();
    });

    it("reports permission denial cleanly without starting recognition", async () => {
        mockRequestPermissionsAsync.mockResolvedValueOnce({ granted: false });
        const onTranscriptChange = jest.fn();
        const hook = await mountHook(onTranscriptChange);

        await act(async () => {
            const started = await hook.current.start("");
            expect(started).toBe(false);
        });

        expect(mockStart).not.toHaveBeenCalled();
        expect(hook.current.isListening).toBe(false);
        expect(hook.current.error).toContain("permissions are required");

        await hook.unmount();
    });

    it("ignores aborted errors when stopped intentionally", async () => {
        const onTranscriptChange = jest.fn();
        const hook = await mountHook(onTranscriptChange);

        await act(async () => {
            await hook.current.start("");
            emitMockEvent("start");
        });

        await act(async () => {
            hook.current.cancel();
            emitMockEvent("error", { error: "aborted", message: "aborted" });
        });

        expect(hook.current.error).toBeNull();
        expect(hook.current.isListening).toBe(false);

        await hook.unmount();
    });

    it("deduplicates cumulative final results and commits trailing interim on end", async () => {
        const onTranscriptChange = jest.fn();
        const hook = await mountHook(onTranscriptChange);

        await act(async () => {
            await hook.current.start("");
            emitMockEvent("start");
        });

        await act(async () => {
            emitMockEvent("result", {
                isFinal: true,
                results: [{ transcript: "wake up at 7", confidence: 0.9, segments: [] }],
            });
            emitMockEvent("result", {
                isFinal: true,
                results: [{ transcript: "wake up at 7 work 9 to 5", confidence: 0.9, segments: [] }],
            });
        });

        expect(onTranscriptChange).toHaveBeenLastCalledWith("wake up at 7 work 9 to 5");

        await act(async () => {
            emitMockEvent("result", {
                isFinal: false,
                results: [{ transcript: "gym at 6", confidence: 0.5, segments: [] }],
            });
            emitMockEvent("end");
        });

        expect(onTranscriptChange).toHaveBeenLastCalledWith("wake up at 7 work 9 to 5 gym at 6");
        expect(hook.current.isListening).toBe(false);

        await hook.unmount();
    });

    it("does not call abort on cancel or unmount when idle", async () => {
        const onTranscriptChange = jest.fn();
        const hook = await mountHook(onTranscriptChange);

        await act(async () => {
            hook.current.cancel();
        });
        expect(mockAbort).not.toHaveBeenCalled();

        await hook.unmount();
        expect(mockAbort).not.toHaveBeenCalled();
    });
});
