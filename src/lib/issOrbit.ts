import { Cartesian3, Math as CesiumMath } from "cesium";
import * as satellite from "satellite.js";

export const ISS_TLE_LINE1 =
  "1 25544U 98067A   26068.51774306  .00016717  00000+0  30055-3 0  9992";
export const ISS_TLE_LINE2 =
  "2 25544  51.6398 216.2027 0005137  65.3378  57.6258 15.50346871501742";

const DEFAULT_ORBITAL_PERIOD_SECONDS = 92 * 60;

export type Satrec = ReturnType<typeof satellite.twoline2satrec>;

export const createIssSatrec = (): Satrec => satellite.twoline2satrec(ISS_TLE_LINE1, ISS_TLE_LINE2);

export const simulationDateFromSeconds = (startTime: Date, simulationTimeSeconds: number): Date =>
  new Date(startTime.getTime() + simulationTimeSeconds * 1000);

export const propagateToCartesian = (
  satrec: Satrec,
  date: Date,
  result?: Cartesian3
): Cartesian3 | null => {
  const propagation = satellite.propagate(satrec, date);
  if (!propagation.position) {
    return null;
  }

  const gmst = satellite.gstime(date);
  const geodetic = satellite.eciToGeodetic(propagation.position, gmst);

  return Cartesian3.fromDegrees(
    CesiumMath.toDegrees(geodetic.longitude),
    CesiumMath.toDegrees(geodetic.latitude),
    geodetic.height * 1000,
    undefined,
    result
  );
};

export const getOrbitalPeriodSeconds = (satrec: Satrec): number => {
  const meanMotionRadPerMinute = satrec.no;
  if (!Number.isFinite(meanMotionRadPerMinute) || meanMotionRadPerMinute <= 0) {
    return DEFAULT_ORBITAL_PERIOD_SECONDS;
  }

  return (2 * Math.PI * 60) / meanMotionRadPerMinute;
};

interface OrbitPathOptions {
  satrec: Satrec;
  simulationStartTime: Date;
  centerSimulationTimeSeconds: number;
  sampleCount?: number;
}

export const sampleOrbitPath = ({
  satrec,
  simulationStartTime,
  centerSimulationTimeSeconds,
  sampleCount = 180
}: OrbitPathOptions): Cartesian3[] => {
  const orbitalPeriodSeconds = getOrbitalPeriodSeconds(satrec);
  const halfPeriod = orbitalPeriodSeconds / 2;
  const startTimeSeconds = centerSimulationTimeSeconds - halfPeriod;
  const step = orbitalPeriodSeconds / Math.max(sampleCount - 1, 1);

  const positions: Cartesian3[] = [];
  for (let index = 0; index < sampleCount; index += 1) {
    const sampleSimulationTime = startTimeSeconds + step * index;
    const date = simulationDateFromSeconds(simulationStartTime, sampleSimulationTime);
    const position = propagateToCartesian(satrec, date);
    if (position) {
      positions.push(position);
    }
  }

  return positions;
};
