import { useMemo, useState } from "react";
import { OrbitPlaybackControls } from "./components/OrbitPlaybackControls";
import { OrbitSimulationScene } from "./components/OrbitSimulationScene";
import { useSimulationPlayback } from "./hooks/useSimulationPlayback";

const SIMULATION_DURATION_SECONDS = 3 * 60 * 60;

export default function App(): JSX.Element {
  const [showOrbitPath, setShowOrbitPath] = useState(true);
  const [realisticScale, setRealisticScale] = useState(false);
  const simulationStartTime = useMemo(() => new Date("2026-04-09T00:00:00.000Z"), []);
  const playback = useSimulationPlayback({
    durationSeconds: SIMULATION_DURATION_SECONDS,
    initialSpeed: 100
  });

  return (
    <main className="app-shell">
      <OrbitSimulationScene
        simulationTimeSeconds={playback.simulationTimeSeconds}
        showOrbitPath={showOrbitPath}
        realisticScale={realisticScale}
        simulationStartTime={simulationStartTime}
      />

      <OrbitPlaybackControls
        simulationTimeSeconds={playback.simulationTimeSeconds}
        durationSeconds={playback.durationSeconds}
        isPlaying={playback.isPlaying}
        speed={playback.speed}
        showOrbitPath={showOrbitPath}
        realisticScale={realisticScale}
        onTogglePlayPause={playback.togglePlayPause}
        onReset={playback.reset}
        onSeek={playback.seek}
        onSpeedChange={playback.setSpeed}
        onShowOrbitPathChange={setShowOrbitPath}
        onRealisticScaleChange={setRealisticScale}
      />
    </main>
  );
}
