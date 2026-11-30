import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { MapData } from "../maps/types";
import { clickSlopPx } from "./walk";
import { A14_DEMO_SEAT_XS } from "./a14Layout";
import {
  makeArchedWindowTexture,
  makeArtScreenTexture,
  makeClapboardTexture,
  makeClockFaceTexture,
  makeCourtyardGroundTexture,
  makeDemoScreenTexture,
  makeGalleryWallTexture,
  makeInfoWallTexture,
  makeKawaraTileTexture,
  makeKitchenInteriorTexture,
  makeLogoSignTexture,
  makeMansardShingleTexture,
  makeOnionSignTexture,
  makePopsicleBannerTexture,
  makeSentoCheckerTexture,
  makeSentoNorenTexture,
  makeSquareWindowTexture,
  makeStainedGlassDoorTexture,
  makeStandeeTexture,
  makeTasogarePlaqueTexture,
  makeTatamiFloorTexture,
  makeTatamiGardenBackdropTexture,
  makeWoodPanelTexture,
  useA14Assets,
} from "./a14Textures";
import { debug } from "./DebugInspector";

type Booth = MapData["booths"][number];

const TAG = (what: string, detail?: string, note = "파레이돌리아 AGF 2026 부스 조감도·공식 특설 페이지 기반") =>
  debug({
    what,
    source: "임의",
    ref: detail ? `booth A14 (${detail})` : "booth A14",
    component: "A14Booth.tsx",
    note,
  });

type InstItem = {
  pos: [number, number, number];
  scale: [number, number, number];
  rot?: [number, number, number];
};

const InstancedMeshes = ({
  items,
  geometry,
  material,
  tag,
}: {
  items: InstItem[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  tag: ReturnType<typeof debug>;
}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    items.forEach((it, i) => {
      p.set(it.pos[0], it.pos[1], it.pos[2]);
      s.set(it.scale[0], it.scale[1], it.scale[2]);
      if (it.rot) {
        e.set(it.rot[0], it.rot[1], it.rot[2]);
        q.setFromEuler(e);
      } else {
        q.identity();
      }
      m.setMatrixAt(i, mat.compose(p, q, s));
    });
    m.count = items.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items, geometry, material]);
  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, items.length]}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      {...tag}
    />
  );
};

interface A14BoothProps {
  booth: Booth;
  m: number;
  fontReady: boolean;
  onSelect: (code: string | null) => void;
}

/**
 * Custom 3D model for Booth A14 — 파레이돌리아 (Fareidolia, 타소가레관).
 * Local frame centred on A14 (29.64 m × 14.41 m, Hall 3 center island):
 *   +z = south (main Tasogarekan front: Portico Foyer, Info Desk, Tatami Photo Zone, Central Archway & Sakura, 2F Kitchen Diorama, Mini-Stage)
 *   -z = north (back facade: NW Voice Interaction Lounge, North PC Demo Zone, Sento Pavilion, Shamy's Green Onion Pulling)
 *   +x = east, -x = west
 */
export const A14Booth = ({ booth, m, fontReady, onSelect }: A14BoothProps) => {
  const gl = useThree((s) => s.gl);
  const aniso = gl.capabilities.getMaxAnisotropy();
  const assets = useA14Assets();

  const cx = (booth.x + booth.w / 2) * m;
  const cz = (booth.y + booth.h / 2) * m;
  const bw = booth.w * m;
  const bd = booth.h * m;

  // Shared unit geometries
  const geos = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    const sphere = new THREE.SphereGeometry(0.5, 10, 8);
    const torus = new THREE.TorusGeometry(0.32, 0.028, 8, 20);
    // Triangular prism (gable pediment for Sento pavilion, unit width=1, height=1, depth=1)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.5, 0);
    gableShape.lineTo(0.5, 0);
    gableShape.lineTo(0, 1);
    gableShape.closePath();
    const gable = new THREE.ExtrudeGeometry(gableShape, { depth: 1, bevelEnabled: false });
    gable.translate(0, 0, -0.5);

    // Curved segmental arch spandrel for Central Archway (width=5.30, height=1.05, arch opens at center up to +0.72)
    const archW = 5.3;
    const archH = 1.05;
    const archShape = new THREE.Shape();
    archShape.moveTo(-archW / 2, archH);
    archShape.lineTo(archW / 2, archH);
    archShape.lineTo(archW / 2, 0);
    archShape.quadraticCurveTo(0, 0.85, -archW / 2, 0);
    archShape.closePath();
    const archSpandrel = new THREE.ExtrudeGeometry(archShape, { depth: 0.24, bevelEnabled: false });
    archSpandrel.translate(0, 0, -0.12);

    // Helper: extrude an XZ floorplan polygon vertically from y=0..h
    const makePrism = (pts: [number, number][], h: number) => {
      const s = new THREE.Shape();
      pts.forEach(([x, z], idx) => {
        if (idx === 0) s.moveTo(x, -z);
        else s.lineTo(x, -z);
      });
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      return g;
    };

    // 45°-chamfered East Wing 1F solid volume (y=0..2.36)
    const eastWing1F = makePrism(
      [
        [4.05, 6.35],
        [8.35, 6.35],
        [13.86, 0.84],
        [13.86, -2.15],
        [4.05, -2.15],
      ],
      2.36,
    );
    // 45°-chamfered East Wing 2F volume with recessed Kitchen Cutout (x=4.28..8.20, z=4.48..6.35)
    const eastWing2F = makePrism(
      [
        [4.05, 6.35],
        [4.28, 6.35],
        [4.28, 4.48],
        [8.2, 4.48],
        [8.2, 6.35],
        [8.35, 6.35],
        [13.86, 0.84],
        [13.86, -2.15],
        [4.05, -2.15],
      ],
      2.19,
    );
    // 45°-chamfered East Wing flat dark roof cap (y=0..0.12, placed at y=5.36)
    const eastRoofCap = makePrism(
      [
        [4.05, 5.82],
        [8.12, 5.82],
        [13.34, 0.6],
        [13.34, -1.62],
        [4.05, -1.62],
      ],
      0.12,
    );

    return { box, cyl, sphere, torus, gable, archSpandrel, eastWing1F, eastWing2F, eastRoofCap };
  }, []);

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );

  // Procedural + official-art canvas textures
  const textures = useMemo(() => {
    const clapboardWide = makeClapboardTexture(aniso, [8, 3]);
    const clapboardBay = makeClapboardTexture(aniso, [3, 2.5]);
    const clapboardTower = makeClapboardTexture(aniso, [1.5, 1.5]);
    const mansardWide = makeMansardShingleTexture(aniso, [9, 1.5]);
    const mansardShort = makeMansardShingleTexture(aniso, [4, 1.5]);
    const kawara = makeKawaraTileTexture(aniso, [6, 2.5]);
    const ground = makeCourtyardGroundTexture(aniso);
    const tatami = makeTatamiFloorTexture(aniso);
    const sentoFloor = makeSentoCheckerTexture(aniso);
    const oakFloor = makeWoodPanelTexture(aniso, false, [3, 3]);
    const darkWalnut = makeWoodPanelTexture(aniso, true, [2, 2]);
    const archedWin = makeArchedWindowTexture(aniso);
    const squareWin = makeSquareWindowTexture(aniso);
    const stainedDoor = makeStainedGlassDoorTexture(aniso);
    const logoFloating = makeLogoSignTexture(aniso, assets.logo, "floating");
    const logoWalnut = makeLogoSignTexture(aniso, assets.logo, "walnut");
    const logoPortico = makeLogoSignTexture(aniso, assets.logo, "portico");
    const tasogarePlaque = makeTasogarePlaqueTexture(aniso);
    const infoWall = makeInfoWallTexture(aniso);
    const tatamiGarden = makeTatamiGardenBackdropTexture(aniso);
    const kitchenBack = makeKitchenInteriorTexture(aniso);
    const galleryWall = makeGalleryWallTexture(aniso, assets.art["world-tasogare"] ?? null, assets.art["agf-kv"] ?? null);
    const clockFace = makeClockFaceTexture(aniso);
    const sentoNoren = makeSentoNorenTexture(aniso);
    const onionSign = makeOnionSignTexture(aniso, assets.chars.shamy ?? null);
    const popsicleBanner = makePopsicleBannerTexture(aniso, assets.art["popsicle-banner"] ?? null, assets.logo);
    const frontLed = makeArtScreenTexture(aniso, assets.art["front-led"] ?? null, 1280, 286, "#e6ecf7");
    const agfKvScreen = makeArtScreenTexture(aniso, assets.art["agf-kv"] ?? null, 1024, 576, "#2c2420");
    const demoWallScreen = makeArtScreenTexture(aniso, assets.art["agf-kv"] ?? null, 1280, 500, "#2c2420");
    const worldArt = makeArtScreenTexture(aniso, assets.art["world-tasogare"] ?? null, 512, 288, "#6f8db8");
    const worldArtPortrait = makeArtScreenTexture(aniso, assets.art["world-tasogare"] ?? null, 384, 480, "#6f8db8");
    const demoScreen = makeDemoScreenTexture(aniso, assets.art["agf-kv"] ?? null);
    const minieStandee = makeStandeeTexture(aniso, assets.chars.minie ?? null, "미니");
    const ohanaStandee = makeStandeeTexture(aniso, assets.chars.ohana ?? null, "오하나");
    const shamyStandee = makeStandeeTexture(aniso, assets.chars.shamy ?? null, "샤미");

    return {
      clapboardWide,
      clapboardBay,
      clapboardTower,
      mansardWide,
      mansardShort,
      kawara,
      ground,
      tatami,
      sentoFloor,
      oakFloor,
      darkWalnut,
      archedWin,
      squareWin,
      stainedDoor,
      logoFloating,
      logoWalnut,
      logoPortico,
      tasogarePlaque,
      infoWall,
      tatamiGarden,
      kitchenBack,
      galleryWall,
      clockFace,
      sentoNoren,
      onionSign,
      popsicleBanner,
      frontLed,
      agfKvScreen,
      demoWallScreen,
      worldArt,
      worldArtPortrait,
      demoScreen,
      minieStandee,
      ohanaStandee,
      shamyStandee,
    };
  }, [aniso, assets, fontReady]);

  useEffect(
    () => () => {
      Object.values(textures).forEach((t) => t.dispose());
    },
    [textures],
  );

  // Materials
  const mats = useMemo(() => {
    const clapboardWide = new THREE.MeshStandardMaterial({ map: textures.clapboardWide, roughness: 0.78 });
    const clapboardBay = new THREE.MeshStandardMaterial({ map: textures.clapboardBay, roughness: 0.78 });
    const clapboardTower = new THREE.MeshStandardMaterial({ map: textures.clapboardTower, roughness: 0.75 });
    const mansardWide = new THREE.MeshStandardMaterial({ map: textures.mansardWide, roughness: 0.84 });
    const mansardShort = new THREE.MeshStandardMaterial({ map: textures.mansardShort, roughness: 0.84 });
    const kawara = new THREE.MeshStandardMaterial({ map: textures.kawara, roughness: 0.65, metalness: 0.15 });
    const ground = new THREE.MeshStandardMaterial({
      map: textures.ground,
      roughness: 0.92,
    });
    const tatami = new THREE.MeshStandardMaterial({ map: textures.tatami, roughness: 0.86 });
    const sentoFloor = new THREE.MeshStandardMaterial({
      map: textures.sentoFloor,
      roughness: 0.55,
    });
    const oakFloor = new THREE.MeshStandardMaterial({ map: textures.oakFloor, roughness: 0.72 });
    const darkWalnut = new THREE.MeshStandardMaterial({ map: textures.darkWalnut, roughness: 0.68 });
    const creamTrim = new THREE.MeshStandardMaterial({ color: "#f3ecd9", roughness: 0.68 });
    const creamWall = new THREE.MeshStandardMaterial({ color: "#eee5d2", roughness: 0.8 });
    const walnutTrim = new THREE.MeshStandardMaterial({ color: "#4d3626", roughness: 0.65 });
    const darkRoof = new THREE.MeshStandardMaterial({ color: "#584231", roughness: 0.82 });
    const cupolaBrown = new THREE.MeshStandardMaterial({ color: "#8c7056", roughness: 0.76 });
    const stageTaupe = new THREE.MeshStandardMaterial({ color: "#8f7a64", roughness: 0.8 });
    const brass = new THREE.MeshStandardMaterial({ color: "#c9a55c", roughness: 0.35, metalness: 0.68 });
    const iron = new THREE.MeshStandardMaterial({ color: "#23252a", roughness: 0.48, metalness: 0.62 });
    const trussMat = new THREE.MeshStandardMaterial({ color: "#1d1f24", roughness: 0.55, metalness: 0.55 });
    const cableMat = new THREE.MeshStandardMaterial({ color: "#2e3138", roughness: 0.5, metalness: 0.7 });
    const mintBike = new THREE.MeshStandardMaterial({ color: "#68c79a", roughness: 0.36, metalness: 0.3 });
    const tireMat = new THREE.MeshStandardMaterial({ color: "#1e2124", roughness: 0.85 });
    const chrome = new THREE.MeshStandardMaterial({ color: "#cfd6de", roughness: 0.25, metalness: 0.85 });
    const tvGray = new THREE.MeshStandardMaterial({ color: "#52555a", roughness: 0.62 });
    const fanBlue = new THREE.MeshStandardMaterial({ color: "#4d8ac4", roughness: 0.42, metalness: 0.2 });
    const soilMat = new THREE.MeshStandardMaterial({ color: "#433122", roughness: 0.96 });
    const onionWhite = new THREE.MeshStandardMaterial({ color: "#f3f4ec", roughness: 0.68 });
    const onionGreen = new THREE.MeshStandardMaterial({ color: "#4fa84b", roughness: 0.62 });
    const bark = new THREE.MeshStandardMaterial({ color: "#4f3728", roughness: 0.92 });
    const sakuraA = new THREE.MeshStandardMaterial({ color: "#f59cb4", roughness: 0.85 });
    const sakuraB = new THREE.MeshStandardMaterial({ color: "#fab7c9", roughness: 0.85 });
    const sakuraC = new THREE.MeshStandardMaterial({ color: "#ea7f9e", roughness: 0.85 });
    const fernGreen = new THREE.MeshStandardMaterial({ color: "#3d7a47", roughness: 0.82 });
    const terracotta = new THREE.MeshStandardMaterial({ color: "#9c563a", roughness: 0.85 });
    const warmGlow = new THREE.MeshStandardMaterial({
      color: "#fff4d6",
      emissive: "#ffd58a",
      emissiveIntensity: 1.25,
      roughness: 0.3,
    });
    const kitchenCabinet = new THREE.MeshStandardMaterial({ color: "#f1ede4", roughness: 0.65 });
    const monitorCase = new THREE.MeshStandardMaterial({ color: "#1d2026", roughness: 0.45, metalness: 0.25 });

    const archedWin = new THREE.MeshStandardMaterial({ map: textures.archedWin, roughness: 0.42 });
    const squareWin = new THREE.MeshStandardMaterial({ map: textures.squareWin, roughness: 0.42 });
    const stainedDoor = new THREE.MeshStandardMaterial({ map: textures.stainedDoor, roughness: 0.35, side: THREE.DoubleSide });
    const logoFloating = new THREE.MeshBasicMaterial({
      map: textures.logoFloating,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.FrontSide,
      toneMapped: false,
    });
    const logoWalnut = new THREE.MeshStandardMaterial({
      map: textures.logoWalnut,
      emissive: "#ffffff",
      emissiveMap: textures.logoWalnut,
      emissiveIntensity: 0.25,
      roughness: 0.55,
    });
    const logoPortico = new THREE.MeshStandardMaterial({ map: textures.logoPortico, roughness: 0.58 });
    const tasogarePlaque = new THREE.MeshStandardMaterial({ map: textures.tasogarePlaque, roughness: 0.52 });
    const infoWall = new THREE.MeshStandardMaterial({ map: textures.infoWall, roughness: 0.72 });
    const tatamiGarden = new THREE.MeshStandardMaterial({
      map: textures.tatamiGarden,
      emissive: "#ffffff",
      emissiveMap: textures.tatamiGarden,
      emissiveIntensity: 0.28,
      roughness: 0.75,
    });
    const kitchenBack = new THREE.MeshStandardMaterial({ map: textures.kitchenBack, roughness: 0.65 });
    const galleryWall = new THREE.MeshStandardMaterial({ map: textures.galleryWall, roughness: 0.74 });
    const clockFace = new THREE.MeshStandardMaterial({
      map: textures.clockFace,
      transparent: true,
      alphaTest: 0.2,
      emissive: "#fff4d9",
      emissiveMap: textures.clockFace,
      emissiveIntensity: 0.22,
      roughness: 0.42,
    });
    const sentoNoren = new THREE.MeshStandardMaterial({
      map: textures.sentoNoren,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.88,
    });
    const onionSign = new THREE.MeshStandardMaterial({
      map: textures.onionSign,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.55,
    });
    const popsicleBanner = new THREE.MeshBasicMaterial({ map: textures.popsicleBanner, toneMapped: false });
    const frontLed = new THREE.MeshBasicMaterial({ map: textures.frontLed, toneMapped: false });
    const agfKvScreen = new THREE.MeshBasicMaterial({ map: textures.agfKvScreen, toneMapped: false });
    const demoWallScreen = new THREE.MeshBasicMaterial({ map: textures.demoWallScreen, toneMapped: false });
    const worldArt = new THREE.MeshStandardMaterial({ map: textures.worldArt, roughness: 0.5 });
    const worldArtPortrait = new THREE.MeshStandardMaterial({ map: textures.worldArtPortrait, roughness: 0.5 });
    const demoScreen = new THREE.MeshBasicMaterial({ map: textures.demoScreen, toneMapped: false });
    const minieStandee = new THREE.MeshStandardMaterial({
      map: textures.minieStandee,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    const ohanaStandee = new THREE.MeshStandardMaterial({
      map: textures.ohanaStandee,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    const shamyStandee = new THREE.MeshStandardMaterial({
      map: textures.shamyStandee,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });

    return {
      clapboardWide,
      clapboardBay,
      clapboardTower,
      mansardWide,
      mansardShort,
      kawara,
      ground,
      tatami,
      sentoFloor,
      oakFloor,
      darkWalnut,
      creamTrim,
      creamWall,
      walnutTrim,
      darkRoof,
      cupolaBrown,
      stageTaupe,
      brass,
      iron,
      trussMat,
      cableMat,
      mintBike,
      tireMat,
      chrome,
      tvGray,
      fanBlue,
      soilMat,
      onionWhite,
      onionGreen,
      bark,
      sakuraA,
      sakuraB,
      sakuraC,
      fernGreen,
      terracotta,
      warmGlow,
      kitchenCabinet,
      monitorCase,
      archedWin,
      squareWin,
      stainedDoor,
      logoFloating,
      logoWalnut,
      logoPortico,
      tasogarePlaque,
      infoWall,
      tatamiGarden,
      kitchenBack,
      galleryWall,
      clockFace,
      sentoNoren,
      onionSign,
      popsicleBanner,
      frontLed,
      agfKvScreen,
      demoWallScreen,
      worldArt,
      worldArtPortrait,
      demoScreen,
      minieStandee,
      ohanaStandee,
      shamyStandee,
    };
  }, [textures]);

  useEffect(
    () => () => {
      Object.values(mats).forEach((mt) => mt.dispose());
    },
    [mats],
  );

  // Instanced arrays for repeated props (Demo PCs, Green Onions, Sakura blossoms, Truss & Cables, Roof Dormers)
  const inst = useMemo(() => {
    // 1. 16 Demo PC stations (2 rows × 8 seats facing -z)
    const monitorFrames: InstItem[] = [];
    const monitorScreens: InstItem[] = [];
    const keyboards: InstItem[] = [];
    const rowZs = [-4.0, -5.7];
    for (const rz of rowZs) {
      for (const sx of A14_DEMO_SEAT_XS) {
        monitorFrames.push({ pos: [sx, 1.32, rz + 0.14], scale: [0.56, 0.35, 0.04], rot: [0.08, 0, 0] });
        monitorFrames.push({ pos: [sx, 1.12, rz + 0.16], scale: [0.06, 0.16, 0.06] });
        monitorFrames.push({ pos: [sx, 1.055, rz + 0.14], scale: [0.22, 0.02, 0.18] });
        monitorScreens.push({ pos: [sx, 1.32, rz + 0.115], scale: [0.52, 0.3, 0.01], rot: [0.08, Math.PI, 0] });
        keyboards.push({ pos: [sx - 0.04, 1.06, rz - 0.12], scale: [0.34, 0.025, 0.13] });
        keyboards.push({ pos: [sx + 0.21, 1.06, rz - 0.12], scale: [0.08, 0.025, 0.11] });
      }
    }

    // 2. Green onions (대파) in two wooden troughs tucked beneath wall sign (z = -3.10, 2 troughs × 2 rows × 11 stalks = 44 onions)
    const onionBases: InstItem[] = [];
    const onionStalks: InstItem[] = [];
    const troughCenters = [9.28, 11.68];
    for (const tx of troughCenters) {
      for (let r = 0; r < 2; r++) {
        const oz = -3.25 + r * 0.3;
        for (let k = 0; k < 11; k++) {
          const ox = tx - 0.85 + k * 0.17;
          const tiltZ = ((k * 7 + r * 3) % 5 - 2) * 0.045;
          const h = 0.32 + ((k * 11 + r * 5) % 4) * 0.045;
          onionBases.push({ pos: [ox, 1.05, oz], scale: [0.042, 0.18, 0.042], rot: [0, 0, tiltZ] });
          onionStalks.push({ pos: [ox - tiltZ * 0.18, 1.15 + h * 0.45, oz], scale: [0.036, h, 0.036], rot: [0, 0, tiltZ] });
          // Forked green leaf blade
          onionStalks.push({
            pos: [ox + 0.025, 1.18 + h * 0.42, oz + 0.015],
            scale: [0.026, h * 0.82, 0.026],
            rot: [0.14, 0, tiltZ - 0.16],
          });
        }
      }
    }

    // 3. Sakura Tree blossom clusters around (x=+1.75, z=+1.75, y=2.1..3.9)
    const sakuraA: InstItem[] = [];
    const sakuraB: InstItem[] = [];
    const sakuraC: InstItem[] = [];
    const canopySeeds: [number, number, number, number][] = [
      [0.0, 3.55, 0.0, 1.15],
      [-0.78, 3.12, 0.35, 1.0],
      [0.82, 3.18, 0.28, 1.02],
      [-0.55, 3.25, -0.68, 0.96],
      [0.62, 3.3, -0.58, 0.94],
      [-1.18, 2.75, -0.1, 0.85],
      [1.15, 2.82, -0.05, 0.86],
      [0.12, 2.9, 0.95, 0.92],
      [-0.18, 2.95, -0.95, 0.88],
      [-0.75, 2.68, 0.82, 0.78],
      [0.72, 2.64, 0.85, 0.78],
      [-0.92, 2.6, -0.62, 0.76],
      [0.95, 2.66, -0.55, 0.74],
      [0.05, 3.92, 0.12, 0.82],
      [-0.42, 3.72, 0.45, 0.78],
      [0.48, 3.75, -0.35, 0.76],
      [0.35, 2.48, 1.15, 0.62],
      [-0.45, 2.52, 1.1, 0.64],
      [1.22, 2.45, 0.45, 0.6],
      [-1.24, 2.42, 0.4, 0.62],
      [0.0, 2.58, -1.18, 0.68],
      [-0.65, 3.52, -0.25, 0.8],
      [0.65, 3.5, 0.42, 0.8],
      [0.0, 3.2, 0.55, 0.85],
    ];
    canopySeeds.forEach(([dx, y, dz, s], idx) => {
      const item: InstItem = { pos: [1.75 + dx, y, 1.75 + dz], scale: [s * 1.12, s * 0.78, s * 1.08] };
      if (idx % 3 === 0) sakuraA.push(item);
      else if (idx % 3 === 1) sakuraB.push(item);
      else sakuraC.push(item);
    });

    // 4. Overhead exhibition truss frame (y = 9.45..9.88) & drop suspension cables
    const trussBars: InstItem[] = [];
    // South & North long chords
    for (const tz of [6.55, -6.45]) {
      trussBars.push({ pos: [0, 9.88, tz], scale: [27.4, 0.14, 0.14] });
      trussBars.push({ pos: [0, 9.45, tz], scale: [27.4, 0.14, 0.14] });
      for (let x = -13.2; x <= 13.2; x += 2.2) {
        trussBars.push({ pos: [x, 9.665, tz], scale: [0.09, 0.44, 0.09] });
      }
    }
    // East & West cross-trusses
    for (const tx of [-13.6, -4.5, 4.5, 13.6]) {
      trussBars.push({ pos: [tx, 9.88, 0.05], scale: [0.14, 0.14, 13.1] });
      trussBars.push({ pos: [tx, 9.45, 0.05], scale: [0.14, 0.14, 13.1] });
    }
    // Clock tower cross-beams above 45° rotated tower at (x=+11.25, z=+3.10)
    trussBars.push({ pos: [11.25, 9.88, 3.1], scale: [3.2, 0.14, 0.14], rot: [0, Math.PI / 4, 0] });
    trussBars.push({ pos: [11.25, 9.88, 3.1], scale: [0.14, 0.14, 3.2], rot: [0, Math.PI / 4, 0] });

    const cables: InstItem[] = [
      // South LED drops
      { pos: [-10.2, 9.05, 6.55], scale: [0.03, 0.9, 0.03] },
      { pos: [-4.3, 9.05, 6.55], scale: [0.03, 0.9, 0.03] },
      { pos: [1.6, 9.05, 6.55], scale: [0.03, 0.9, 0.03] },
      // South floating logo drops
      { pos: [3.6, 8.95, 6.55], scale: [0.025, 1.1, 0.025] },
      { pos: [6.5, 8.95, 6.55], scale: [0.025, 1.1, 0.025] },
      // East floating logo drops
      { pos: [13.6, 8.95, -3.1], scale: [0.025, 1.1, 0.025] },
      { pos: [13.6, 8.95, -0.1], scale: [0.025, 1.1, 0.025] },
      // North LED drops
      { pos: [-6.8, 8.75, -6.45], scale: [0.03, 1.45, 0.03] },
      { pos: [2.2, 8.75, -6.45], scale: [0.03, 1.45, 0.03] },
    ];

    // 5. Roof Dormer window housings (South & North mansard roofs)
    const dormerBodies: InstItem[] = [];
    const dormerRoofs: InstItem[] = [];
    const dormerPanes: InstItem[] = [];
    const southDormerXs = [-13.3, -11.5, -5.05, -2.55, 5.25, 7.15];
    for (const dx of southDormerXs) {
      dormerBodies.push({ pos: [dx, 5.05, 6.08], scale: [0.76, 0.72, 0.48] });
      dormerRoofs.push({ pos: [dx, 5.44, 6.08], scale: [0.88, 0.14, 0.58] });
      dormerPanes.push({ pos: [dx, 5.03, 6.33], scale: [0.54, 0.56, 0.03] });
    }
    const northDormerXs = [-2.05, -3.25, -10.75, -12.45];
    for (const dx of northDormerXs) {
      dormerBodies.push({ pos: [dx, 5.05, -1.88], scale: [0.76, 0.72, 0.48] });
      dormerRoofs.push({ pos: [dx, 5.44, -1.88], scale: [0.88, 0.14, 0.58] });
      dormerPanes.push({ pos: [dx, 5.03, -2.13], scale: [0.54, 0.56, 0.03], rot: [0, Math.PI, 0] });
    }

    // 6. Vertical walnut corner pilasters along South & North Tasogarekan facades
    const pilasters: InstItem[] = [
      // South facade dividers
      { pos: [-14.42, 2.28, 6.38], scale: [0.22, 4.56, 0.22] },
      { pos: [-10.35, 2.28, 6.38], scale: [0.22, 4.56, 0.22] },
      { pos: [-6.25, 2.28, 6.38], scale: [0.22, 4.56, 0.22] },
      { pos: [-1.25, 2.28, 6.38], scale: [0.26, 4.56, 0.26] },
      { pos: [4.05, 2.28, 6.38], scale: [0.26, 4.56, 0.26] },
      { pos: [8.35, 2.28, 6.38], scale: [0.24, 4.56, 0.24] },
      // East corner & North facade dividers
      { pos: [13.86, 2.28, 0.84], scale: [0.24, 4.56, 0.24] },
      { pos: [13.86, 2.28, -2.15], scale: [0.24, 4.56, 0.24] },
      { pos: [-14.42, 2.28, -2.18], scale: [0.22, 4.56, 0.22] },
      { pos: [-8.25, 2.28, -2.18], scale: [0.22, 4.56, 0.22] },
      { pos: [-1.25, 2.28, -2.18], scale: [0.26, 4.56, 0.26] },
      { pos: [4.05, 2.28, -2.18], scale: [0.26, 4.56, 0.26] },
      { pos: [7.65, 2.28, -2.18], scale: [0.22, 4.56, 0.22] },
    ];

    return {
      monitorFrames,
      monitorScreens,
      keyboards,
      onionBases,
      onionStalks,
      sakuraA,
      sakuraB,
      sakuraC,
      trussBars,
      cables,
      dormerBodies,
      dormerRoofs,
      dormerPanes,
      pilasters,
    };
  }, []);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > clickSlopPx()) return;
    onSelect(booth.code);
  };

  return (
    <group position={[cx, 0, cz]} onClick={handleClick} {...TAG("파레이돌리아 타소가레관 부스")}>
      {/* ==================== 0. GROUND CARPET & COURTYARD LAWN ==================== */}
      {/* Lifted to y=0.032 (well above KINTEX HallInterior trench covers at y=0.012) to prevent any z-fighting */}
      <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.ground} {...TAG("바닥 잔디·흙길·나무바닥")}>
        <planeGeometry args={[bw, bd]} />
      </mesh>

      {/* ==================== 1. WEST WING — TASOGAREKAN FRONT (+z) ==================== */}
      <group {...TAG("타소가레관 서관 (포르티코·인포·다다미 포토존)")}>
        {/* Core enclosed West Wing volume (x=-14.45..-1.25, z=-2.15..+3.55, h=4.55) */}
        <mesh position={[-7.85, 2.275, 0.7]} scale={[13.2, 4.55, 5.7]} geometry={geos.box} material={mats.clapboardWide} />

        {/* 1A. West Portico Foyer (x=-14.45..-10.35, z=+3.55..+6.35) — OPEN WALK-IN FOYER */}
        <mesh position={[-12.4, 0.04, 4.95]} scale={[4.05, 0.08, 2.8]} geometry={geos.box} material={mats.oakFloor} />
        <mesh position={[-12.4, 3.45, 4.95]} scale={[4.1, 2.2, 2.8]} geometry={geos.box} material={mats.clapboardBay} />
        {/* West side wall of Foyer */}
        <mesh position={[-14.38, 1.18, 4.95]} scale={[0.16, 2.36, 2.85]} geometry={geos.box} material={mats.clapboardBay} />
        {/* South foyer jamb walls flanking the open double doorway (doorway x=-13.2..-11.6) */}
        <mesh position={[-13.82, 1.18, 6.32]} scale={[1.25, 2.36, 0.16]} geometry={geos.box} material={mats.clapboardBay} />
        <mesh position={[-10.98, 1.18, 6.32]} scale={[1.25, 2.36, 0.16]} geometry={geos.box} material={mats.clapboardBay} />
        {/* Foyer interior warm walls & vintage desk + framed Tasogarekan painting + chandelier */}
        <mesh position={[-12.4, 1.2, 3.62]} scale={[3.9, 2.32, 0.06]} geometry={geos.box} material={mats.creamWall} />
        <mesh position={[-12.4, 0.48, 3.66]} scale={[3.9, 0.96, 0.04]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[-12.4, 0.45, 4.08]} scale={[1.65, 0.88, 0.62]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[-12.4, 0.91, 4.08]} scale={[1.72, 0.06, 0.68]} geometry={geos.box} material={mats.walnutTrim} />
        {/* Framed artwork in foyer */}
        <mesh position={[-12.4, 1.65, 3.68]} scale={[1.38, 0.82, 0.06]} geometry={geos.box} material={mats.brass} />
        <mesh position={[-12.4, 1.65, 3.72]} material={mats.worldArt}>
          <planeGeometry args={[1.26, 0.7]} />
        </mesh>
        {/* Foyer pendant light */}
        <mesh position={[-12.4, 2.28, 4.95]} scale={[0.04, 0.34, 0.04]} geometry={geos.cyl} material={mats.brass} />
        <mesh position={[-12.4, 2.06, 4.95]} scale={[0.28, 0.22, 0.28]} geometry={geos.sphere} material={mats.warmGlow} />
        {/* Open stained-glass double French doors swung outward slightly */}
        <group position={[-13.18, 1.12, 6.38]} rotation={[0, -0.58, 0]}>
          <mesh position={[0.38, 0, 0]} scale={[0.76, 2.16, 0.06]} geometry={geos.box} material={mats.stainedDoor} />
        </group>
        <group position={[-11.62, 1.12, 6.38]} rotation={[0, 0.58, 0]}>
          <mesh position={[-0.38, 0, 0]} scale={[0.76, 2.16, 0.06]} geometry={geos.box} material={mats.stainedDoor} />
        </group>
        {/* Cream Arched Portico Porch extending to z=+6.95 */}
        {[-14.22, -13.38, -11.42, -10.58].map((px) => (
          <group key={px} position={[px, 0, 6.9]}>
            <mesh position={[0, 0.14, 0]} scale={[0.28, 0.28, 0.28]} geometry={geos.box} material={mats.creamTrim} />
            <mesh position={[0, 1.38, 0]} scale={[0.2, 2.25, 0.2]} geometry={geos.cyl} material={mats.creamTrim} />
            <mesh position={[0, 2.56, 0]} scale={[0.28, 0.14, 0.28]} geometry={geos.box} material={mats.creamTrim} />
          </group>
        ))}
        {/* Portico fascia & curved roof hood */}
        <mesh position={[-12.4, 2.86, 6.72]} scale={[4.12, 0.58, 0.72]} geometry={geos.box} material={mats.creamTrim} />
        <mesh position={[-12.4, 2.86, 7.1]} material={mats.logoPortico}>
          <planeGeometry args={[1.44, 0.54]} />
        </mesh>
        <mesh position={[-12.4, 3.28, 6.68]} rotation={[0.22, 0, 0]} scale={[4.26, 0.22, 0.88]} geometry={geos.box} material={mats.darkRoof} />
        {/* Golden crest emblem above portico on 2F facade */}
        <mesh position={[-12.4, 3.92, 6.42]} scale={[0.52, 0.52, 0.08]} geometry={geos.cyl} rotation={[Math.PI / 2, 0, 0]} material={mats.brass} />

        {/* 1B. Information Desk Bay (x=-10.35..-6.25, z=+3.55..+6.35 + protruding counter to z=+6.92) */}
        <mesh position={[-8.3, 2.275, 4.95]} scale={[4.1, 4.55, 2.8]} geometry={geos.box} material={mats.clapboardBay} />
        <mesh position={[-8.3, 1.24, 6.37]} material={mats.infoWall}>
          <planeGeometry args={[3.95, 2.28]} />
        </mesh>
        {/* Protruding cream clapboard counter with walnut top & 黄昏館 plaque */}
        <mesh position={[-8.3, 0.52, 6.64]} scale={[3.86, 1.04, 0.54]} geometry={geos.box} material={mats.clapboardBay} />
        <mesh position={[-8.3, 1.07, 6.65]} scale={[3.96, 0.08, 0.62]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-8.3, 0.06, 6.66]} scale={[3.94, 0.12, 0.6]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-8.3, 0.66, 6.93]} material={mats.tasogarePlaque}>
          <planeGeometry args={[1.1, 0.34]} />
        </mesh>
        {/* 2F Arched Windows on Info Desk bay (512×640 = 0.800 aspect) */}
        {[-9.18, -7.42].map((wx) => (
          <group key={wx} position={[wx, 3.38, 6.38]}>
            <mesh material={mats.archedWin}>
              <planeGeometry args={[1.18, 1.48]} />
            </mesh>
            <mesh position={[0, -0.78, 0.04]} scale={[1.3, 0.09, 0.12]} geometry={geos.box} material={mats.walnutTrim} />
          </group>
        ))}

        {/* 1C. Tatami Photo Diorama Bay (x=-6.25..-1.25, z=+3.55..+6.25) */}
        {/* 2F upper story above open Tatami room */}
        <mesh position={[-3.75, 3.45, 4.95]} scale={[5.0, 2.2, 2.8]} geometry={geos.box} material={mats.clapboardBay} />
        {/* 2F Arched Windows on Tatami bay (512×640 = 0.800 aspect) */}
        {[-4.95, -2.55].map((wx) => (
          <group key={wx} position={[wx, 3.38, 6.38]}>
            <mesh material={mats.archedWin}>
              <planeGeometry args={[1.18, 1.48]} />
            </mesh>
            <mesh position={[0, -0.78, 0.04]} scale={[1.3, 0.09, 0.12]} geometry={geos.box} material={mats.walnutTrim} />
          </group>
        ))}
        {/* Open 1F Tatami Photo Room: raised deck, garden engawa backdrop, side walls, CRT TV, blue fan, chabudai, Minie standee */}
        <mesh position={[-3.75, 0.09, 4.9]} scale={[4.96, 0.18, 2.68]} geometry={geos.box} material={mats.tatami} />
        <mesh position={[-3.75, 0.09, 6.26]} scale={[5.0, 0.18, 0.06]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-6.2, 1.24, 4.92]} scale={[0.12, 2.28, 2.64]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[-1.3, 1.24, 4.92]} scale={[0.12, 2.28, 2.64]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[-3.75, 1.26, 3.68]} material={mats.tatamiGarden}>
          <planeGeometry args={[4.82, 2.18]} />
        </mesh>
        {/* Vintage CRT TV on wood stand (left) */}
        <mesh position={[-5.35, 0.36, 4.55]} scale={[0.68, 0.36, 0.48]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[-5.35, 0.78, 4.55]} scale={[0.64, 0.5, 0.46]} geometry={geos.box} material={mats.tvGray} />
        <mesh position={[-5.35, 0.78, 4.79]} scale={[0.48, 0.36, 0.02]} geometry={geos.box} material={mats.monitorCase} />
        {/* Vintage blue electric fan beside TV */}
        <mesh position={[-5.82, 0.24, 5.25]} scale={[0.26, 0.08, 0.26]} geometry={geos.cyl} material={mats.fanBlue} />
        <mesh position={[-5.82, 0.44, 5.25]} scale={[0.06, 0.34, 0.06]} geometry={geos.cyl} material={mats.fanBlue} />
        <mesh position={[-5.82, 0.66, 5.25]} rotation={[Math.PI / 2, 0, 0.25]} scale={[0.36, 0.1, 0.36]} geometry={geos.cyl} material={mats.fanBlue} />
        {/* Low wooden chabudai tea table */}
        <mesh position={[-3.55, 0.52, 4.72]} scale={[1.15, 0.06, 0.72]} geometry={geos.box} material={mats.darkWalnut} />
        {[
          [-4.04, 4.44],
          [-3.06, 4.44],
          [-4.04, 5.0],
          [-3.06, 5.0],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.34, lz]} scale={[0.06, 0.34, 0.06]} geometry={geos.box} material={mats.darkWalnut} />
        ))}
        {/* Official Minie full-body standee (512×1024 = 0.500 aspect -> 0.86×1.72 preserves exact original ratio) */}
        <mesh position={[-2.18, 1.04, 4.88]} material={mats.minieStandee} {...TAG("미니 등신대", "다다미 포토존")}>
          <planeGeometry args={[0.86, 1.72]} />
        </mesh>
        <mesh position={[-2.18, 0.19, 4.88]} scale={[0.56, 0.03, 0.26]} geometry={geos.box} material={mats.creamTrim} />

        {/* Horizontal belt course trim & cornice along West Wing South */}
        <mesh position={[-7.85, 2.34, 6.4]} scale={[13.3, 0.12, 0.14]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-7.85, 4.56, 6.42]} scale={[13.4, 0.14, 0.22]} geometry={geos.box} material={mats.walnutTrim} />

        {/* West Wing Mansard Shingled Roof (South, North, West slopes + flat top) */}
        <mesh position={[-7.85, 5.0, 6.08]} rotation={[-0.58, 0, 0]} scale={[13.45, 1.02, 0.14]} geometry={geos.box} material={mats.mansardWide} />
        <mesh position={[-7.85, 5.0, -1.86]} rotation={[0.58, 0, 0]} scale={[13.45, 1.02, 0.14]} geometry={geos.box} material={mats.mansardWide} />
        <mesh position={[-14.18, 5.0, 2.1]} rotation={[0, 0, -0.58]} scale={[0.14, 1.02, 8.6]} geometry={geos.box} material={mats.mansardShort} />
        <mesh position={[-7.85, 5.42, 2.1]} scale={[12.8, 0.12, 7.6]} geometry={geos.box} material={mats.darkRoof} />
        {/* Curved central Info Bay roof pediment crest */}
        <mesh position={[-8.3, 5.15, 6.02]} rotation={[0, 0, Math.PI / 2]} scale={[0.42, 2.6, 0.42]} geometry={geos.cyl} material={mats.darkRoof} />
        <mesh position={[-8.3, 5.38, 6.18]} scale={[0.26, 0.26, 0.12]} geometry={geos.sphere} material={mats.brass} />
      </group>

      {/* ==================== 2. CENTRAL ARCHWAY COURTYARD & SAKURA TREE ==================== */}
      <group {...TAG("중앙 아치 게이트·벚나무 정원")}>
        {/* South & North segmental cream arch spandrels */}
        <mesh position={[1.4, 3.62, 6.26]} geometry={geos.archSpandrel} material={mats.creamTrim} />
        <mesh position={[1.4, 3.62, -2.06]} geometry={geos.archSpandrel} material={mats.creamTrim} />
        {/* Bridge roof soffit & continuous shingled mansard bridge roof */}
        <mesh position={[1.4, 4.66, 2.1]} scale={[5.4, 0.22, 8.5]} geometry={geos.box} material={mats.creamTrim} />
        <mesh position={[1.4, 5.04, 6.08]} rotation={[-0.58, 0, 0]} scale={[5.5, 0.98, 0.14]} geometry={geos.box} material={mats.mansardShort} />
        <mesh position={[1.4, 5.04, -1.86]} rotation={[0.58, 0, 0]} scale={[5.5, 0.98, 0.14]} geometry={geos.box} material={mats.mansardShort} />
        <mesh position={[1.4, 5.42, 2.1]} scale={[5.4, 0.12, 7.6]} geometry={geos.box} material={mats.darkRoof} />

        {/* Hanging dark-walnut 파레이돌리아 signboards (1024×384 = 2.667 aspect) */}
        <group position={[1.4, 3.68, 5.82]}>
          <mesh scale={[2.68, 1.06, 0.1]} geometry={geos.box} material={mats.walnutTrim} />
          <mesh position={[0, 0, 0.06]} material={mats.logoWalnut}>
            <planeGeometry args={[2.56, 0.96]} />
          </mesh>
          <mesh position={[0, 0, -0.06]} rotation={[0, Math.PI, 0]} material={mats.logoWalnut}>
            <planeGeometry args={[2.56, 0.96]} />
          </mesh>
          {/* Suspension rods */}
          <mesh position={[-1.05, 0.72, 0]} scale={[0.04, 0.56, 0.04]} geometry={geos.cyl} material={mats.iron} />
          <mesh position={[1.05, 0.72, 0]} scale={[0.04, 0.56, 0.04]} geometry={geos.cyl} material={mats.iron} />
        </group>
        <group position={[1.4, 3.68, -1.82]}>
          <mesh scale={[2.2, 0.88, 0.1]} geometry={geos.box} material={mats.walnutTrim} />
          <mesh position={[0, 0, -0.06]} rotation={[0, Math.PI, 0]} material={mats.logoWalnut}>
            <planeGeometry args={[2.08, 0.78]} />
          </mesh>
          <mesh position={[0, 0, 0.06]} material={mats.logoWalnut}>
            <planeGeometry args={[2.08, 0.78]} />
          </mesh>
          <mesh position={[-0.82, 0.66, 0]} scale={[0.04, 0.56, 0.04]} geometry={geos.cyl} material={mats.iron} />
          <mesh position={[0.82, 0.66, 0]} scale={[0.04, 0.56, 0.04]} geometry={geos.cyl} material={mats.iron} />
        </group>

        {/* Blooming Pink Sakura Tree in square planter at (x=+1.75, z=+1.75) */}
        <group position={[1.75, 0, 1.75]} {...TAG("정원 벚나무")}>
          {/* Square planter matching rect(1.05, 1.05, 2.45, 2.45) */}
          <mesh position={[0, 0.28, 0]} scale={[1.34, 0.56, 1.34]} geometry={geos.box} material={mats.darkWalnut} />
          <mesh position={[0, 0.58, 0]} scale={[1.44, 0.08, 1.44]} geometry={geos.box} material={mats.walnutTrim} />
          <mesh position={[0, 0.55, 0]} scale={[1.22, 0.06, 1.22]} geometry={geos.box} material={mats.soilMat} />
          {/* Trunk & main branches */}
          <mesh position={[0, 1.48, 0]} scale={[0.32, 2.05, 0.32]} geometry={geos.cyl} material={mats.bark} />
          <mesh position={[-0.36, 2.38, 0.15]} rotation={[0.2, 0, 0.55]} scale={[0.16, 1.15, 0.16]} geometry={geos.cyl} material={mats.bark} />
          <mesh position={[0.38, 2.42, 0.12]} rotation={[0.15, 0, -0.52]} scale={[0.16, 1.15, 0.16]} geometry={geos.cyl} material={mats.bark} />
          <mesh position={[-0.22, 2.46, -0.34]} rotation={[-0.5, 0, 0.25]} scale={[0.14, 1.05, 0.14]} geometry={geos.cyl} material={mats.bark} />
          <mesh position={[0.28, 2.48, -0.28]} rotation={[-0.45, 0, -0.3]} scale={[0.14, 1.05, 0.14]} geometry={geos.cyl} material={mats.bark} />
        </group>
        {/* Instanced pink sakura blossom clusters */}
        <InstancedMeshes items={inst.sakuraA} geometry={geos.sphere} material={mats.sakuraA} tag={TAG("벚꽃 잎 1")} />
        <InstancedMeshes items={inst.sakuraB} geometry={geos.sphere} material={mats.sakuraB} tag={TAG("벚꽃 잎 2")} />
        <InstancedMeshes items={inst.sakuraC} geometry={geos.sphere} material={mats.sakuraC} tag={TAG("벚꽃 잎 3")} />

        {/* Classic Black Wrought-Iron Streetlamps (South & North) */}
        {[
          [-0.82, 5.45],
          [-1.02, -3.95],
        ].map(([lx, lz], idx) => (
          <group key={idx} position={[lx, 0, lz]} {...TAG("정원 가로등")}>
            <mesh position={[0, 0.18, 0]} scale={[0.22, 0.36, 0.22]} geometry={geos.cyl} material={mats.iron} />
            <mesh position={[0, 1.38, 0]} scale={[0.07, 2.25, 0.07]} geometry={geos.cyl} material={mats.iron} />
            <mesh position={[0, 2.58, 0]} scale={[0.24, 0.3, 0.24]} geometry={geos.cyl} material={mats.warmGlow} />
            <mesh position={[0, 2.78, 0]} scale={[0.32, 0.12, 0.32]} geometry={geos.cyl} material={mats.iron} />
          </group>
        ))}

        {/* Decorative cream half-fence snug along East Wing west edge */}
        <mesh position={[3.92, 0.56, 3.85]} scale={[0.18, 1.12, 2.2]} geometry={geos.box} material={mats.clapboardBay} />
        <mesh position={[3.92, 1.15, 3.85]} scale={[0.24, 0.08, 2.28]} geometry={geos.box} material={mats.walnutTrim} />
      </group>

      {/* ==================== 3. EAST WING — 1F BICYCLE & 2F KITCHEN CUTOUT DIORAMA ==================== */}
      <group {...TAG("타소가레관 동관 (2층 주방 디오라마·자전거)")}>
        {/* 45°-chamfered solid East Wing volumes (1F solid + 2F recessed around Kitchen Cutout) */}
        <mesh position={[0, 0, 0]} geometry={geos.eastWing1F} material={mats.creamWall} />
        <mesh position={[0, 2.36, 0]} geometry={geos.eastWing2F} material={mats.creamWall} />

        {/* Crisp horizontal clapboard outer cladding panels on West (archway), South (1F kitchen), North, and East return walls */}
        <mesh position={[4.03, 2.275, 2.1]} rotation={[0, -Math.PI / 2, 0]} material={mats.clapboardWide}>
          <planeGeometry args={[8.5, 4.55]} />
        </mesh>
        <mesh position={[6.2, 1.18, 6.37]} material={mats.clapboardBay}>
          <planeGeometry args={[4.3, 2.36]} />
        </mesh>
        <mesh position={[8.95, 2.275, -2.17]} rotation={[0, Math.PI, 0]} material={mats.clapboardWide}>
          <planeGeometry args={[9.81, 4.55]} />
        </mesh>
        <mesh position={[13.88, 2.275, -0.655]} rotation={[0, Math.PI / 2, 0]} material={mats.clapboardBay}>
          <planeGeometry args={[3.0, 4.55]} />
        </mesh>
        {/* Horizontal walnut floor & eave trim along South Kitchen facade */}
        <mesh position={[6.2, 4.52, 6.38]} scale={[4.4, 0.16, 0.18]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[6.2, 2.38, 6.4]} scale={[4.4, 0.12, 0.16]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[8.95, 4.56, -2.18]} scale={[9.88, 0.14, 0.2]} geometry={geos.box} material={mats.walnutTrim} />

        {/* 1F South Square Multi-Pane Windows (512×440 = 1.164 aspect -> 1.24×1.07) */}
        {[5.25, 7.15].map((wx) => (
          <group key={wx} position={[wx, 1.18, 6.39]}>
            <mesh material={mats.squareWin}>
              <planeGeometry args={[1.24, 1.07]} />
            </mesh>
            {/* Small triangular gable hood over each 1F window */}
            <mesh position={[0, 0.63, 0.04]} scale={[1.38, 0.24, 0.14]} geometry={geos.gable} material={mats.darkRoof} />
          </group>
        ))}

        {/* Mint-Green Retro 3D Bicycle parked in front of SE kitchen wall at (x=+7.35, z=+6.67) */}
        <group position={[7.35, 0, 6.67]} {...TAG("민트색 자전거", "동관 1층 앞")}>
          {/* Front & rear tires */}
          <mesh position={[-0.52, 0.35, 0]} geometry={geos.torus} material={mats.tireMat} />
          <mesh position={[0.52, 0.35, 0]} geometry={geos.torus} material={mats.tireMat} />
          {/* Wheel hubs & fenders */}
          <mesh position={[-0.52, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.08, 0.08, 0.08]} geometry={geos.cyl} material={mats.chrome} />
          <mesh position={[0.52, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.08, 0.08, 0.08]} geometry={geos.cyl} material={mats.chrome} />
          {/* Diamond mint frame tubes */}
          <mesh position={[-0.22, 0.56, 0]} rotation={[0, 0, -0.45]} scale={[0.04, 0.68, 0.04]} geometry={geos.cyl} material={mats.mintBike} />
          <mesh position={[0.12, 0.6, 0]} rotation={[0, 0, 0.72]} scale={[0.04, 0.78, 0.04]} geometry={geos.cyl} material={mats.mintBike} />
          <mesh position={[-0.08, 0.38, 0]} rotation={[0, 0, 1.52]} scale={[0.035, 0.85, 0.035]} geometry={geos.cyl} material={mats.mintBike} />
          <mesh position={[0.42, 0.66, 0]} rotation={[0, 0, 0.28]} scale={[0.04, 0.72, 0.04]} geometry={geos.cyl} material={mats.mintBike} />
          {/* Handlebars & brown saddle */}
          <mesh position={[0.32, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.035, 0.44, 0.035]} geometry={geos.cyl} material={mats.chrome} />
          <mesh position={[-0.24, 0.88, 0]} scale={[0.24, 0.07, 0.14]} geometry={geos.box} material={mats.walnutTrim} />
          {/* Front wire basket */}
          <mesh position={[0.56, 0.84, 0]} scale={[0.26, 0.2, 0.24]} geometry={geos.box} material={mats.chrome} />
        </group>

        {/* 2F Open Recessed Kitchen Cutout Diorama (x=+4.28..+8.20, y=2.40..4.44, z=+4.48..+6.32) */}
        <mesh position={[6.24, 3.4, 4.5]} material={mats.kitchenBack}>
          <planeGeometry args={[3.92, 1.96]} />
        </mesh>
        <mesh position={[6.24, 2.41, 5.4]} scale={[3.92, 0.06, 1.84]} geometry={geos.box} material={mats.oakFloor} />
        {/* 3D kitchen counter island + microwave + warm ceiling light */}
        <mesh position={[6.24, 2.86, 4.82]} scale={[3.62, 0.86, 0.58]} geometry={geos.box} material={mats.kitchenCabinet} />
        <mesh position={[6.24, 3.31, 4.82]} scale={[3.68, 0.06, 0.64]} geometry={geos.box} material={mats.oakFloor} />
        <mesh position={[5.42, 3.48, 4.78]} scale={[0.5, 0.32, 0.36]} geometry={geos.box} material={mats.monitorCase} />
        <mesh position={[6.92, 3.46, 4.8]} scale={[0.2, 0.24, 0.2]} geometry={geos.cyl} material={mats.chrome} />
        <mesh position={[6.24, 4.38, 5.5]} scale={[2.8, 0.06, 0.18]} geometry={geos.box} material={mats.warmGlow} />
        {/* Official Ohana (left) & Shamy (right) standees (512×1024 = 0.500 aspect -> 0.90×1.80) */}
        <mesh position={[4.86, 3.34, 5.62]} material={mats.ohanaStandee} {...TAG("오하나 등신대", "2층 주방 디오라마")}>
          <planeGeometry args={[0.9, 1.8]} />
        </mesh>
        <mesh position={[7.56, 3.34, 5.62]} material={mats.shamyStandee} {...TAG("샤미 등신대", "2층 주방 디오라마")}>
          <planeGeometry args={[0.9, 1.8]} />
        </mesh>

        {/* East Wing Mansard Shingled Roof (South, North, East return slopes + 5-sided chamfered flat top) */}
        <mesh position={[6.2, 5.0, 6.08]} rotation={[-0.58, 0, 0]} scale={[4.48, 1.02, 0.14]} geometry={geos.box} material={mats.mansardShort} />
        <mesh position={[8.95, 5.0, -1.86]} rotation={[0.58, 0, 0]} scale={[9.95, 1.02, 0.14]} geometry={geos.box} material={mats.mansardWide} />
        <mesh position={[13.6, 5.0, -0.66]} rotation={[0, 0, 0.58]} scale={[0.14, 1.02, 3.25]} geometry={geos.box} material={mats.mansardShort} />
        <mesh position={[0, 5.36, 0]} geometry={geos.eastRoofCap} material={mats.darkRoof} />
      </group>

      {/* ==================== 4. 45° CHAMFERED SOUTH-EAST PHOTO-WALL & RAISED MINI-STAGE ==================== */}
      <group position={[11.105, 0, 3.595]} rotation={[0, Math.PI / 4, 0]} {...TAG("남동측 45° 포토월·미니 스테이지")}>
        {/* Outer clapboard facade along the 45° diagonal (local x ∈ [-3.90..+3.90], z = 0) */}
        <mesh position={[-3.28, 2.275, 0.02]} material={mats.clapboardBay}>
          <planeGeometry args={[1.26, 4.55]} />
        </mesh>
        <mesh position={[3.28, 2.275, 0.02]} material={mats.clapboardBay}>
          <planeGeometry args={[1.26, 4.55]} />
        </mesh>
        <mesh position={[0, 4.32, 0.02]} material={mats.clapboardWide}>
          <planeGeometry args={[5.34, 0.46]} />
        </mesh>
        {/* Walnut trim pilasters framing the 45° photo-wall bay & cornice */}
        <mesh position={[-2.68, 2.28, 0.04]} scale={[0.16, 4.56, 0.12]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[2.68, 2.28, 0.04]} scale={[0.16, 4.56, 0.12]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[0, 4.56, 0.04]} scale={[7.98, 0.16, 0.22]} geometry={geos.box} material={mats.walnutTrim} />

        {/* Giant 45°-angled Photo-Wall LED Screen (exact 16:9 -> 5.24×2.95) */}
        <mesh position={[0, 2.48, 0.02]} scale={[5.36, 3.07, 0.08]} geometry={geos.box} material={mats.monitorCase} />
        <mesh position={[0, 2.48, 0.07]} material={mats.agfKvScreen} {...TAG("45° 포토월 대형 LED")}>
          <planeGeometry args={[5.24, 2.95]} />
        </mesh>

        {/* 45°-angled Mansard Shingled Roof & Crowning 파레이돌리아 Sign */}
        <mesh position={[0, 5.0, -0.26]} rotation={[-0.58, 0, 0]} scale={[8.18, 1.02, 0.14]} geometry={geos.box} material={mats.mansardWide} />
        <mesh position={[0, 5.1, 0.04]} material={mats.logoFloating} {...TAG("포토월 상단 파레이돌리아 로고")}>
          <planeGeometry args={[2.7, 1.02]} />
        </mesh>

        {/* Raised Taupe Stage Platform (centered in front of 45° photo-wall) */}
        <mesh position={[0, 0.425, 0.88]} scale={[4.52, 0.85, 1.76]} geometry={geos.box} material={mats.stageTaupe} />
        {/* Golden Tasogarekan crest emblem centered on the front stage apron */}
        <mesh position={[0, 0.44, 1.78]} rotation={[Math.PI / 2, 0, 0]} scale={[0.42, 0.04, 0.42]} geometry={geos.cyl} material={mats.brass} />

        {/* Symmetrical 4-Step Stairs on BOTH Left (SW) and Right (NE) flanks */}
        {[-2.82, 2.82].map((sx) => (
          <group key={sx} position={[sx, 0, 0]}>
            {[0, 1, 2, 3].map((step) => (
              <mesh
                key={step}
                position={[0, 0.74 - step * 0.21, 0.26 + step * 0.28]}
                scale={[1.14, 0.21, 0.3]}
                geometry={geos.box}
                material={mats.stageTaupe}
              />
            ))}
          </group>
        ))}

        {/* Right-side dark stair handrail & Staff-Only door frame detail */}
        <mesh position={[3.36, 1.02, 0.62]} rotation={[0.58, 0, 0]} scale={[0.05, 0.05, 1.25]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[3.36, 0.65, 0.16]} scale={[0.05, 1.25, 0.05]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[3.36, 0.4, 1.12]} scale={[0.05, 0.8, 0.05]} geometry={geos.box} material={mats.walnutTrim} />
        {/* Subtle left-side stair rail */}
        <mesh position={[-3.36, 1.02, 0.62]} rotation={[0.58, 0, 0]} scale={[0.05, 0.05, 1.25]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-3.36, 0.65, 0.16]} scale={[0.05, 1.25, 0.05]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-3.36, 0.4, 1.12]} scale={[0.05, 0.8, 0.05]} geometry={geos.box} material={mats.walnutTrim} />
      </group>

      {/* ==================== 5. NORTH FACADE (-z): SHAMY ONION, SENTO, DEMO ZONE, INTERACTION LOUNGE ==================== */}

      {/* 5A. Far-NE: Shamy's Green Onion Pulling (샤미의 파뽑기 알바) */}
      <group {...TAG("샤미의 파뽑기 알바")}>
        {/* Wall-mounted 샤미의 파뽑기 알바 sign (768×384 = 2.000 aspect -> 3.50×1.75) */}
        <mesh position={[10.5, 2.66, -2.2]} rotation={[0, Math.PI, 0]} material={mats.onionSign}>
          <planeGeometry args={[3.5, 1.75]} />
        </mesh>
        {/* Two wooden planter troughs tucked beneath wall sign (x=+9.28 & +11.68, z=-3.10) */}
        {[9.28, 11.68].map((tx) => (
          <group key={tx} position={[tx, 0, -3.1]}>
            {/* 4 wooden legs */}
            {[
              [-0.95, -0.4],
              [0.95, -0.4],
              [-0.95, 0.4],
              [0.95, 0.4],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.34, lz]} scale={[0.1, 0.68, 0.1]} geometry={geos.box} material={mats.darkWalnut} />
            ))}
            {/* Trough planter box & dark soil */}
            <mesh position={[0, 0.82, 0]} scale={[2.08, 0.38, 0.96]} geometry={geos.box} material={mats.darkWalnut} />
            <mesh position={[0, 0.99, 0]} scale={[1.94, 0.06, 0.84]} geometry={geos.box} material={mats.soilMat} />
          </group>
        ))}
        {/* 44 Instanced 3D Green Onions (대파) */}
        <InstancedMeshes items={inst.onionBases} geometry={geos.cyl} material={mats.onionWhite} tag={TAG("대파 흰 뿌리")} />
        <InstancedMeshes items={inst.onionStalks} geometry={geos.cyl} material={mats.onionGreen} tag={TAG("대파 줄기")} />
      </group>

      {/* 5B. East-Center: Compact Open-Through Sento (銭湯) Entrance Gatehouse (x=+2.75..+7.55, z=-6.62..-4.68) */}
      <group {...TAG("공중목욕탕(銭湯) 입구 파빌리온")}>
        {/* Split interior floor slabs (y=0.032..0.056, separated cleanly under center pillar at x=5.12) */}
        <mesh position={[5.99, 0.044, -5.65]} scale={[1.72, 0.024, 1.94]} geometry={geos.box} material={mats.sentoFloor} />
        <mesh position={[4.25, 0.044, -5.65]} scale={[1.72, 0.024, 1.94]} geometry={geos.box} material={mats.darkWalnut} />

        {/* Compact East & West side walls (depth = 1.94 m, open through to green courtyard behind!) */}
        <mesh position={[7.48, 1.32, -5.65]} scale={[0.16, 2.64, 1.96]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[2.82, 1.32, -5.65]} scale={[0.16, 2.64, 1.96]} geometry={geos.box} material={mats.darkWalnut} />

        {/* Wooden shoe-locker bench (신발장) tucked along inner East side (left side when viewing from North) */}
        <mesh position={[7.05, 0.54, -5.65]} scale={[0.68, 1.08, 1.72]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[7.05, 1.1, -5.65]} scale={[0.74, 0.06, 1.78]} geometry={geos.box} material={mats.walnutTrim} />

        {/* 4 Front Portal Timber Pillars (z=-6.60) + 4 Rear Corner Pillars (z=-4.70) */}
        {[2.82, 3.44, 5.12, 6.84, 7.48].map((px) => (
          <group key={px} position={[px, 0, -6.6]}>
            <mesh position={[0, 0.14, 0]} scale={[0.24, 0.28, 0.24]} geometry={geos.box} material={mats.tvGray} />
            <mesh position={[0, 1.36, 0]} scale={[0.18, 2.44, 0.18]} geometry={geos.box} material={mats.walnutTrim} />
          </group>
        ))}
        {[2.82, 5.12, 7.48].map((px) => (
          <group key={px} position={[px, 0, -4.7]}>
            <mesh position={[0, 0.14, 0]} scale={[0.24, 0.28, 0.24]} geometry={geos.box} material={mats.tvGray} />
            <mesh position={[0, 1.36, 0]} scale={[0.18, 2.44, 0.18]} geometry={geos.box} material={mats.walnutTrim} />
          </group>
        ))}

        {/* Front cream plaster + walnut wainscot flanking panels (East & West ends) */}
        <mesh position={[7.16, 1.34, -6.6]} scale={[0.64, 2.42, 0.12]} geometry={geos.box} material={mats.creamWall} />
        <mesh position={[7.16, 0.56, -6.62]} scale={[0.68, 1.12, 0.14]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[3.13, 1.34, -6.6]} scale={[0.64, 2.42, 0.12]} geometry={geos.box} material={mats.creamWall} />
        <mesh position={[3.13, 0.56, -6.62]} scale={[0.68, 1.12, 0.14]} geometry={geos.box} material={mats.darkWalnut} />

        {/* Overhead timber lintel beams (front & rear) */}
        <mesh position={[5.15, 2.58, -6.6]} scale={[4.86, 0.2, 0.22]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[5.15, 2.58, -4.7]} scale={[4.86, 0.2, 0.22]} geometry={geos.box} material={mats.walnutTrim} />

        {/* Crimson 3-panel 銭 ♨ 湯 Noren curtain hanging in the West-Center bay (right bay when viewing from North) */}
        <mesh position={[4.28, 2.1, -6.58]} rotation={[0, Math.PI, 0]} material={mats.sentoNoren} {...TAG("銭湯 노렌 커튼")}>
          <planeGeometry args={[1.64, 0.88]} />
        </mesh>

        {/* Proper A-Frame (/\ pitched) Compact Traditional Dark Kawara Tiled Gable Roof */}
        {/* North front slope (sloping DOWN toward -z North, UP toward ridge at z=-5.65): rotation.x = -0.58 */}
        <mesh position={[5.15, 3.08, -6.26]} rotation={[-0.58, 0, 0]} scale={[5.62, 0.12, 1.54]} geometry={geos.box} material={mats.kawara} />
        {/* South back slope (sloping DOWN toward +z South, UP toward ridge at z=-5.65): rotation.x = +0.58 */}
        <mesh position={[5.15, 3.08, -5.04]} rotation={[0.58, 0, 0]} scale={[5.62, 0.12, 1.54]} geometry={geos.box} material={mats.kawara} />
        {/* Ridge cap beam */}
        <mesh position={[5.15, 3.52, -5.65]} scale={[5.68, 0.16, 0.24]} geometry={geos.box} material={mats.kawara} />
        {/* East & West solid gable end triangles closing the A-frame */}
        <mesh position={[7.48, 2.64, -5.65]} rotation={[0, Math.PI / 2, 0]} scale={[2.25, 0.86, 0.14]} geometry={geos.gable} material={mats.darkWalnut} />
        <mesh position={[2.82, 2.64, -5.65]} rotation={[0, Math.PI / 2, 0]} scale={[2.25, 0.86, 0.14]} geometry={geos.gable} material={mats.darkWalnut} />
        {/* Front North protruding triangular cream gable pediment with dark bargeboards & golden emblem */}
        <mesh position={[5.15, 2.72, -6.68]} scale={[2.95, 0.78, 0.26]} geometry={geos.gable} material={mats.creamTrim} />
        <mesh position={[5.88, 3.12, -6.72]} rotation={[0, 0, -0.49]} scale={[1.72, 0.11, 0.34]} geometry={geos.box} material={mats.kawara} />
        <mesh position={[4.42, 3.12, -6.72]} rotation={[0, 0, 0.49]} scale={[1.72, 0.11, 0.34]} geometry={geos.box} material={mats.kawara} />
        <mesh position={[5.15, 3.04, -6.82]} rotation={[Math.PI / 2, 0, 0]} scale={[0.34, 0.04, 0.34]} geometry={geos.cyl} material={mats.brass} />
      </group>

      {/* 5C. West-Center: North PC Demo Zone (2 rows × 8 = 16 PCs + North LED Wall) */}
      <group {...TAG("북측 시연존 (16대 PC)")}>
        {/* Large North-Facing Wall LED Screen (1280×500 = 2.56 aspect via drawCover -> 5.88×2.30, zero stretch!) */}
        <mesh position={[-4.75, 3.18, -2.2]} scale={[6.08, 2.48, 0.12]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-4.75, 3.18, -2.28]} rotation={[0, Math.PI, 0]} material={mats.demoWallScreen} {...TAG("시연존 벽면 LED")}>
          <planeGeometry args={[5.88, 2.3]} />
        </mesh>
        {/* Illuminated 파레이돌리아 roof sign above Demo Zone (1024×384 = 2.667 aspect -> 3.04×1.14) */}
        <mesh position={[-5.75, 5.08, -1.94]} rotation={[0, Math.PI, 0]} material={mats.logoFloating}>
          <planeGeometry args={[3.04, 1.14]} />
        </mesh>
        {/* 2 Stepped Walnut PC Demo Counter Banks (z=-4.0 & z=-5.7) */}
        {[-4.0, -5.7].map((rz) => (
          <group key={rz} position={[-4.68, 0, rz]}>
            <mesh position={[0, 0.5, 0]} scale={[6.42, 1.0, 0.78]} geometry={geos.box} material={mats.darkWalnut} />
            <mesh position={[0, 1.02, 0]} scale={[6.52, 0.06, 0.86]} geometry={geos.box} material={mats.walnutTrim} />
            <mesh position={[0, 0.06, 0]} scale={[6.48, 0.12, 0.82]} geometry={geos.box} material={mats.walnutTrim} />
          </group>
        ))}
        {/* 16 Instanced Demo PC monitors, glowing screens, and keyboards */}
        <InstancedMeshes items={inst.monitorFrames} geometry={geos.box} material={mats.monitorCase} tag={TAG("시연존 모니터 프레임")} />
        <InstancedMeshes items={inst.monitorScreens} geometry={geos.box} material={mats.demoScreen} tag={TAG("시연존 모니터 화면")} />
        <InstancedMeshes items={inst.keyboards} geometry={geos.box} material={mats.monitorCase} tag={TAG("시연존 키보드·마우스")} />
      </group>

      {/* 5D. Far-NW: Vintage Wood-Paneled Voice Interaction Zone (인터랙션 존) */}
      <group {...TAG("북서측 보이스 인터랙션 존")}>
        {/* East Gallery Wall / Antique Cabinet Mass (x=-10.85..-8.25, z=-6.55..-2.15) */}
        <mesh position={[-9.55, 1.38, -4.35]} scale={[2.55, 2.76, 4.35]} geometry={geos.box} material={mats.creamWall} />
        <mesh position={[-9.55, 0.48, -4.35]} scale={[2.58, 0.96, 4.38]} geometry={geos.box} material={mats.darkWalnut} />
        {/* Framed picture gallery wallpaper on East face (toward demo zone) & West face (inside pergola lounge) */}
        <mesh position={[-8.26, 1.38, -4.35]} rotation={[0, Math.PI / 2, 0]} material={mats.galleryWall}>
          <planeGeometry args={[4.2, 2.66]} />
        </mesh>
        <mesh position={[-10.84, 1.38, -4.35]} rotation={[0, -Math.PI / 2, 0]} material={mats.galleryWall}>
          <planeGeometry args={[4.2, 2.66]} />
        </mesh>
        {/* Framed painting on North endcap wall (384×480 = 0.800 portrait drawCover -> 0.76×0.95, zero horizontal squash!) */}
        <mesh position={[-9.55, 1.62, -6.54]} scale={[0.92, 1.11, 0.06]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-9.55, 1.62, -6.58]} rotation={[0, Math.PI, 0]} material={mats.worldArtPortrait}>
          <planeGeometry args={[0.76, 0.95]} />
        </mesh>

        {/* Antique Grandfather Clock at NW corner of gallery block */}
        <group position={[-10.52, 0, -6.38]} {...TAG("앤티크 괘종시계")}>
          <mesh position={[0, 1.15, 0]} scale={[0.54, 2.3, 0.44]} geometry={geos.box} material={mats.darkWalnut} />
          <mesh position={[0, 2.34, 0]} scale={[0.62, 0.12, 0.5]} geometry={geos.box} material={mats.walnutTrim} />
          <mesh position={[0, 1.94, -0.24]} rotation={[0, Math.PI, 0]} material={mats.clockFace}>
            <planeGeometry args={[0.36, 0.36]} />
          </mesh>
        </group>

        {/* Potted parlor fern beside grandfather clock */}
        <group position={[-10.85, 0, -6.52]}>
          <mesh position={[0, 0.22, 0]} scale={[0.36, 0.44, 0.36]} geometry={geos.cyl} material={mats.terracotta} />
          <mesh position={[0, 0.62, 0]} scale={[0.68, 0.54, 0.68]} geometry={geos.sphere} material={mats.fernGreen} />
          <mesh position={[0.16, 0.78, -0.1]} scale={[0.48, 0.42, 0.48]} geometry={geos.sphere} material={mats.fernGreen} />
        </group>

        {/* West Open Timber Pergola Lounge (x=-14.45..-10.85, z=-6.85..-2.15) */}
        {/* Low cream clapboard + walnut-capped half-walls (West & NW; open doorway x=-12.85..-10.85) */}
        <mesh position={[-14.38, 0.48, -4.5]} scale={[0.16, 0.96, 4.65]} geometry={geos.box} material={mats.clapboardBay} />
        <mesh position={[-14.38, 0.99, -4.5]} scale={[0.22, 0.08, 4.72]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-13.65, 0.48, -6.78]} scale={[1.6, 0.96, 0.16]} geometry={geos.box} material={mats.clapboardBay} />
        <mesh position={[-13.65, 0.99, -6.78]} scale={[1.66, 0.08, 0.22]} geometry={geos.box} material={mats.walnutTrim} />
        {/* Timber pergola posts & overhead beam frame */}
        {[
          [-14.36, -6.76],
          [-14.36, -2.25],
          [-12.88, -6.76],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 1.42, pz]} scale={[0.16, 2.84, 0.16]} geometry={geos.box} material={mats.walnutTrim} />
        ))}
        <mesh position={[-14.36, 2.82, -4.5]} scale={[0.18, 0.2, 4.68]} geometry={geos.box} material={mats.walnutTrim} />
        <mesh position={[-12.6, 2.82, -6.76]} scale={[3.65, 0.2, 0.18]} geometry={geos.box} material={mats.walnutTrim} />
        {/* Decorative wooden arch crest on West beam */}
        <mesh position={[-14.36, 3.02, -4.5]} rotation={[Math.PI / 2, 0, 0]} scale={[0.22, 1.3, 0.22]} geometry={geos.cyl} material={mats.walnutTrim} />
        {/* Corner wooden side table + warm glowing lampshade lamp */}
        <mesh position={[-13.92, 0.44, -6.18]} scale={[0.68, 0.88, 0.68]} geometry={geos.box} material={mats.darkWalnut} />
        <mesh position={[-13.92, 1.05, -6.18]} scale={[0.08, 0.34, 0.08]} geometry={geos.cyl} material={mats.brass} />
        <mesh position={[-13.92, 1.28, -6.18]} scale={[0.42, 0.32, 0.42]} geometry={geos.cyl} material={mats.warmGlow} />
        {/* Vintage silver standing microphone inside Interaction Lounge */}
        <group position={[-11.65, 0, -5.55]} {...TAG("스탠딩 마이크", "인터랙션 존")}>
          <mesh position={[0, 0.03, 0]} scale={[0.32, 0.06, 0.32]} geometry={geos.cyl} material={mats.iron} />
          <mesh position={[0, 0.72, 0]} scale={[0.03, 1.38, 0.03]} geometry={geos.cyl} material={mats.chrome} />
          <mesh position={[0, 1.46, 0]} scale={[0.1, 0.14, 0.1]} geometry={geos.sphere} material={mats.chrome} />
        </group>
      </group>

      {/* ==================== 6. SHARED ARCHITECTURAL DETAILS (DORMERS & PILASTERS) ==================== */}
      <InstancedMeshes items={inst.dormerBodies} geometry={geos.box} material={mats.creamTrim} tag={TAG("지붕 도머 창틀")} />
      <InstancedMeshes items={inst.dormerRoofs} geometry={geos.box} material={mats.darkRoof} tag={TAG("지붕 도머 지붕")} />
      <InstancedMeshes items={inst.dormerPanes} geometry={geos.box} material={mats.archedWin} tag={TAG("지붕 도머 창")} />
      <InstancedMeshes items={inst.pilasters} geometry={geos.box} material={mats.walnutTrim} tag={TAG("목재 필라스터 기둥")} />

      {/* ==================== 7. OVERHEAD RIGGING: TRUSS, LED BANNERS, FLOATING LOGOS & CLOCK TOWER ==================== */}
      <group {...TAG("상부 트러스·LED·플로팅 시계탑")}>
        <InstancedMeshes items={inst.trussBars} geometry={geos.box} material={mats.trussMat} tag={TAG("상부 트러스")} />
        <InstancedMeshes items={inst.cables} geometry={geos.cyl} material={mats.cableMat} tag={TAG("상부 와이어")} />

        {/* South Giant Overhead LED Screen (1280×286 = 4.476 aspect -> 13.28×2.97 exact match) */}
        <group position={[-4.3, 7.08, 6.55]} {...TAG("남측 상부 대형 LED")}>
          <mesh scale={[13.5, 3.15, 0.24]} geometry={geos.box} material={mats.monitorCase} />
          <mesh position={[0, 0, 0.13]} material={mats.frontLed}>
            <planeGeometry args={[13.28, 2.97]} />
          </mesh>
        </group>

        {/* South Floating Illuminated 파레이돌리아 Logo */}
        <mesh position={[5.05, 7.72, 6.55]} material={mats.logoFloating} {...TAG("남측 플로팅 로고")}>
          <planeGeometry args={[4.65, 1.74]} />
        </mesh>

        {/* North Giant Overhead LED Screen (1536×420 = 3.657 aspect -> 9.80×2.68 exact match) */}
        <group position={[-2.3, 6.75, -6.45]} {...TAG("북측 상부 대형 LED")}>
          <mesh scale={[10.02, 2.86, 0.24]} geometry={geos.box} material={mats.monitorCase} />
          <mesh position={[0, 0, -0.13]} rotation={[0, Math.PI, 0]} material={mats.popsicleBanner}>
            <planeGeometry args={[9.8, 2.68]} />
          </mesh>
        </group>

        {/* North Floating Illuminated 파레이돌리아 Logo */}
        <mesh position={[-3.7, 8.78, -6.58]} rotation={[0, Math.PI, 0]} material={mats.logoFloating} {...TAG("북측 플로팅 로고")}>
          <planeGeometry args={[4.85, 1.82]} />
        </mesh>

        {/* East Floating Illuminated 파레이돌리아 Logo (hanging from East truss bar) */}
        <mesh position={[13.68, 7.72, -1.6]} rotation={[0, Math.PI / 2, 0]} material={mats.logoFloating} {...TAG("동측 플로팅 로고")}>
          <planeGeometry args={[4.45, 1.66]} />
        </mesh>

        {/* Floating 4-Sided Tasogarekan Clock Tower (시계탑) rotated 45° directly above the 45° Photo-Wall */}
        <group position={[11.25, 7.25, 3.1]} rotation={[0, Math.PI / 4, 0]} {...TAG("타소가레관 4면 시계탑 (45°)")}>
          {/* White clapboard square tower shaft */}
          <mesh scale={[2.35, 2.08, 2.35]} geometry={geos.box} material={mats.clapboardTower} />
          {/* 4 Walnut corner pilasters rotated cleanly with the tower */}
          {[
            [-1.16, -1.16],
            [1.16, -1.16],
            [-1.16, 1.16],
            [1.16, 1.16],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, 0, pz]} scale={[0.16, 2.1, 0.16]} geometry={geos.box} material={mats.walnutTrim} />
          ))}
          {/* 4 Suspension cables from rotated cupola corners up to overhead truss (y = 9.88 -> local y = 2.63) */}
          {[
            [-0.95, -0.95],
            [0.95, -0.95],
            [-0.95, 0.95],
            [0.95, 0.95],
          ].map(([cx0, cz0], i) => (
            <mesh key={i} position={[cx0, 2.22, cz0]} scale={[0.03, 0.85, 0.03]} geometry={geos.cyl} material={mats.cableMat} />
          ))}
          {/* Top & bottom molded walnut/cream cornices */}
          <mesh position={[0, 1.08, 0]} scale={[2.6, 0.16, 2.6]} geometry={geos.box} material={mats.creamTrim} />
          <mesh position={[0, -1.08, 0]} scale={[2.56, 0.16, 2.56]} geometry={geos.box} material={mats.walnutTrim} />
          {/* Weathered brown domed mansard cupola cap */}
          <mesh position={[0, 1.46, 0]} scale={[2.32, 0.62, 2.32]} geometry={geos.box} material={mats.cupolaBrown} />
          <mesh position={[0, 1.84, 0]} scale={[1.95, 0.22, 1.95]} geometry={geos.box} material={mats.cupolaBrown} />
          <mesh position={[0, 2.02, 0]} scale={[1.45, 0.14, 1.45]} geometry={geos.box} material={mats.darkRoof} />

          {/* 4 Ornate Roman-Numeral Clock Faces on SE, NW, NE, SW sides */}
          {(
            [
              { pos: [0, 0.02, 1.2], rot: [0, 0, 0] },
              { pos: [0, 0.02, -1.2], rot: [0, Math.PI, 0] },
              { pos: [1.2, 0.02, 0], rot: [0, Math.PI / 2, 0] },
              { pos: [-1.2, 0.02, 0], rot: [0, -Math.PI / 2, 0] },
            ] as const
          ).map((face, i) => (
            <group key={i} position={[face.pos[0], face.pos[1], face.pos[2]]} rotation={[face.rot[0], face.rot[1], face.rot[2]]}>
              <mesh position={[0, 0, -0.01]} rotation={[Math.PI / 2, 0, 0]} scale={[1.56, 0.05, 1.56]} geometry={geos.cyl} material={mats.brass} />
              <mesh position={[0, 0, 0.02]} material={mats.clockFace}>
                <planeGeometry args={[1.48, 1.48]} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};
