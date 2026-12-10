import * as THREE from 'three';
import type { ProjectSummary, ScreenId } from '../../types/aipos';

export interface InteractiveHitMeta {
  entityType: 'core' | 'pillar' | 'project';
  id: string;
  label: string;
  subtitle: string;
  statusLabel: string;
  tone: 'blue' | 'amber' | 'green' | 'red' | 'slate';
  focusTarget: [number, number, number];
  targetScreen?: ScreenId;
  projectId?: string;
}

export interface MaterialPalette {
  obsidianMat: THREE.MeshStandardMaterial;
  titaniumMat: THREE.MeshPhysicalMaterial;
  goldMat: THREE.MeshPhysicalMaterial;
  cobaltMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  emeraldMat: THREE.MeshStandardMaterial;
  roseMat: THREE.MeshStandardMaterial;
  slateMat: THREE.MeshStandardMaterial;
  sapphireGlassMat: THREE.MeshPhysicalMaterial;
  emissiveBlueMat: THREE.MeshStandardMaterial;
  emissiveAmberMat: THREE.MeshStandardMaterial;
  emissiveEmeraldMat: THREE.MeshStandardMaterial;
  emissiveRoseMat: THREE.MeshStandardMaterial;
  proxyMat: THREE.MeshBasicMaterial;
  shadowPlaneMat: THREE.MeshBasicMaterial;
}

export function createStudioMaterialPalette(
  isSoftwareGl: boolean,
  brushedMap: THREE.CanvasTexture,
  shadowMap: THREE.CanvasTexture
): MaterialPalette {
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x161e2e,
    roughness: 0.62,
    metalness: 0.28,
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.92,
    roughnessMap: brushedMap,
    anisotropy: 0.75,
    anisotropyRotation: 0.2,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6a832,
    roughness: 0.18,
    metalness: 0.95,
    roughnessMap: brushedMap,
    anisotropy: 0.85,
    clearcoat: 0.4,
  });

  const cobaltMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.3,
    metalness: 0.65,
  });

  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.32,
    metalness: 0.6,
  });

  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.3,
    metalness: 0.58,
  });

  const roseMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.32,
    metalness: 0.55,
  });

  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.5,
    metalness: 0.4,
  });

  const sapphireGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x60a5fa,
    roughness: 0.08,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 1,
    ior: 1.68,
    thickness: 1.4,
    attenuationColor: new THREE.Color(0x1d4ed8),
    attenuationDistance: 2.2,
    clearcoat: 1.0,
    depthWrite: isSoftwareGl ? false : true,
  });

  const emissiveBlueMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.2,
  });

  const emissiveAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.2,
  });

  const emissiveEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 1.25,
    roughness: 0.25,
    metalness: 0.2,
  });

  const emissiveRoseMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    emissive: 0xe11d48,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.2,
  });

  const proxyMat = new THREE.MeshBasicMaterial({
    visible: false,
  });

  const shadowPlaneMat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });

  return {
    obsidianMat,
    titaniumMat,
    goldMat,
    cobaltMat,
    amberMat,
    emeraldMat,
    roseMat,
    slateMat,
    sapphireGlassMat,
    emissiveBlueMat,
    emissiveAmberMat,
    emissiveEmeraldMat,
    emissiveRoseMat,
    proxyMat,
    shadowPlaneMat,
  };
}

function addContactShadow(group: THREE.Group, radius: number, mat: THREE.MeshBasicMaterial) {
  const shadowGeo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.014;
  shadowMesh.renderOrder = 1;
  group.add(shadowMesh);
}

export interface CoreBrainRig {
  root: THREE.Group;
  tierBase: THREE.Group;
  tierGimbals: THREE.Group;
  tierCrown: THREE.Group;
  gimbalOuter: THREE.Mesh;
  gimbalMid: THREE.Mesh;
  gimbalInner: THREE.Mesh;
  crystalCore: THREE.Mesh;
  innerFilament: THREE.Mesh;
  proxy: THREE.Mesh;
}

export function buildCoreBrainHub(mats: MaterialPalette): CoreBrainRig {
  const root = new THREE.Group();
  root.position.set(0, 0, 0);

  addContactShadow(root, 3.2, mats.shadowPlaneMat);

  // Tier 1: Grounded stepped lathe pedestal (bottom-center at y = 0)
  const tierBase = new THREE.Group();
  const lathePoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(2.15, 0),
    new THREE.Vector2(2.15, 0.16),
    new THREE.Vector2(1.92, 0.28),
    new THREE.Vector2(1.62, 0.34),
    new THREE.Vector2(1.52, 0.56),
    new THREE.Vector2(1.22, 0.68),
    new THREE.Vector2(0.01, 0.68),
  ];
  const baseGeo = new THREE.LatheGeometry(lathePoints, 48);
  baseGeo.computeTangents();
  const baseMesh = new THREE.Mesh(baseGeo, mats.obsidianMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  tierBase.add(baseMesh);

  // Brushed gold collar ring on base plinth
  const collarGeo = new THREE.TorusGeometry(1.58, 0.055, 16, 64);
  const collarMesh = new THREE.Mesh(collarGeo, mats.goldMat);
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.y = 0.34;
  collarMesh.castShadow = true;
  tierBase.add(collarMesh);

  // Instanced cooling fins around perimeter (24 fins)
  const finCount = 24;
  const finGeo = new THREE.BoxGeometry(0.08, 0.26, 0.32);
  const finInst = new THREE.InstancedMesh(finGeo, mats.titaniumMat, finCount);
  finInst.castShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < finCount; i++) {
    const angle = (i / finCount) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * 1.72, 0.34, Math.sin(angle) * 1.72);
    dummy.rotation.set(0, -angle + Math.PI / 2, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    finInst.setMatrixAt(i, dummy.matrix);
  }
  finInst.instanceMatrix.needsUpdate = true;
  finInst.computeBoundingSphere();
  tierBase.add(finInst);
  root.add(tierBase);

  // Tier 2: Nested Titanium & Gold Gyroscope Gimbal Assembly
  const tierGimbals = new THREE.Group();
  tierGimbals.position.y = 2.05;

  const gimbalOuter = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.05, 16, 72), mats.titaniumMat);
  gimbalOuter.castShadow = true;
  tierGimbals.add(gimbalOuter);

  const gimbalMid = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.045, 16, 64), mats.goldMat);
  gimbalMid.rotation.x = Math.PI / 3;
  gimbalMid.castShadow = true;
  tierGimbals.add(gimbalMid);

  const gimbalInner = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.04, 16, 56), mats.cobaltMat);
  gimbalInner.rotation.y = Math.PI / 4;
  gimbalInner.castShadow = true;
  tierGimbals.add(gimbalInner);

  // Faceted optical sapphire crystal core
  const crystalGeo = new THREE.IcosahedronGeometry(0.64, 0);
  const crystalCore = new THREE.Mesh(crystalGeo, mats.sapphireGlassMat);
  crystalCore.renderOrder = 2;
  crystalCore.castShadow = true;
  tierGimbals.add(crystalCore);

  // Inner warm amber telemetry filament
  const innerFilament = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.emissiveAmberMat);
  tierGimbals.add(innerFilament);

  root.add(tierGimbals);

  // Tier 3: Sovereign Telemetry Halo Crown
  const tierCrown = new THREE.Group();
  tierCrown.position.y = 3.55;

  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.032, 12, 64), mats.emissiveBlueMat);
  crownRing.rotation.x = Math.PI / 2;
  tierCrown.add(crownRing);

  const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.14, 24), mats.titaniumMat);
  crownCap.castShadow = true;
  tierCrown.add(crownCap);
  root.add(tierCrown);

  // Simplified collision proxy on layer 1 for raycasting
  const proxy = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 3.8, 12), mats.proxyMat);
  proxy.position.y = 1.9;
  proxy.layers.set(1);
  const meta: InteractiveHitMeta = {
    entityType: 'core',
    id: 'core-brain',
    label: 'AIPOS Core Brain',
    subtitle: 'Governed Knowledge, Policies & Multi-Division Routing',
    statusLabel: 'Active Orchestrator',
    tone: 'blue',
    focusTarget: [0, 1.8, 0],
    targetScreen: 'brain-home',
  };
  proxy.userData = meta;
  root.add(proxy);

  return {
    root,
    tierBase,
    tierGimbals,
    tierCrown,
    gimbalOuter,
    gimbalMid,
    gimbalInner,
    crystalCore,
    innerFilament,
    proxy,
  };
}

export interface PillarStationRig {
  kind: 'production' | 'clipping' | 'brain';
  root: THREE.Group;
  tierBase: THREE.Group;
  tierHero: THREE.Group;
  rotorA: THREE.Object3D;
  rotorB: THREE.Object3D;
  beaconMesh: THREE.Mesh;
  proxy: THREE.Mesh;
  anchorWorld: THREE.Vector3;
}

export function buildPillarStation(
  kind: 'production' | 'clipping' | 'brain',
  position: THREE.Vector3,
  mats: MaterialPalette
): PillarStationRig {
  const root = new THREE.Group();
  root.position.copy(position);

  addContactShadow(root, 2.1, mats.shadowPlaneMat);

  // Tier 1: Grounded plinth
  const tierBase = new THREE.Group();
  const baseCylinder = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.54, 0.36, 8), mats.obsidianMat);
  baseCylinder.position.y = 0.18;
  baseCylinder.castShadow = true;
  baseCylinder.receiveShadow = true;
  tierBase.add(baseCylinder);

  const deckPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.14, 8), mats.titaniumMat);
  deckPlate.position.y = 0.43;
  deckPlate.castShadow = true;
  deckPlate.receiveShadow = true;
  tierBase.add(deckPlate);

  const sectorMat =
    kind === 'production'
      ? mats.emissiveBlueMat
      : kind === 'clipping'
        ? mats.emissiveAmberMat
        : mats.emissiveEmeraldMat;

  const beaconMesh = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.036, 12, 48), sectorMat);
  beaconMesh.rotation.x = Math.PI / 2;
  beaconMesh.position.y = 0.38;
  tierBase.add(beaconMesh);

  root.add(tierBase);

  // Tier 2: Domain-specific composite mechanical hero assembly
  const tierHero = new THREE.Group();
  tierHero.position.y = 0.5;

  let rotorA: THREE.Object3D;
  let rotorB: THREE.Object3D;

  if (kind === 'production') {
    // Cinema camera & dual-reel optical turret (7 distinct parts)
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 0.56, 16), mats.titaniumMat);
    riser.position.y = 0.28;
    riser.castShadow = true;
    tierHero.add(riser);

    const rigPivot = new THREE.Group();
    rigPivot.position.y = 0.92;

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 1.04), mats.obsidianMat);
    body.castShadow = true;
    rigPivot.add(body);

    const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.48, 24), mats.titaniumMat);
    lensBarrel.rotation.x = Math.PI / 2;
    lensBarrel.position.set(0, 0, 0.68);
    lensBarrel.castShadow = true;
    rigPivot.add(lensBarrel);

    const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), mats.sapphireGlassMat);
    lensGlass.rotation.x = Math.PI / 2;
    lensGlass.position.set(0, 0, 0.92);
    rigPivot.add(lensGlass);

    const reelLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 24), mats.goldMat);
    reelLeft.rotation.z = Math.PI / 2;
    reelLeft.position.set(-0.26, 0.46, -0.2);
    reelLeft.castShadow = true;
    rigPivot.add(reelLeft);

    const reelRight = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 24), mats.cobaltMat);
    reelRight.rotation.z = Math.PI / 2;
    reelRight.position.set(0.26, 0.46, 0.18);
    reelRight.castShadow = true;
    rigPivot.add(reelRight);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.025, 10, 48), mats.emissiveBlueMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.35;
    rigPivot.add(halo);

    tierHero.add(rigPivot);
    rotorA = rigPivot;
    rotorB = reelLeft;
  } else if (kind === 'clipping') {
    // Editorial Prism & Waveform Rotor Array (7 distinct parts)
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.72, 16), mats.titaniumMat);
    spindle.position.y = 0.36;
    spindle.castShadow = true;
    tierHero.add(spindle);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.y = 1.05;

    const corePrism = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), mats.goldMat);
    corePrism.castShadow = true;
    rotorGroup.add(corePrism);

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.22), mats.obsidianMat);
    blade1.rotation.z = 0.35;
    blade1.castShadow = true;
    rotorGroup.add(blade1);

    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.22), mats.amberMat);
    blade2.rotation.z = -0.35;
    blade2.rotation.y = Math.PI / 2;
    blade2.castShadow = true;
    rotorGroup.add(blade2);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.032, 12, 48), mats.emissiveAmberMat);
    outerRing.rotation.x = Math.PI / 2.4;
    rotorGroup.add(outerRing);

    // 4 vertical equalizer bars around base
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.35 + (i % 2) * 0.22, 0.12),
        i % 2 === 0 ? mats.amberMat : mats.titaniumMat
      );
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      bar.position.set(Math.cos(ang) * 0.78, -0.65, Math.sin(ang) * 0.78);
      bar.castShadow = true;
      rotorGroup.add(bar);
    }

    tierHero.add(rotorGroup);
    rotorA = rotorGroup;
    rotorB = outerRing;
  } else {
    // Brain Vault Knowledge Spire (7 distinct parts)
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.55, 20), mats.titaniumMat);
    column.position.y = 0.78;
    column.castShadow = true;
    tierHero.add(column);

    const discStack = new THREE.Group();
    discStack.position.y = 0.88;

    const discRadii = [0.76, 0.64, 0.52, 0.4];
    discRadii.forEach((r, idx) => {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.08, 32),
        idx % 2 === 0 ? mats.emeraldMat : mats.sapphireGlassMat
      );
      disc.position.y = (idx - 1.5) * 0.24;
      disc.castShadow = true;
      discStack.add(disc);
    });

    const crownHalo = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.028, 12, 48), mats.emissiveEmeraldMat);
    crownHalo.rotation.x = Math.PI / 2;
    crownHalo.position.y = 0.56;
    discStack.add(crownHalo);

    tierHero.add(discStack);
    rotorA = discStack;
    rotorB = crownHalo;
  }

  root.add(tierHero);

  // Raycast proxy
  const proxy = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 2.4, 10), mats.proxyMat);
  proxy.position.y = 1.2;
  proxy.layers.set(1);

  const metaMap: Record<'production' | 'clipping' | 'brain', InteractiveHitMeta> = {
    production: {
      entityType: 'pillar',
      id: 'pillar-production',
      label: '01. Full Media Production Studio',
      subtitle: 'Movies, Documentaries, Cartoons & Real Estate Documentary',
      statusLabel: 'Pillar Active (DEMO)',
      tone: 'blue',
      focusTarget: [position.x, 1.1, position.z],
      targetScreen: 'production-home',
    },
    clipping: {
      entityType: 'pillar',
      id: 'pillar-clipping',
      label: '02. Smart Intelligence Clipping',
      subtitle: 'Viral Discovery, Hook Engineering & Reaction Intelligence',
      statusLabel: 'Pillar Active (DEMO)',
      tone: 'amber',
      focusTarget: [position.x, 1.1, position.z],
      targetScreen: 'clipping-home',
    },
    brain: {
      entityType: 'pillar',
      id: 'pillar-brain',
      label: '03. AIPOS Brain Centre',
      subtitle: 'Ingestion, Provenance Verification & Knowledge Distribution',
      statusLabel: 'Governed Retrieval',
      tone: 'green',
      focusTarget: [position.x, 1.1, position.z],
      targetScreen: 'brain-home',
    },
  };
  proxy.userData = metaMap[kind];
  root.add(proxy);

  return {
    kind,
    root,
    tierBase,
    tierHero,
    rotorA,
    rotorB,
    beaconMesh,
    proxy,
    anchorWorld: new THREE.Vector3(position.x, 0.42, position.z),
  };
}

export interface ProjectPodRig {
  project: ProjectSummary;
  root: THREE.Group;
  progressRing: THREE.Mesh;
  beaconCrystal: THREE.Mesh;
  proxy: THREE.Mesh;
  anchorWorld: THREE.Vector3;
}

export function buildProjectPods(projects: ProjectSummary[], mats: MaterialPalette): ProjectPodRig[] {
  const productionList = projects.filter((p) => p.division === 'production');
  const clippingList = projects.filter((p) => p.division === 'clipping');

  const pods: ProjectPodRig[] = [];

  const placePod = (project: ProjectSummary, angleRad: number, radius: number) => {
    const x = Math.cos(angleRad) * radius;
    const z = Math.sin(angleRad) * radius;
    const root = new THREE.Group();
    root.position.set(x, 0, z);

    addContactShadow(root, 0.95, mats.shadowPlaneMat);

    // 4-part grounded architectural pod
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.16, 20), mats.obsidianMat);
    pad.position.y = 0.08;
    pad.castShadow = true;
    pad.receiveShadow = true;
    root.add(pad);

    const statusMat =
      project.status === 'blocked' || project.rightsState === 'Red'
        ? mats.emissiveRoseMat
        : project.status === 'completed'
          ? mats.emissiveEmeraldMat
          : project.status === 'running'
            ? mats.emissiveBlueMat
            : mats.slateMat;

    const progressArc = Math.max(0.25, (project.progressPct / 100) * Math.PI * 2);
    const progressRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.032, 10, 32, progressArc),
      statusMat
    );
    progressRing.rotation.x = Math.PI / 2;
    progressRing.position.y = 0.18;
    root.add(progressRing);

    const heightScale = 0.45 + (project.progressPct / 100) * 0.65;
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, heightScale, 12),
      mats.titaniumMat
    );
    column.position.y = 0.16 + heightScale / 2;
    column.castShadow = true;
    root.add(column);

    const beaconCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      statusMat
    );
    beaconCrystal.position.y = 0.38 + heightScale;
    beaconCrystal.castShadow = true;
    root.add(beaconCrystal);

    // Raycast proxy
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.5, 8), mats.proxyMat);
    proxy.position.y = 0.75;
    proxy.layers.set(1);

    const tone: InteractiveHitMeta['tone'] =
      project.status === 'blocked' || project.rightsState === 'Red'
        ? 'red'
        : project.status === 'completed'
          ? 'green'
          : project.status === 'running'
            ? 'blue'
            : 'slate';

    const meta: InteractiveHitMeta = {
      entityType: 'project',
      id: project.id,
      projectId: project.id,
      label: `${project.code} · ${project.title}`,
      subtitle: `${project.currentStage} (${project.progressPct}%) · $${project.spentUsd.toFixed(0)} / $${project.budgetCapUsd.toFixed(0)}`,
      statusLabel: `${project.status.toUpperCase()} · Rights ${project.rightsState}`,
      tone,
      focusTarget: [x, 0.7, z],
    };
    proxy.userData = meta;
    root.add(proxy);

    pods.push({
      project,
      root,
      progressRing,
      beaconCrystal,
      proxy,
      anchorWorld: new THREE.Vector3(x, 0.18, z),
    });
  };

  // Place Production pods on the left/back-left arc
  productionList.forEach((p, idx) => {
    const count = Math.max(1, productionList.length);
    const span = 1.45;
    const t = count === 1 ? 0.5 : idx / (count - 1);
    const angle = -Math.PI * 0.82 + t * span;
    const radius = 6.9 + (idx % 2) * 0.9;
    placePod(p, angle, radius);
  });

  // Place Clipping pods on the right/front-right arc
  clippingList.forEach((p, idx) => {
    const count = Math.max(1, clippingList.length);
    const span = 1.35;
    const t = count === 1 ? 0.5 : idx / (count - 1);
    const angle = Math.PI * 0.08 + t * span;
    const radius = 6.9 + (idx % 2) * 0.9;
    placePod(p, angle, radius);
  });

  return pods;
}

export interface ConduitPacketSystem {
  group: THREE.Group;
  curves: THREE.CatmullRomCurve3[];
  packetMesh: THREE.InstancedMesh;
  packetCurves: number[];
  packetOffsets: number[];
  packetSpeeds: number[];
}

export function buildConduitSystem(
  pillars: PillarStationRig[],
  pods: ProjectPodRig[],
  mats: MaterialPalette
): ConduitPacketSystem {
  const group = new THREE.Group();
  const curves: THREE.CatmullRomCurve3[] = [];
  const packetCurves: number[] = [];
  const packetOffsets: number[] = [];
  const packetSpeeds: number[] = [];

  const coreOrigin = new THREE.Vector3(0, 0.45, 0);

  // Connect Core Brain to the 3 Pillar Stations
  pillars.forEach((pillar) => {
    const mid = coreOrigin.clone().lerp(pillar.anchorWorld, 0.5);
    mid.y += 0.45;
    const curve = new THREE.CatmullRomCurve3([coreOrigin.clone(), mid, pillar.anchorWorld.clone()]);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.03, 8, false);
    const mat =
      pillar.kind === 'production'
        ? mats.cobaltMat
        : pillar.kind === 'clipping'
          ? mats.amberMat
          : mats.emeraldMat;
    const tube = new THREE.Mesh(tubeGeo, mat);
    group.add(tube);

    const curveIdx = curves.length;
    curves.push(curve);
    for (let k = 0; k < 3; k++) {
      packetCurves.push(curveIdx);
      packetOffsets.push(k / 3);
      packetSpeeds.push(0.24 + (k % 2) * 0.06);
    }
  });

  const prodPillar = pillars.find((p) => p.kind === 'production');
  const clipPillar = pillars.find((p) => p.kind === 'clipping');

  // Connect Pillar Stations to each isolated Project Pod
  pods.forEach((pod) => {
    const parentPillar = pod.project.division === 'production' ? prodPillar : clipPillar;
    const start = parentPillar ? parentPillar.anchorWorld.clone() : coreOrigin.clone();
    const mid = start.clone().lerp(pod.anchorWorld, 0.5);
    mid.y += 0.28;
    const curve = new THREE.CatmullRomCurve3([start, mid, pod.anchorWorld.clone()]);
    const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.02, 6, false);
    const tubeMat =
      pod.project.status === 'blocked'
        ? mats.roseMat
        : pod.project.division === 'production'
          ? mats.cobaltMat
          : mats.amberMat;
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    group.add(tube);

    const curveIdx = curves.length;
    curves.push(curve);
    const active = pod.project.status === 'running';
    const packetCount = active ? 2 : 1;
    for (let k = 0; k < packetCount; k++) {
      packetCurves.push(curveIdx);
      packetOffsets.push(k / packetCount);
      packetSpeeds.push(active ? 0.34 : 0.08);
    }
  });

  // Single InstancedMesh for all streaming data packets
  const packetGeo = new THREE.SphereGeometry(0.065, 10, 10);
  const packetMesh = new THREE.InstancedMesh(packetGeo, mats.emissiveAmberMat, packetCurves.length);
  packetMesh.frustumCulled = false;
  group.add(packetMesh);

  return {
    group,
    curves,
    packetMesh,
    packetCurves,
    packetOffsets,
    packetSpeeds,
  };
}
