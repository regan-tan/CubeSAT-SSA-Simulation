import type { ChangeEvent } from "react";
import type { PlaybackSpeed } from "../hooks/useSimulationPlayback";

interface OrbitPlaybackControlsProps {
  simulationTimeSeconds: number;
  durationSeconds: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  showOrbitPath: boolean;
  realisticScale: boolean;
  onTogglePlayPause: () => void;
  onReset: () => void;
  onSeek: (seconds: number) => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onShowOrbitPathChange: (show: boolean) => void;
  onRealisticScaleChange: (enabled: boolean) => void;
}

const SPEED_OPTIONS: PlaybackSpeed[] = [100, 500, 1000];

const formatClockTime = (seconds: number): string => {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(wholeSeconds / 3600)
    .toString()
    .padStart(2, "0");
  const minutes = Math.floor((wholeSeconds % 3600) / 60)
    .toString()
    .padStart(2, "0");
  const secs = (wholeSeconds % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}:${secs}`;
};

export function OrbitPlaybackControls({
  simulationTimeSeconds,
  durationSeconds,
  isPlaying,
  speed,
  showOrbitPath,
  realisticScale,
  onTogglePlayPause,
  onReset,
  onSeek,
  onSpeedChange,
  onShowOrbitPathChange,
  onRealisticScaleChange
}: OrbitPlaybackControlsProps): JSX.Element {
  const handleSliderChange = (event: ChangeEvent<HTMLInputElement>) => {
    onSeek(Number(event.target.value));
  };

  const handleSpeedChange = (event: ChangeEvent<HTMLSelectElement>) => {
    onSpeedChange(Number(event.target.value) as PlaybackSpeed);
  };

  return (
    <section className="playback-panel" aria-label="Orbit playback controls">
      <div className="playback-row">
        <button
          type="button"
          className="playback-button"
          onClick={onTogglePlayPause}
          aria-label={isPlaying ? "Pause simulation playback" : "Play simulation playback"}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>

        <button
          type="button"
          className="playback-button playback-button-secondary"
          onClick={onReset}
          aria-label="Reset simulation to the beginning"
        >
          Reset
        </button>

        <label className="playback-field">
          <span>Speed</span>
          <select value={speed} onChange={handleSpeedChange} aria-label="Playback speed">
            {SPEED_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}x
              </option>
            ))}
          </select>
        </label>

        <label className="playback-field playback-toggle">
          <input
            type="checkbox"
            checked={showOrbitPath}
            onChange={(event) => onShowOrbitPathChange(event.target.checked)}
            aria-label="Toggle ISS orbit path visibility"
          />
          <span>Show ISS orbit path</span>
        </label>

        <label className="playback-field playback-toggle">
          <input
            type="checkbox"
            checked={realisticScale}
            onChange={(event) => onRealisticScaleChange(event.target.checked)}
            aria-label="Toggle realistic ISS scale"
          />
          <span>Realistic ISS scale</span>
        </label>
      </div>

      <div className="playback-row playback-slider-row">
        <label htmlFor="simulation-time-slider" className="playback-slider-label">
          Time
        </label>
        <input
          id="simulation-time-slider"
          type="range"
          min={0}
          max={durationSeconds}
          step={0.1}
          value={Math.min(simulationTimeSeconds, durationSeconds)}
          onChange={handleSliderChange}
          aria-label="Simulation time"
        />
      </div>

      <div className="playback-readouts" aria-live="polite">
        <span>Simulation time: {formatClockTime(simulationTimeSeconds)}</span>
        <span>Playback speed: {speed}x</span>
      </div>
    </section>
  );
}
