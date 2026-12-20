import { useSyncExternalStore } from "react";
import { useTimerStore } from "../stores/timerStore";
import { calculateRemainingSeconds } from "../utils/timeMath";

function subscribe(callback: () => void) {
  const unsubscribeStore = useTimerStore.subscribe(() => {
    callback();
  });

  const interval = setInterval(() => {
    const { isActive, targetEndTime } = useTimerStore.getState();
    if (isActive && targetEndTime) {
      callback();
    }
  }, 500);

  return () => {
    unsubscribeStore();
    clearInterval(interval);
  };
}

function getSnapshot(): number {
  const { targetEndTime, isActive, pausedTimeRemaining, isCompleted, duration } =
    useTimerStore.getState();

  if (isCompleted) return 0;
  if (isActive && targetEndTime) {
    return calculateRemainingSeconds(targetEndTime);
  }
  return pausedTimeRemaining ?? duration ?? 0;
}

export function useTimerRemainingSeconds(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
