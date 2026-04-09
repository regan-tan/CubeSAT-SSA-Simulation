import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type PlaybackSpeed = 100 | 500 | 1000;

interface UseSimulationPlaybackOptions {
  durationSeconds: number;
  initialSpeed?: PlaybackSpeed;
  initialTimeSeconds?: number;
}

interface UseSimulationPlaybackResult {
  simulationTimeSeconds: number;
  durationSeconds: number;
  progress: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  play: () => void;
  pause: () => void;
  togglePlayPause: () => void;
  reset: () => void;
  setSpeed: (speed: PlaybackSpeed) => void;
  seek: (seconds: number) => void;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export function useSimulationPlayback({
  durationSeconds,
  initialSpeed = 100,
  initialTimeSeconds = 0
}: UseSimulationPlaybackOptions): UseSimulationPlaybackResult {
  const [simulationTimeSeconds, setSimulationTimeSeconds] = useState<number>(() =>
    clamp(initialTimeSeconds, 0, durationSeconds)
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeedState] = useState<PlaybackSpeed>(initialSpeed);

  const durationRef = useRef(durationSeconds);
  const speedRef = useRef(speed);
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);

  useEffect(() => {
    durationRef.current = durationSeconds;
    setSimulationTimeSeconds((previous) => clamp(previous, 0, durationSeconds));
  }, [durationSeconds]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const stopAnimationLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastFrameTimeRef.current = null;
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      stopAnimationLoop();
      return;
    }

    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) {
        return;
      }

      const previousNow = lastFrameTimeRef.current ?? now;
      lastFrameTimeRef.current = now;
      const deltaRealSeconds = (now - previousNow) / 1000;
      let reachedEnd = false;

      setSimulationTimeSeconds((previous) => {
        const next = previous + deltaRealSeconds * speedRef.current;
        if (next >= durationRef.current) {
          reachedEnd = true;
          return durationRef.current;
        }
        return next;
      });

      if (reachedEnd) {
        setIsPlaying(false);
        stopAnimationLoop();
        return;
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      stopAnimationLoop();
    };
  }, [isPlaying, stopAnimationLoop]);

  const play = useCallback(() => {
    setSimulationTimeSeconds((previous) => {
      if (previous >= durationRef.current) {
        return 0;
      }
      return previous;
    });
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((previous) => !previous);
  }, []);

  const reset = useCallback(() => {
    setIsPlaying(false);
    setSimulationTimeSeconds(0);
  }, []);

  const setSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    setSpeedState(nextSpeed);
  }, []);

  const seek = useCallback((seconds: number) => {
    setSimulationTimeSeconds(clamp(seconds, 0, durationRef.current));
  }, []);

  const progress = useMemo(() => {
    if (durationSeconds <= 0) {
      return 0;
    }
    return simulationTimeSeconds / durationSeconds;
  }, [simulationTimeSeconds, durationSeconds]);

  return {
    simulationTimeSeconds,
    durationSeconds,
    progress,
    isPlaying,
    speed,
    play,
    pause,
    togglePlayPause,
    reset,
    setSpeed,
    seek
  };
}
