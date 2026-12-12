// context/AudioContext.tsx
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SONG_LIST } from '../constants/songs';

interface AudioContextType {
  selectedSong: number;
  setSelectedSong: (id: number) => void;
  isPlaying: boolean;
  audioError: string | null;
  clearAudioError: () => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

const RAMP_DURATION_MS = 350;
const RAMP_STEPS = 7;

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [selectedSong, _setSelectedSong] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const soundRef = useRef<AudioPlayer | null>(null);
  const rampTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearRamp = useCallback(() => {
    if (rampTimerRef.current) {
      clearInterval(rampTimerRef.current);
      rampTimerRef.current = null;
    }
  }, []);

  const clearAudioError = useCallback(() => {
    setAudioError(null);
  }, []);

  // Set audio mode on mount
  useEffect(() => {
    const setupAudio = async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
        });
      } catch {
        // Ignore silent-mode setup failures on unsupported platforms
      }
    };
    setupAudio();
  }, []);

  // Unload sound safely on component unmount
  useEffect(() => {
    return () => {
      clearRamp();
      if (soundRef.current) {
        try {
          soundRef.current.remove();
        } catch {
          // Ignore unmount cleanup error
        }
      }
    };
  }, [clearRamp]);

  const rampVolume = useCallback(
    (player: AudioPlayer, from: number, to: number, onComplete?: () => void) => {
      clearRamp();
      const supportsVolume = typeof (player as { volume?: number }).volume === 'number';
      if (!supportsVolume) {
        onComplete?.();
        return;
      }

      try {
        (player as { volume: number }).volume = from;
      } catch {
        onComplete?.();
        return;
      }

      let step = 0;
      const stepMs = Math.max(16, Math.round(RAMP_DURATION_MS / RAMP_STEPS));
      rampTimerRef.current = setInterval(() => {
        step += 1;
        const t = Math.min(1, step / RAMP_STEPS);
        try {
          (player as { volume: number }).volume = from + (to - from) * t;
        } catch {
          clearRamp();
          onComplete?.();
          return;
        }
        if (step >= RAMP_STEPS) {
          clearRamp();
          onComplete?.();
        }
      }, stepMs);
    },
    [clearRamp]
  );

  const stopSound = useCallback(async () => {
    const current = soundRef.current;
    if (!current) {
      setIsPlaying(false);
      return;
    }
    soundRef.current = null;
    setIsPlaying(false);

    rampVolume(current, 1, 0, () => {
      try {
        current.pause();
        current.remove();
      } catch {
        // Ignore unload error
      }
    });
  }, [rampVolume]);

  const playSound = useCallback(async (id: number) => {
    const song = SONG_LIST.find((s) => s.id === id);
    if (!song) return;

    clearRamp();
    setAudioError(null);

    // Always unload previous sound when loading a new one
    if (soundRef.current) {
      try {
        soundRef.current.pause();
        soundRef.current.remove();
      } catch {
        // Ignore unload error
      }
      soundRef.current = null;
    }

    try {
      const player = createAudioPlayer(song.file);
      player.loop = true;
      const supportsVolume = typeof (player as { volume?: number }).volume === 'number';
      if (supportsVolume) {
        try {
          (player as { volume: number }).volume = 0;
        } catch {
          // Ignore if player volume is read-only
        }
      }
      player.play();
      soundRef.current = player;
      setIsPlaying(true);
      if (supportsVolume) {
        rampVolume(player, 0, 1);
      }
    } catch {
      setIsPlaying(false);
      setAudioError('Unable to play ambient soundscape');
    }
  }, [clearRamp, rampVolume]);

  const setSelectedSong = useCallback((id: number) => {
    _setSelectedSong(id);
    setAudioError(null);

    if (id === 0) {
      stopSound();
    } else {
      playSound(id);
    }
  }, [playSound, stopSound]);

  const value = useMemo(() => ({
    selectedSong,
    setSelectedSong,
    isPlaying,
    audioError,
    clearAudioError,
  }), [selectedSong, setSelectedSong, isPlaying, audioError, clearAudioError]);

  return (
    <AudioContext.Provider value={value}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
};
