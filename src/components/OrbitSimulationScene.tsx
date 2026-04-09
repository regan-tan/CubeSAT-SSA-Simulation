import { useEffect, useRef } from "react";
import {
  ArcGisMapServerImageryProvider,
  CallbackProperty,
  CallbackPositionProperty,
  Cartesian2,
  Cartesian3,
  Color,
  EllipsoidTerrainProvider,
  Entity,
  Ion,
  IonWorldImageryStyle,
  LabelStyle,
  VerticalOrigin,
  Viewer,
  createWorldImageryAsync,
  createWorldTerrainAsync
} from "cesium";
import { createIssSatrec, propagateToCartesian, sampleOrbitPath, simulationDateFromSeconds } from "../lib/issOrbit";

interface OrbitSimulationSceneProps {
  simulationTimeSeconds: number;
  showOrbitPath: boolean;
  realisticScale: boolean;
  simulationStartTime: Date;
}

const ISS_MODEL_URI = "/assets/iss-a.glb";
const ISS_VISUAL_BASE_MODEL_SCALE = 140;
// Assumes the GLB is authored in meters at approximately real ISS dimensions.
const ISS_REALISTIC_MODEL_SCALE = 1;
const ISS_NEAR_DISTANCE = 2_000_000;
const ISS_FAR_DISTANCE = 30_000_000;
const ISS_NEAR_SCALE_FACTOR = 1.35;
const ISS_FAR_SCALE_FACTOR = 0.38;
const ISS_LABEL_BASE_OFFSET = -44;

const lerpByDistance = (
  distance: number,
  nearDistance: number,
  nearValue: number,
  farDistance: number,
  farValue: number
): number => {
  if (distance <= nearDistance) {
    return nearValue;
  }
  if (distance >= farDistance) {
    return farValue;
  }
  const t = (distance - nearDistance) / (farDistance - nearDistance);
  return nearValue + t * (farValue - nearValue);
};

const applyBestAvailableImagery = async (viewer: Viewer) => {
  viewer.imageryLayers.removeAll();

  try {
    const ionImagery = await createWorldImageryAsync({
      style: IonWorldImageryStyle.AERIAL_WITH_LABELS
    });
    viewer.imageryLayers.addImageryProvider(ionImagery);
    return;
  } catch (ionError) {
    console.warn("Cesium Ion imagery unavailable, falling back to ArcGIS imagery.", ionError);
  }

  const arcGisImagery = await ArcGisMapServerImageryProvider.fromUrl(
    "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer"
  );
  const arcGisLabels = await ArcGisMapServerImageryProvider.fromUrl(
    "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer"
  );

  viewer.imageryLayers.addImageryProvider(arcGisImagery);
  viewer.imageryLayers.addImageryProvider(arcGisLabels);
};

const applyBestAvailableTerrain = async (viewer: Viewer) => {
  try {
    viewer.terrainProvider = await createWorldTerrainAsync();
  } catch (terrainError) {
    console.warn("Cesium world terrain unavailable, using ellipsoid terrain.", terrainError);
    viewer.terrainProvider = new EllipsoidTerrainProvider();
  }
};

export function OrbitSimulationScene({
  simulationTimeSeconds,
  showOrbitPath,
  realisticScale,
  simulationStartTime
}: OrbitSimulationSceneProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const issEntityRef = useRef<Entity | null>(null);
  const orbitEntityRef = useRef<Entity | null>(null);
  const simulationTimeRef = useRef(simulationTimeSeconds);
  const simulationStartTimeRef = useRef(simulationStartTime);
  const realisticScaleRef = useRef(realisticScale);
  const satrecRef = useRef(createIssSatrec());
  const lastKnownIssPositionRef = useRef(Cartesian3.fromDegrees(0, 0, 408000));

  useEffect(() => {
    simulationTimeRef.current = simulationTimeSeconds;
    const viewer = viewerRef.current;
    if (viewer) {
      viewer.scene.requestRender();
    }
  }, [simulationTimeSeconds]);

  useEffect(() => {
    simulationStartTimeRef.current = simulationStartTime;
  }, [simulationStartTime]);

  useEffect(() => {
    realisticScaleRef.current = realisticScale;
    const viewer = viewerRef.current;
    if (viewer) {
      viewer.scene.requestRender();
    }
  }, [realisticScale]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN?.trim();
    if (ionToken) {
      Ion.defaultAccessToken = ionToken;
    }

    const viewer = new Viewer(container, {
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      navigationHelpButton: false,
      sceneModePicker: false,
      scene3DOnly: true,
      selectionIndicator: false,
      timeline: false,
      shouldAnimate: false,
      terrainProvider: new EllipsoidTerrainProvider()
    });
    viewerRef.current = viewer;

    const controls = viewer.scene.screenSpaceCameraController;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enableTranslate = false;
    controls.enableTilt = false;
    controls.enableLook = false;
    controls.minimumZoomDistance = 700000;
    controls.maximumZoomDistance = 80000000;
    controls.inertiaTranslate = 0;

    viewer.scene.skyAtmosphere.show = false;
    viewer.scene.skyBox.show = false;
    viewer.scene.sun.show = false;
    viewer.scene.globe.showGroundAtmosphere = false;
    viewer.scene.globe.enableLighting = false;
    viewer.scene.globe.depthTestAgainstTerrain = true;

    if (viewer.scene.moon) {
      viewer.scene.moon.show = false;
    }

    viewer.camera.setView({
      destination: Cartesian3.fromDegrees(104, 15, 22000000)
    });

    const computeIssScaleFactor = () => {
      const activeViewer = viewerRef.current;
      if (!activeViewer) {
        return ISS_FAR_SCALE_FACTOR;
      }
      const distance = Cartesian3.distance(
        activeViewer.camera.positionWC,
        lastKnownIssPositionRef.current
      );
      return lerpByDistance(
        distance,
        ISS_NEAR_DISTANCE,
        ISS_NEAR_SCALE_FACTOR,
        ISS_FAR_DISTANCE,
        ISS_FAR_SCALE_FACTOR
      );
    };

    const issPosition = new CallbackPositionProperty((time, result) => {
      const simulationDate = simulationDateFromSeconds(
        simulationStartTimeRef.current,
        simulationTimeRef.current
      );
      const position = propagateToCartesian(satrecRef.current, simulationDate, result);
      if (position) {
        Cartesian3.clone(position, lastKnownIssPositionRef.current);
      }
      return Cartesian3.clone(lastKnownIssPositionRef.current, result);
    }, false);

    issEntityRef.current = viewer.entities.add({
      id: "iss",
      position: issPosition,
      model: {
        uri: ISS_MODEL_URI,
        scale: new CallbackProperty(() => {
          if (realisticScaleRef.current) {
            return ISS_REALISTIC_MODEL_SCALE;
          }
          return ISS_VISUAL_BASE_MODEL_SCALE * computeIssScaleFactor();
        }, false),
        minimumPixelSize: 0,
        maximumScale: 2000
      },
      label: {
        text: "ISS",
        font: "15px 'Noto Sans', 'Segoe UI', Arial, sans-serif",
        style: LabelStyle.FILL_AND_OUTLINE,
        fillColor: Color.WHITE,
        outlineColor: Color.BLACK,
        outlineWidth: 3,
        verticalOrigin: VerticalOrigin.BOTTOM,
        scale: new CallbackProperty(() => computeIssScaleFactor(), false),
        pixelOffset: new CallbackProperty(
          () => new Cartesian2(0, ISS_LABEL_BASE_OFFSET * computeIssScaleFactor()),
          false
        )
      }
    });

    orbitEntityRef.current = viewer.entities.add({
      id: "iss-orbit-path",
      show: showOrbitPath,
      polyline: {
        positions: [],
        width: 2,
        material: Color.CYAN.withAlpha(0.8)
      }
    });

    let destroyed = false;
    void (async () => {
      await applyBestAvailableImagery(viewer);
      if (destroyed) {
        return;
      }
      await applyBestAvailableTerrain(viewer);
      if (destroyed) {
        return;
      }
      viewer.scene.globe.maximumScreenSpaceError = 1.5;
      viewer.scene.requestRender();
    })();

    return () => {
      destroyed = true;
      issEntityRef.current = null;
      orbitEntityRef.current = null;
      viewerRef.current = null;
      if (!viewer.isDestroyed()) {
        viewer.destroy();
      }
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    const orbitEntity = orbitEntityRef.current;
    if (!viewer || !orbitEntity || !orbitEntity.polyline) {
      return;
    }

    orbitEntity.show = showOrbitPath;
    if (!showOrbitPath) {
      viewer.scene.requestRender();
      return;
    }

    orbitEntity.polyline.positions = sampleOrbitPath({
      satrec: satrecRef.current,
      simulationStartTime: simulationStartTimeRef.current,
      centerSimulationTimeSeconds: simulationTimeRef.current,
      sampleCount: 180
    });

    viewer.scene.requestRender();
  }, [showOrbitPath, simulationTimeSeconds]);

  return <div ref={containerRef} className="scene-canvas" />;
}
