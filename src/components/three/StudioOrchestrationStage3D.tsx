import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { ProjectStatus, ProjectSummary, ScreenId } from '../../types/aipos';
import { StatusText } from '../ui/Primitives';
import {
  buildConduitSystem,
  buildCoreBrainHub,
  buildPillarStation,
  buildProjectPods,
  createStudioMaterialPalette,
  type ConduitPacketSystem,
  type CoreBrainRig,
  type InteractiveHitMeta,
  type MaterialPalette,
  type PillarStationRig,
  type ProjectPodRig,
} from './studioModels';
import {
  createBrushedMetalRoughnessMap,
  createContactShadowTexture,
  createStageCalibrationTexture,
} from './studioTextures';

export type CameraPresetKey = 'overview' | 'production' | 'clipping' | 'brain' | 'top';

interface CameraPreset {
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  overview: { label: 'Overview', position: [0, 7.6, 12.6], target: [0, 1.0, 0] },
  production: { label: 'Production', position: [-7.4, 4.4, 5.4], target: [-3.9, 1.0, -2.25] },
  clipping: { label: 'Clipping', position: [7.4, 4.4, 5.2], target: [3.9, 1.0, -2.25] },
  brain: { label: 'Brain Core', position: [2.8, 4.4, 7.6], target: [0, 1.3, 1.8] },
  top: { label: 'Top Matrix', position: [0.01, 15.5, 2.2], target: [0, 0.4, 0] },
};

// Reusable math scratchpad outside render loop (zero GC)
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _bgTargetColor = new THREE.Color();

function disposeObjectTree(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
  });
}

export function StudioOrchestrationStage3D({
  projects,
  darkMode,
  onNavigate,
  onOpenProject,
  onControlProject,
  initialPreset = 'overview',
  size = 'hero',
  stageTitle = 'AIPOS Core Orchestration Stage',
  stageSubtitle = 'DEMO 3D Spatial Topology · Drag to orbit, scroll to zoom, click any node',
  isolatedProjectId,
  divisionScope = 'all',
}: {
  projects: ProjectSummary[];
  darkMode: boolean;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
  onControlProject?: (
    projectId: string,
    payload: { status?: ProjectStatus; priority?: 'high' | 'normal' | 'low' }
  ) => void;
  initialPreset?: CameraPresetKey;
  size?: 'hero' | 'compact';
  stageTitle?: string;
  stageSubtitle?: string;
  isolatedProjectId?: string;
  divisionScope?: 'all' | 'production' | 'clipping';
}) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(size === 'compact');
  const [activePreset, setActivePreset] = useState<CameraPresetKey>(initialPreset);
  const [explodedTarget, setExplodedTarget] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState<0.5 | 1 | 2>(1);
  const [motionPaused, setMotionPaused] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });
  const [hoveredMeta, setHoveredMeta] = useState<InteractiveHitMeta | null>(null);
  const [selectedMeta, setSelectedMeta] = useState<InteractiveHitMeta | null>(null);

  const visibleProjects = useMemo(() => {
    if (isolatedProjectId) {
      return projects.filter((p) => p.id === isolatedProjectId);
    }
    if (divisionScope === 'all') return projects;
    return projects.filter((p) => p.division === divisionScope);
  }, [projects, isolatedProjectId, divisionScope]);

  // Mutable refs read inside the WebGL loop without recreating the renderer
  const darkModeRef = useRef(darkMode);
  const explodedTargetRef = useRef(explodedTarget);
  const speedRef = useRef(speedMultiplier);
  const motionPausedRef = useRef(motionPaused);
  const cameraTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS[initialPreset].position),
    target: new THREE.Vector3(...CAMERA_PRESETS[initialPreset].target),
  });

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    mats: MaterialPalette;
    coreRig: CoreBrainRig;
    pillars: PillarStationRig[];
    dynamicGroup: THREE.Group;
    pods: ProjectPodRig[];
    conduits: ConduitPacketSystem | null;
    floorMesh: THREE.Mesh;
    floorTex: THREE.CanvasTexture;
    hemiLight: THREE.HemisphereLight;
    maxAnisotropy: number;
    raycastTargets: THREE.Object3D[];
    hoveredId: string | null;
    selectedId: string | null;
  } | null>(null);

  useEffect(() => {
    darkModeRef.current = darkMode;
    const refs = sceneRefs.current;
    if (!refs) return;
    const nextFloorTex = createStageCalibrationTexture(darkMode, refs.maxAnisotropy);
    const floorMat = refs.floorMesh.material as THREE.MeshStandardMaterial;
    refs.floorTex.dispose();
    refs.floorTex = nextFloorTex;
    floorMat.map = nextFloorTex;
    floorMat.needsUpdate = true;
    refs.hemiLight.intensity = darkMode ? 0.65 : 0.95;
  }, [darkMode]);

  useEffect(() => {
    explodedTargetRef.current = explodedTarget;
  }, [explodedTarget]);

  useEffect(() => {
    speedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    motionPausedRef.current = motionPaused;
  }, [motionPaused]);

  // Smoothly update camera preset when navigating between sub-sections within the same screen module
  useEffect(() => {
    setActivePreset(initialPreset);
    const preset = CAMERA_PRESETS[initialPreset];
    cameraTransitionRef.current.pos.set(...preset.position);
    cameraTransitionRef.current.target.set(...preset.target);
    cameraTransitionRef.current.active = true;
  }, [initialPreset]);

  // Keyboard shortcut 'H' to collapse/expand bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'Escape' && expanded) {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  const projectsSignature = useMemo(
    () =>
      visibleProjects
        .map((p) => `${p.id}:${p.status}:${p.progressPct}:${p.rightsState}:${p.spentUsd}`)
        .join('|'),
    [visibleProjects]
  );

  // Primary WebGL setup — mounts once inside isolated container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialW = Math.max(320, container.clientWidth);
    const initialH = Math.max(240, container.clientHeight);
    renderer.setSize(initialW, initialH);

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const initialBg = darkModeRef.current ? 0x0b0f17 : 0xeaecef;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.FogExp2(initialBg, 0.022);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const startPreset = CAMERA_PRESETS[initialPreset];
    const camera = new THREE.PerspectiveCamera(44, initialW / initialH, 0.1, 120);
    camera.position.set(...startPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...startPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minPolarAngle = 0.18;
    controls.autoRotate = false;

    const onControlsStart = () => {
      cameraTransitionRef.current.active = false;
    };
    controls.addEventListener('start', onControlsStart);

    // Three-Point Studio Lighting + Warm/Cool Contrast
    const hemiLight = new THREE.HemisphereLight(
      0xcbd5e1,
      0x1e293b,
      darkModeRef.current ? 0.65 : 0.95
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.9);
    keyLight.position.set(9, 14, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.85);
    rimLight.position.set(-10, 6, -9);
    scene.add(rimLight);

    // Procedural Textures & Materials
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const brushedMap = createBrushedMetalRoughnessMap();
    const shadowMap = createContactShadowTexture();
    const floorTex = createStageCalibrationTexture(darkModeRef.current, maxAnisotropy);
    const mats = createStudioMaterialPalette(isSoftwareGl, brushedMap, shadowMap);

    // Studio Calibration Stage Floor
    const floorGeo = new THREE.CircleGeometry(15.5, 72);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Core Brain Hub + 3 Pillar Stations
    const coreRig = buildCoreBrainHub(mats);
    scene.add(coreRig.root);

    const pillars: PillarStationRig[] = [
      buildPillarStation('production', new THREE.Vector3(-3.9, 0, -2.25), mats),
      buildPillarStation('clipping', new THREE.Vector3(3.9, 0, -2.25), mats),
      buildPillarStation('brain', new THREE.Vector3(0, 0, 4.4), mats),
    ];
    pillars.forEach((p) => scene.add(p.root));

    // Dynamic Project Pods + Conduit Group
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const pods = buildProjectPods(visibleProjects, mats);
    pods.forEach((pod) => dynamicGroup.add(pod.root));
    const conduits = buildConduitSystem(pillars, pods, mats);
    dynamicGroup.add(conduits.group);

    // If an isolated project is specified, focus camera smoothly onto that pod
    if (isolatedProjectId && pods.length === 1) {
      const targetMeta = pods[0].proxy.userData as InteractiveHitMeta;
      setSelectedMeta(targetMeta);
      const [tx, ty, tz] = targetMeta.focusTarget;
      const offsetVec = new THREE.Vector3(tx, 0, tz);
      if (offsetVec.lengthSq() > 0.01) {
        offsetVec.normalize();
        camera.position.set(tx + offsetVec.x * 3.8 + 1.4, ty + 3.2, tz + offsetVec.z * 3.8 + 2.2);
        controls.target.set(tx, ty, tz);
      }
    }

    const raycastTargets: THREE.Object3D[] = [
      coreRig.proxy,
      ...pillars.map((p) => p.proxy),
      ...pods.map((p) => p.proxy),
    ];

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      mats,
      coreRig,
      pillars,
      dynamicGroup,
      pods,
      conduits,
      floorMesh,
      floorTex,
      hemiLight,
      maxAnisotropy,
      raycastTargets,
      hoveredId: null,
      selectedId: isolatedProjectId ?? null,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting Setup (layer 1, throttled pointermove)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let lastRaycastMs = 0;
    let pointerDownXY = { x: 0, y: 0 };

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 50) return;
      lastRaycastMs = now;
      const refs = sceneRefs.current;
      if (!refs) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(refs.raycastTargets, false);

      if (hits.length > 0) {
        const meta = hits[0].object.userData as InteractiveHitMeta;
        renderer.domElement.style.cursor = 'pointer';
        if (refs.hoveredId !== meta.id) {
          refs.hoveredId = meta.id;
          setHoveredMeta(meta);
        }
      } else {
        renderer.domElement.style.cursor = 'grab';
        if (refs.hoveredId !== null) {
          refs.hoveredId = null;
          setHoveredMeta(null);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
      if (dist > 6) return;
      const refs = sceneRefs.current;
      if (!refs) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(refs.raycastTargets, false);

      if (hits.length > 0) {
        const meta = hits[0].object.userData as InteractiveHitMeta;
        refs.selectedId = meta.id;
        setSelectedMeta(meta);

        const [tx, ty, tz] = meta.focusTarget;
        cameraTransitionRef.current.target.set(tx, ty, tz);
        const offsetVec = _vec3.set(tx, 0, tz);
        if (offsetVec.lengthSq() < 0.01) {
          cameraTransitionRef.current.pos.set(2.8, 4.4, 7.4);
        } else {
          offsetVec.normalize();
          cameraTransitionRef.current.pos.set(
            tx + offsetVec.x * 3.6 + 1.4,
            ty + 3.2,
            tz + offsetVec.z * 3.6 + 2.2
          );
        }
        cameraTransitionRef.current.active = true;
      } else {
        refs.selectedId = null;
        setSelectedMeta(null);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, Math.floor(entry.contentRect.width));
      const h = Math.max(200, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let simTime = 0;
    let explodedCurrent = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const refs = sceneRefs.current;
      if (!refs) return;

      const rawDelta = Math.min(clock.getDelta(), 0.1);
      const activeSpeed = motionPausedRef.current ? 0 : speedRef.current;
      const dt = rawDelta * activeSpeed;
      simTime += dt;

      _bgTargetColor.setHex(darkModeRef.current ? 0x0b0f17 : 0xeaecef);
      if (refs.scene.background instanceof THREE.Color) {
        refs.scene.background.lerp(_bgTargetColor, 1 - Math.exp(-8 * rawDelta));
      }
      if (refs.scene.fog instanceof THREE.FogExp2) {
        refs.scene.fog.color.lerp(_bgTargetColor, 1 - Math.exp(-8 * rawDelta));
      }

      explodedCurrent = THREE.MathUtils.damp(
        explodedCurrent,
        explodedTargetRef.current,
        7.5,
        rawDelta
      );
      refs.coreRig.tierGimbals.position.y = 2.05 + explodedCurrent * 1.15;
      refs.coreRig.tierCrown.position.y = 3.55 + explodedCurrent * 2.2;
      refs.pillars.forEach((p) => {
        p.tierHero.position.y = 0.5 + explodedCurrent * 0.95;
      });
      refs.pods.forEach((pod, idx) => {
        const hoverBoost =
          refs.hoveredId === pod.project.id || refs.selectedId === pod.project.id ? 0.22 : 0;
        pod.root.position.y =
          explodedCurrent * 0.35 +
          hoverBoost +
          Math.sin(simTime * 1.4 + idx) * (motionPausedRef.current ? 0 : 0.03);
      });

      if (!motionPausedRef.current) {
        refs.coreRig.gimbalOuter.rotation.y = simTime * 0.32;
        refs.coreRig.gimbalOuter.rotation.x = Math.sin(simTime * 0.45) * 0.25;
        refs.coreRig.gimbalMid.rotation.z = -simTime * 0.48;
        refs.coreRig.gimbalMid.rotation.y = simTime * 0.22;
        refs.coreRig.gimbalInner.rotation.x = simTime * 0.65;
        refs.coreRig.crystalCore.rotation.y = -simTime * 0.38;
        refs.coreRig.innerFilament.rotation.y = simTime * 0.95;
        refs.coreRig.innerFilament.rotation.z = simTime * 0.55;

        refs.pillars.forEach((p) => {
          if (p.kind === 'production') {
            p.rotorA.rotation.y = Math.sin(simTime * 0.5) * 0.45;
            p.rotorB.rotation.x = simTime * 1.4;
          } else if (p.kind === 'clipping') {
            p.rotorA.rotation.y = simTime * 0.72;
            p.rotorB.rotation.z = simTime * 0.9;
          } else {
            p.rotorA.rotation.y = -simTime * 0.44;
          }
        });

        refs.pods.forEach((pod, idx) => {
          pod.beaconCrystal.rotation.y =
            simTime * (pod.project.status === 'running' ? 1.2 : 0.35) + idx;
          pod.progressRing.rotation.z = simTime * 0.4 + idx * 0.5;
        });

        const conduits = refs.conduits;
        if (conduits) {
          for (let i = 0; i < conduits.packetCurves.length; i++) {
            const curve = conduits.curves[conduits.packetCurves[i]];
            const u = (conduits.packetOffsets[i] + simTime * conduits.packetSpeeds[i]) % 1;
            curve.getPointAt(u, _vec3);
            _mat4.compose(_vec3, _quat, _scale);
            conduits.packetMesh.setMatrixAt(i, _mat4);
          }
          conduits.packetMesh.instanceMatrix.needsUpdate = true;
        }
      }

      if (cameraTransitionRef.current.active) {
        _camGoalPos.copy(cameraTransitionRef.current.pos);
        _camGoalTarget.copy(cameraTransitionRef.current.target);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 5.5, rawDelta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 5.5, rawDelta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 5.5, rawDelta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 6.0, rawDelta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 6.0, rawDelta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 6.0, rawDelta);

        if (
          camera.position.distanceTo(_camGoalPos) < 0.06 &&
          controls.target.distanceTo(_camGoalTarget) < 0.04
        ) {
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      disposeObjectTree(scene);
      Object.values(mats).forEach((m) => (m as THREE.Material).dispose());
      floorMat.dispose();
      floorTex.dispose();
      brushedMap.dispose();
      shadowMap.dispose();
      envTarget.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dynamically update Project Pods & Conduits when project states/counts/filters change
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    while (refs.dynamicGroup.children.length > 0) {
      const child = refs.dynamicGroup.children[0];
      refs.dynamicGroup.remove(child);
      disposeObjectTree(child);
    }

    const nextPods = buildProjectPods(visibleProjects, refs.mats);
    nextPods.forEach((pod) => refs.dynamicGroup.add(pod.root));
    const nextConduits = buildConduitSystem(refs.pillars, nextPods, refs.mats);
    refs.dynamicGroup.add(nextConduits.group);

    refs.pods = nextPods;
    refs.conduits = nextConduits;
    refs.raycastTargets = [
      refs.coreRig.proxy,
      ...refs.pillars.map((p) => p.proxy),
      ...nextPods.map((p) => p.proxy),
    ];

    if (isolatedProjectId && nextPods.length === 1) {
      const targetMeta = nextPods[0].proxy.userData as InteractiveHitMeta;
      setSelectedMeta(targetMeta);
      refs.selectedId = isolatedProjectId;
      const [tx, ty, tz] = targetMeta.focusTarget;
      cameraTransitionRef.current.target.set(tx, ty, tz);
      const offsetVec = _vec3.set(tx, 0, tz);
      if (offsetVec.lengthSq() > 0.01) {
        offsetVec.normalize();
        cameraTransitionRef.current.pos.set(
          tx + offsetVec.x * 3.8 + 1.4,
          ty + 3.2,
          tz + offsetVec.z * 3.8 + 2.2
        );
        cameraTransitionRef.current.active = true;
      }
    } else if (selectedMeta?.projectId) {
      const updated = nextPods.find((p) => p.project.id === selectedMeta.projectId);
      if (updated) {
        setSelectedMeta(updated.proxy.userData as InteractiveHitMeta);
      }
    }
  }, [projectsSignature, visibleProjects, isolatedProjectId, selectedMeta?.projectId]);

  const handleSelectPreset = (key: CameraPresetKey) => {
    setActivePreset(key);
    const preset = CAMERA_PRESETS[key];
    cameraTransitionRef.current.pos.set(...preset.position);
    cameraTransitionRef.current.target.set(...preset.target);
    cameraTransitionRef.current.active = true;
  };

  const activeInspect = selectedMeta || hoveredMeta;
  const inspectedProject = activeInspect?.projectId
    ? projects.find((p) => p.id === activeInspect.projectId)
    : undefined;

  if (webglUnavailable) {
    return (
      <section className="rounded-lg border border-[#E2E5EA] bg-white p-5 dark:border-[#1F2A3C] dark:bg-[#121824]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
              {stageTitle} (2D Fallback)
            </h2>
            <p className="mt-0.5 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              WebGL hardware context is unavailable on this browser; showing architectural topology summary.
            </p>
          </div>
          <span className="font-mono text-xs text-amber-700 dark:text-amber-400">DEMO PROTOTYPE</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('production-home')}
            className="rounded-md border border-[#E2E5EA] p-3 text-left hover:bg-slate-50 dark:border-[#1F2A3C] dark:hover:bg-[#172030]"
          >
            <div className="text-xs font-semibold text-blue-700 dark:text-blue-400">01. Production Studio</div>
            <div className="mt-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              {projects.filter((p) => p.division === 'production').length} active workspaces
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('clipping-home')}
            className="rounded-md border border-[#E2E5EA] p-3 text-left hover:bg-slate-50 dark:border-[#1F2A3C] dark:hover:bg-[#172030]"
          >
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">02. Clipping Studio</div>
            <div className="mt-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              {projects.filter((p) => p.division === 'clipping').length} active workspaces
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('brain-home')}
            className="rounded-md border border-[#E2E5EA] p-3 text-left hover:bg-slate-50 dark:border-[#1F2A3C] dark:hover:bg-[#172030]"
          >
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">03. AIPOS Brain Centre</div>
            <div className="mt-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              Governed Core Brain retrieval
            </div>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={stageTitle}
      className={
        expanded
          ? 'fixed inset-0 z-40 overflow-hidden bg-[#EAECEF] dark:bg-[#0B0F17]'
          : size === 'hero'
            ? 'relative h-[460px] w-full overflow-hidden rounded-lg border border-[#E2E5EA] bg-[#EAECEF] dark:border-[#1F2A3C] dark:bg-[#0B0F17] lg:h-[520px]'
            : 'relative h-[290px] w-full overflow-hidden rounded-lg border border-[#E2E5EA] bg-[#EAECEF] dark:border-[#1F2A3C] dark:bg-[#0B0F17] lg:h-[330px]'
      }
    >
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B0F17]/90 text-xs text-slate-200">
          Restoring 3D graphics context…
        </div>
      )}

      {/* Minimal Top-Left Spec & Selection Readout (No backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 flex max-w-md flex-col gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-3 rounded-md border border-[#E2E5EA] bg-white/95 px-3 py-2 shadow-sm dark:border-[#1F2A3C] dark:bg-[#121824]/95">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
              {stageSubtitle}
            </div>
            <div className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
              {stageTitle}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E2E5EA] px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
            title={expanded ? 'Exit fullstage (Esc)' : 'Expand 3D fullstage'}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{expanded ? 'Exit Stage' : 'Fullstage'}</span>
          </button>
        </div>

        {activeInspect && (
          <div className="pointer-events-auto rounded-md border border-[#E2E5EA] bg-white/95 p-3 shadow-md dark:border-[#1F2A3C] dark:bg-[#121824]/95">
            <div className="flex items-center justify-between gap-3">
              <StatusText tone={activeInspect.tone} label={activeInspect.statusLabel} />
              {selectedMeta && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMeta(null);
                    if (sceneRefs.current) sceneRefs.current.selectedId = null;
                  }}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Clear Focus
                </button>
              )}
            </div>
            <div className="mt-1 text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
              {activeInspect.label}
            </div>
            <p className="mt-0.5 text-xs text-[#4B5563] dark:text-[#9CA3AF]">{activeInspect.subtitle}</p>

            {selectedMeta && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {inspectedProject && !isolatedProjectId && (
                  <button
                    type="button"
                    onClick={() => {
                      setExpanded(false);
                      onOpenProject(inspectedProject.id);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-blue-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <span>Open Workspace</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
                {inspectedProject && onControlProject && (
                  inspectedProject.status === 'running' ? (
                    <button
                      type="button"
                      onClick={() => onControlProject(inspectedProject.id, { status: 'paused' })}
                      className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2.5 py-1 text-xs font-medium text-[#111827] hover:bg-slate-100 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
                    >
                      <Pause className="h-3 w-3" />
                      <span>Pause</span>
                    </button>
                  ) : inspectedProject.status !== 'cancelled' &&
                    inspectedProject.status !== 'completed' ? (
                    <button
                      type="button"
                      onClick={() => onControlProject(inspectedProject.id, { status: 'running' })}
                      className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2.5 py-1 text-xs font-medium text-[#111827] hover:bg-slate-100 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
                    >
                      <Play className="h-3 w-3" />
                      <span>Resume</span>
                    </button>
                  ) : null
                )}
                {selectedMeta.targetScreen && (
                  <button
                    type="button"
                    onClick={() => {
                      setExpanded(false);
                      onNavigate(selectedMeta.targetScreen!);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-blue-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <span>Enter Studio</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Center Viewport Occlusion) */}
      <div
        className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex w-[min(900px,95%)] -translate-x-1/2 flex-col items-center transition-transform duration-300"
        style={{
          transform: dockCollapsed
            ? 'translateX(-50%) translateY(calc(100% - 30px))'
            : 'translateX(-50%) translateY(0)',
        }}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-[#E2E5EA] bg-white/95 px-3 py-1 text-[11px] font-medium text-[#111827] shadow-sm hover:bg-slate-50 dark:border-[#1F2A3C] dark:bg-[#121824]/95 dark:text-slate-200 dark:hover:bg-[#172030]"
          aria-expanded={!dockCollapsed}
          title="Toggle 3D Control Dock (H)"
        >
          {dockCollapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          <span>{dockCollapsed ? 'Show 3D Controls' : 'Hide Controls'}</span>
        </button>

        <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E5EA] bg-white/95 px-3.5 py-2.5 shadow-lg dark:border-[#1F2A3C] dark:bg-[#121824]/95">
          {/* Camera Presets */}
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-[#172030]">
            {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectPreset(key)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  activePreset === key
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {CAMERA_PRESETS[key].label}
              </button>
            ))}
          </div>

          {/* Exploded Architecture Slider */}
          <label className="flex items-center gap-2 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
            <Layers className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span className="whitespace-nowrap">Explode</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={explodedTarget}
              onChange={(e) => setExplodedTarget(Number(e.target.value))}
              className="h-1.5 w-24 cursor-pointer accent-blue-600"
              aria-label="Exploded architecture layer separation"
            />
            <span className="w-8 font-mono tabular-nums text-[11px] text-[#111827] dark:text-slate-200">
              {Math.round(explodedTarget * 100)}%
            </span>
          </label>

          {/* Speed & Playback Controls */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded-md border border-[#E2E5EA] p-0.5 dark:border-[#1F2A3C]">
              {([0.5, 1, 2] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeedMultiplier(spd)}
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                    speedMultiplier === spd
                      ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setMotionPaused((p) => !p)}
              className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2.5 py-1 text-xs font-medium text-[#111827] hover:bg-slate-100 whitespace-nowrap dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
            >
              {motionPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              <span>{motionPaused ? 'Animate' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExplodedTarget(0);
                handleSelectPreset(initialPreset);
                setSelectedMeta(null);
                if (sceneRefs.current) sceneRefs.current.selectedId = null;
              }}
              className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2 py-1 text-xs font-medium text-[#4B5563] hover:bg-slate-100 dark:border-[#1F2A3C] dark:text-slate-300 dark:hover:bg-[#172030]"
              title="Reset camera and layers"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
