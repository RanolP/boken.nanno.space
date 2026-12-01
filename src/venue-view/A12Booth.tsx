import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { MapData } from "../maps/types";
import { clickSlopPx } from "./walk";
import { A12AirBounces } from "./A12AirBounces";
import { A12, A12_BARRICADE_LINES, A12_STANCHION_LINES } from "./a12Layout";
import {
  A12_CHAR_IDS,
  makeArtTexture,
  makeBrickTexture,
  makeCarpetTexture,
  makeCeilingTexture,
  makeFenceTexture,
  makeLogoPlateTexture,
  makeMuralTexture,
  makePhotoFrameTexture,
  useA12Assets,
} from "./a12Textures";
import { debug } from "./DebugInspector";

type Booth = MapData["booths"][number];

const TAG = (what: string, detail?: string) =>
  debug({
    what,
    source: "임의",
    ref: detail ? `booth A12 (${detail})` : "booth A12",
    component: "A12Booth.tsx",
    note: "브라운더스트2 AGF 2026 공식 3D 조감도·크리스마스 타운맵 기반",
  });

type V3 = [number, number, number];
type InstItem = { pos: V3; scale: V3; rot?: V3 };

const InstancedMeshes = ({ items, geometry, material, tag }: { items: InstItem[]; geometry: THREE.BufferGeometry; material: THREE.Material; tag: ReturnType<typeof debug> }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    items.forEach((it, i) => {
      p.set(...it.pos);
      s.set(...it.scale);
      q.setFromEuler(it.rot ? e.set(...it.rot) : e.set(0, 0, 0));
      mesh.setMatrixAt(i, mat.compose(p, q, s));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  if (items.length === 0) return null;
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]} geometry={geometry} material={material} frustumCulled={false} {...tag} />;
};

/** Points along a line every ~`step` m (both ends included), with the line's yaw. */
const along = (ax: number, az: number, bx: number, bz: number, step: number) => {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.round(len / step));
  const yaw = -Math.atan2(bz - az, bx - ax);
  return { len, n, yaw, at: (f: number): [number, number] => [ax + (bx - ax) * f, az + (bz - az) * f] };
};

/** Boxes laid end to end along a line in ~`size` m modules (fence prints keep their aspect), centred at height y. */
const lineModules = (ax: number, az: number, bx: number, bz: number, size: number, y: number, h: number, t: number): InstItem[] => {
  const { len, n, yaw, at } = along(ax, az, bx, bz, size);
  return Array.from({ length: n }, (_, i) => {
    const [x, z] = at((i + 0.5) / n);
    return { pos: [x, y, z], scale: [len / n - 0.03, h, t], rot: [0, yaw, 0] };
  });
};

/** A plane spanning x0..x1, y0..y1 of the back wall that samples the matching part of the 30.12 m × 5 m mural. */
const muralPiece = (x0: number, x1: number, y0: number, y1: number, W: number, H: number) => {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x0 + W / 2 + uv.getX(i) * (x1 - x0)) / W, (y0 + uv.getY(i) * (y1 - y0)) / H);
  }
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return g;
};

interface A12BoothProps {
  booth: Booth;
  m: number;
  fontReady: boolean;
  onSelect: (code: string | null) => void;
}

/**
 * Custom 3D model for Booth A12 — 브라운더스트2 '크리스마스 타운' (AGF 2026, Hall 1, 30.1 m × 17.6 m island).
 * Local frame centred on the booth; see `a12Layout.ts` for the zone plan and where each measurement comes from.
 */
export const A12Booth = ({ booth, m, fontReady, onSelect }: A12BoothProps) => {
  const gl = useThree((s) => s.gl);
  const aniso = gl.capabilities.getMaxAnisotropy();
  const assets = useA12Assets();

  const cx = (booth.x + booth.w / 2) * m;
  const cz = (booth.y + booth.h / 2) * m;
  const bw = booth.w * m;
  const bd = booth.h * m;
  const { wallZ, backZ, wallH, secret, secretDoor, shop, shopDoor, stage, stair, vip, vipCabinet, podium, photoFrame, reception, frontCounter, minigame, tossMat, showcase, displayCounter } = A12;
  const halfW = bw / 2;

  // Overhead rig: a 28 m × 8 m box truss whose underside carries the ceiling print, logo box at the front edge.
  const truss = { x0: -13.7, x1: 13.7, z0: -5.5, z1: 2.5, y: 9.0, d: 0.4 };

  const geos = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
    const sphere = new THREE.SphereGeometry(0.5, 32, 20);
    // Tub chair back: half an open tube behind the seat (-z)
    const tubBack = new THREE.CylinderGeometry(0.5, 0.45, 1, 18, 1, true, Math.PI / 2, Math.PI);
    const ceiling = new THREE.PlaneGeometry(truss.x1 - truss.x0 - 0.3, truss.z1 - truss.z0 - 0.3);
    const W = bw;
    const muralL = muralPiece(-W / 2, shopDoor.x0, 0, wallH, W, wallH);
    const muralR = muralPiece(shopDoor.x1, W / 2, 0, wallH, W, wallH);
    const muralDoor = muralPiece(shopDoor.x0, shopDoor.x1, 2.1, wallH, W, wallH);
    return { box, cyl, sphere, tubBack, ceiling, muralL, muralR, muralDoor };
  }, [bw, wallH, shopDoor, truss.x0, truss.x1, truss.z0, truss.z1]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const textures = useMemo(() => {
    const t: Record<string, THREE.CanvasTexture> = {
      mural: makeMuralTexture(aniso, assets.art.backdrop ?? null),
      led: makeArtTexture(aniso, assets.art.led ?? null, 1002, 294, "#f2f4fa"),
      ceiling: makeCeilingTexture(aniso, assets.art["ceiling-banner"] ?? null),
      logoWhite: makeLogoPlateTexture(aniso, assets.logo, "#f7f7f5", "#1b1c20"),
      logoBox: makeLogoPlateTexture(aniso, assets.logo, "#121316", "#ffffff", 1024, 290, 0.12),
      fenceLogo: makeFenceTexture(aniso, assets.logo, assets.chars, "logo"),
      fenceChibi: makeFenceTexture(aniso, assets.logo, assets.chars, "chibi"),
      photoFrame: makePhotoFrameTexture(aniso, assets.logo, assets.chars),
      carpet: makeCarpetTexture(aniso, "#8d9096", "#7e8187", [8, 5]),
      redCarpet: makeCarpetTexture(aniso, "#c8303a", "#b12630", [3, 2]),
      pinkMat: makeCarpetTexture(aniso, "#ee8a96", "#e27886", [1, 2]),
      wineCarpet: makeCarpetTexture(aniso, "#4a1219", "#3d0e14", [3, 2]),
      shopFloor: makeCarpetTexture(aniso, "#d9d6d0", "#cdc9c2", [3, 2]),
      brick: makeBrickTexture(aniso),
    };
    for (const id of A12_CHAR_IDS) t[id] = makeArtTexture(aniso, assets.chars[id] ?? null, 420, 460, "#c22a31");
    return t;
  }, [aniso, assets, fontReady]);
  useEffect(() => () => Object.values(textures).forEach((t) => t.dispose()), [textures]);

  const mats = useMemo(() => {
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...p });
    const printed = (map: THREE.Texture, glow = 0.3, extra: THREE.MeshStandardMaterialParameters = {}) =>
      std({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: glow, roughness: 0.6, ...extra });
    // Floor overlays lie on the booth carpet: pulled forward in depth so they never z-fight it
    const overlay = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const base = {
      white: std({ color: "#f4f4f2", roughness: 0.55 }),
      stageTop: std({ color: "#e6e7e9", roughness: 0.7 }),
      seam: std({ color: "#c9cbcf", roughness: 0.6 }),
      black: std({ color: "#18191c", roughness: 0.5 }),
      wine: std({ color: "#5a1420", roughness: 0.85 }),
      velvet: std({ color: "#a3202b", roughness: 0.9 }),
      curtain: std({ color: "#6e1220", roughness: 0.95, side: THREE.DoubleSide }),
      beige: std({ color: "#e9dccb", roughness: 0.75, side: THREE.DoubleSide }),
      gold: std({ color: "#d2a957", roughness: 0.35, metalness: 0.7 }),
      chrome: std({ color: "#d7dce2", roughness: 0.22, metalness: 0.85 }),
      steel: std({ color: "#9aa0a8", roughness: 0.4, metalness: 0.7 }),
      truss: std({ color: "#1a1b1f", roughness: 0.45, metalness: 0.6 }),
      glass: std({ color: "#e4eef5", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, depthWrite: false }),
      acrylic: std({ color: "#ffffff", roughness: 0.15, transparent: true, opacity: 0.85 }),
      glow: std({ color: "#fff4d6", emissive: "#ffd58a", emissiveIntensity: 1.2, roughness: 0.3 }),
      giftRed: std({ color: "#c8262e", roughness: 0.5 }),
      giftGreen: std({ color: "#1f7a46", roughness: 0.5 }),
      giftGold: std({ color: "#e2b85a", roughness: 0.4, metalness: 0.35 }),
      wicker: std({ color: "#9a6a3c", roughness: 0.9 }),
      snow: std({ color: "#ffffff", roughness: 0.9 }),
      hole: std({ color: "#120c0a", roughness: 1 }),
      blue: std({ color: "#2f6fd6", roughness: 0.25, metalness: 0.3, emissive: "#1d4fb0", emissiveIntensity: 0.3 }),
      carpet: std({ map: textures.carpet, roughness: 0.95 }),
      redCarpet: std({ map: textures.redCarpet, roughness: 0.95, ...overlay }),
      pinkMat: std({ map: textures.pinkMat, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      tape: std({ color: "#ffffff", roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
      wineCarpet: std({ map: textures.wineCarpet, roughness: 0.95, ...overlay }),
      shopFloor: std({ map: textures.shopFloor, roughness: 0.9, ...overlay }),
      brick: std({ map: textures.brick, roughness: 0.85 }),
      mural: printed(textures.mural, 0.4),
      led: new THREE.MeshBasicMaterial({ map: textures.led, toneMapped: false }),
      ceiling: printed(textures.ceiling, 0.55, { side: THREE.DoubleSide }),
      logoWhite: printed(textures.logoWhite, 0.15),
      logoBox: new THREE.MeshBasicMaterial({ map: textures.logoBox, toneMapped: false }),
      fenceLogo: printed(textures.fenceLogo, 0.15),
      fenceChibi: printed(textures.fenceChibi, 0.15),
      photoFrame: printed(textures.photoFrame, 0.2),
    };
    const chars = {} as Record<(typeof A12_CHAR_IDS)[number], THREE.Material>;
    for (const id of A12_CHAR_IDS) chars[id] = printed(textures[id], 0.25);
    return { ...base, chars };
  }, [textures]);
  useEffect(
    () => () => {
      const { chars, ...rest } = mats;
      [...Object.values(rest), ...Object.values(chars)].forEach((mm) => mm.dispose());
    },
    [mats],
  );

  const inst = useMemo(() => {
    // ---- Overhead truss: four perimeter box trusses (4 chords + X lacing on each face) and the centre beam
    const trussBars: InstItem[] = [];
    const { x0, x1, z0, z1, y, d } = truss;
    const chordY = [y + 0.03, y + d];
    const run = (ax: number, az: number, bx: number, bz: number) => {
      const { len, n, yaw, at } = along(ax, az, bx, bz, 0.8);
      const perp: [number, number] = [-(bz - az) / len, (bx - ax) / len];
      for (const cy of chordY)
        for (const s of [-1, 1]) {
          const [mx, mz] = at(0.5);
          trussBars.push({ pos: [mx + perp[0] * s * (d / 2), cy, mz + perp[1] * s * (d / 2)], scale: [len + d, 0.05, 0.05], rot: [0, yaw, 0] });
        }
      for (let i = 0; i < n; i++) {
        const [px, pz] = at((i + 0.5) / n);
        const seg = len / n;
        const diag = Math.hypot(seg, d);
        const tilt = Math.atan2(d - 0.03, seg);
        for (const s of [-1, 1]) {
          // Side-face X lacing
          trussBars.push({ pos: [px + perp[0] * s * (d / 2), y + d / 2, pz + perp[1] * s * (d / 2)], scale: [diag, 0.025, 0.025], rot: [0, yaw, (i % 2 ? 1 : -1) * tilt] });
        }
        // Bottom-face rungs
        trussBars.push({ pos: [px, y + 0.03, pz], scale: [0.025, 0.025, d], rot: [0, yaw, 0] });
      }
    };
    run(x0, z1, x1, z1);
    run(x0, z0, x1, z0);
    run(x0, z0, x0, z1);
    run(x1, z0, x1, z1);
    trussBars.push({ pos: [0, y + 0.1, (z0 + z1) / 2], scale: [0.3, 0.2, z1 - z0], rot: [0, 0, 0] });
    const cables: InstItem[] = [];
    for (const x of [x0, -7, 0, 7, x1]) for (const z of [z0, z1]) cables.push({ pos: [x, y + d + 1.5, z], scale: [0.02, 3, 0.02] });

    // ---- Rope stanchions: chrome posts ~1.2 m apart on weighted bases, chrome rail between
    const posts: InstItem[] = [];
    const rails: InstItem[] = [];
    for (const [ax, az, bx, bz] of A12_STANCHION_LINES) {
      const { len, n, yaw, at } = along(ax, az, bx, bz, 1.2);
      for (let i = 0; i <= n; i++) {
        const [x, z] = at(i / n);
        posts.push({ pos: [x, 0.48, z], scale: [0.05, 0.95, 0.05] });
        posts.push({ pos: [x, 0.02, z], scale: [0.32, 0.04, 0.32] });
      }
      const [mx, mz] = at(0.5);
      rails.push({ pos: [mx, 0.9, mz], scale: [len, 0.035, 0.035], rot: [0, yaw, 0] });
    }

    // ---- Crowd-control barricades (the render's grey vertical-bar fences along the goods queue)
    const barricade: InstItem[] = [];
    for (const [ax, az, bx, bz] of A12_BARRICADE_LINES) {
      const { len, n, yaw, at } = along(ax, az, bx, bz, 2.0);
      const seg = len / n;
      for (let i = 0; i < n; i++) {
        const [mx, mz] = at((i + 0.5) / n);
        for (const ry of [1.05, 0.16]) barricade.push({ pos: [mx, ry, mz], scale: [seg - 0.06, 0.035, 0.035], rot: [0, yaw, 0] });
        const bars = Math.round(seg / 0.12);
        for (let k = 0; k <= bars; k++) {
          const [bxx, bzz] = at((i + 0.03 + (0.94 * k) / bars) / n);
          barricade.push({ pos: [bxx, 0.6, bzz], scale: [0.022, k === 0 || k === bars ? 1.08 : 0.9, 0.022] });
          if (k === 0 || k === bars) barricade.push({ pos: [bxx, 0.015, bzz], scale: [0.05, 0.03, 0.62], rot: [0, yaw, 0] });
        }
      }
    }

    // ---- VIP fence: printed modules (alternating wordmark / chibi prints), white top cap
    const fenceLines: [number, number, number, number][] = [
      [vip.west, wallZ + 0.1, vip.west, vip.notchZ],
      [vip.west, vip.notchZ, vip.notchX, vip.notchZ],
      [vip.notchX, vip.notchZ, vip.notchX, vip.front],
      [vip.notchX, vip.front, vip.gate.x0, vip.front],
      [vip.east, vip.back, vip.east, vip.front],
    ];
    const fenceAll = fenceLines.flatMap(([ax, az, bx, bz]) => lineModules(ax, az, bx, bz, 2.4, 0.5, 1.0, 0.1));
    const fenceLogo = fenceAll.filter((_, i) => i % 2 === 0);
    const fenceChibi = fenceAll.filter((_, i) => i % 2 === 1);
    const fenceCap = fenceLines.flatMap(([ax, az, bx, bz]) => lineModules(ax, az, bx, bz, 30, 1.03, 0.06, 0.16));

    // ---- VIP lounge: long white tables on black legs, beige tub chairs (4 a side) on black legs
    const tableTops: InstItem[] = [];
    const blackLegs: InstItem[] = [];
    const seats: InstItem[] = [];
    const backs: InstItem[] = [];
    for (const [tx, tz] of A12.vipTables) {
      tableTops.push({ pos: [tx, 0.74, tz], scale: [3.2, 0.04, 0.72] });
      for (const dx of [-1.35, 1.35]) blackLegs.push({ pos: [tx + dx, 0.36, tz], scale: [0.05, 0.72, 0.55] });
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const x = tx - 1.2 + k * 0.8;
          const z = tz + side * 0.62;
          seats.push({ pos: [x, 0.45, z], scale: [0.52, 0.1, 0.5] });
          backs.push({ pos: [x, 0.66, z], scale: [0.54, 0.34, 0.52], rot: [0, side < 0 ? 0 : Math.PI, 0] });
          for (const [lx, lz] of [
            [-0.18, -0.17],
            [0.18, -0.17],
            [-0.18, 0.17],
            [0.18, 0.17],
          ])
            blackLegs.push({ pos: [x + lx, 0.2, z + lz], scale: [0.025, 0.4, 0.025] });
        }
      }
    }

    // ---- Fluted white columns: drum plus vertical slats
    const slats: InstItem[] = [];
    for (const [px, pz] of A12.columns) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        slats.push({ pos: [px + Math.sin(a) * 0.3, 0.68, pz + Math.cos(a) * 0.3], scale: [0.05, 1.36, 0.045], rot: [0, a, 0] });
      }
    }

    // ---- Gifts: toss basket, around the chimneys, front counter
    const gifts: InstItem[][] = [[], [], []];
    let g = 0;
    const gift = (x: number, y: number, z: number, s: number) => {
      gifts[g % 3].push({ pos: [x, y + s / 2, z], scale: [s, s * 0.85, s], rot: [0, (g * 0.7) % 1.4, 0] });
      g++;
    };
    for (let k = 0; k < 9; k++) gift(6.55 + (k % 3) * 0.26, 0.42 + Math.floor(k / 3) * 0.05, 1.95 + Math.floor(k / 3) * 0.22, 0.2);
    for (const [x, z] of A12.chimneys) for (let k = 0; k < 3; k++) gift(x - 0.55 + k * 0.42, 0.04, z + 0.72, 0.28);
    for (let k = 0; k < 4; k++) gift(frontCounter.x1 - 1.2 + k * 0.28, 1.1, (frontCounter.z0 + frontCounter.z1) / 2, 0.2);

    // ---- Goods: acrylic stands on the display counter, boxed goods on the shop shelves
    const acrylic: InstItem[] = [];
    const redGoods: InstItem[] = [];
    for (let k = 0; k < 9; k++) {
      const x = displayCounter.x0 + 0.2 + k * 0.27;
      acrylic.push({ pos: [x, 1.0 + 0.2 + (k % 3) * 0.04, -3.52], scale: [0.09, 0.4 + (k % 3) * 0.08, 0.015] });
      if (k % 3 === 1) redGoods.push({ pos: [x + 0.12, 1.06, -3.4], scale: [0.14, 0.12, 0.1] });
    }
    const shelfGoods: InstItem[][] = [[], [], []];
    for (let s = 0; s < 3; s++) {
      const sx = shop.x0 + 1.0 + s * 2.4;
      for (const sy of [0.42, 0.97, 1.52]) for (let k = 0; k < 6; k++) shelfGoods[(s + k) % 3].push({ pos: [sx - 0.85 + k * 0.34, sy + 0.12, backZ + 0.35], scale: [0.26, 0.24, 0.22] });
    }

    return { trussBars, cables, posts, rails, barricade, fenceLogo, fenceChibi, fenceCap, tableTops, blackLegs, seats, backs, slats, gifts, acrylic, redGoods, shelfGoods };
  }, [truss.x0, truss.x1, truss.z0, truss.z1, truss.y, truss.d, wallZ, backZ, vip, frontCounter, displayCounter, shop]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > clickSlopPx()) return;
    onSelect(booth.code);
  };

  const box = (pos: V3, scale: V3, material: THREE.Material, key?: string | number) => <mesh key={key} position={pos} scale={scale} geometry={geos.box} material={material} />;
  const mid = (a: number, b: number) => (a + b) / 2;
  const roomD = wallZ - backZ;
  const roomMidZ = mid(wallZ, backZ);
  const secretW = secret.x1 - secret.x0;
  const secretMidX = mid(secret.x0, secret.x1);
  const shopW = shop.x1 - shop.x0;
  const stageW = stage.x1 - stage.x0;

  return (
    <group position={[cx, 0, cz]} onClick={handleClick} {...TAG("브라운더스트2 크리스마스 타운 부스")}>
      {/* ==================== 0. FLOOR ==================== */}
      <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.carpet} {...TAG("부스 바닥 카펫")}>
        <planeGeometry args={[bw, bd]} />
      </mesh>

      {/* ==================== 1. BACK MASS: MURAL WALL, BACKSTAGE, STOCK ROOM ==================== */}
      <group {...TAG("후면 대형 벽면 (크리스마스 캐릭터 일러스트)")}>
        {box([mid(secret.x1, shop.x0), wallH / 2, roomMidZ], [shop.x0 - secret.x1, wallH, roomD], mats.white)}
        {box([mid(shop.x1, halfW), wallH / 2, roomMidZ], [halfW - shop.x1, wallH, roomD], mats.white)}
        {/* Mural across the whole front, cut around the goods-shop door */}
        <group position={[0, 0, wallZ + 0.012]}>
          <mesh geometry={geos.muralL} material={mats.mural} />
          <mesh geometry={geos.muralR} material={mats.mural} />
          <mesh geometry={geos.muralDoor} material={mats.mural} />
        </group>
        {box([0, wallH + 0.03, wallZ + 0.02], [bw, 0.06, 0.08], mats.white)}
        {/* North (aisle) face and east end: logo plates */}
        {[-10.8, 0, 10.8].map((x) => (
          <mesh key={x} position={[x, 3.4, backZ - 0.012]} rotation={[0, Math.PI, 0]} material={mats.logoWhite} {...TAG("후면 로고 사인")}>
            <planeGeometry args={[5.4, 1.35]} />
          </mesh>
        ))}
        <mesh position={[halfW + 0.012, 3.4, roomMidZ]} rotation={[0, Math.PI / 2, 0]} material={mats.logoWhite}>
          <planeGeometry args={[4.0, 1.0]} />
        </mesh>
      </group>

      {/* ==================== 2. SECRET ROOM (door on the west aisle) ==================== */}
      <group {...TAG("시크릿 룸", "2 시크릿 룸")}>
        {box([secret.x0 + 0.075, wallH / 2, mid(backZ, secretDoor.z0)], [0.15, wallH, secretDoor.z0 - backZ], mats.white)}
        {box([secret.x0 + 0.075, wallH / 2, mid(secretDoor.z1, wallZ)], [0.15, wallH, wallZ - secretDoor.z1], mats.white)}
        {box([secret.x0 + 0.075, mid(2.25, wallH), mid(secretDoor.z0, secretDoor.z1)], [0.15, wallH - 2.25, secretDoor.z1 - secretDoor.z0], mats.white)}
        {box([secretMidX, wallH / 2, backZ + 0.075], [secretW, wallH, 0.15], mats.white)}
        {box([secret.x1 - 0.075, wallH / 2, roomMidZ], [0.15, wallH, roomD], mats.white)}
        {box([secretMidX, wallH / 2, wallZ - 0.075], [secretW, wallH, 0.15], mats.white)}
        <mesh position={[secret.x0 - 0.012, 3.4, -5.3]} rotation={[0, -Math.PI / 2, 0]} material={mats.logoWhite}>
          <planeGeometry args={[4.0, 1.0]} />
        </mesh>
        {/* Dim wine interior with a black ceiling */}
        <mesh position={[secretMidX, 0.04, roomMidZ]} rotation={[-Math.PI / 2, 0, 0]} material={mats.wineCarpet}>
          <planeGeometry args={[secretW - 0.3, roomD - 0.3]} />
        </mesh>
        {box([secretMidX, 3.2, roomMidZ], [secretW - 0.3, 0.08, roomD - 0.3], mats.white)}
        <mesh position={[secretMidX, 3.155, roomMidZ]} rotation={[Math.PI / 2, 0, 0]} material={mats.black}>
          <planeGeometry args={[secretW - 0.3, roomD - 0.3]} />
        </mesh>
        {box([secretMidX, 1.6, backZ + 0.16], [secretW - 0.32, 3.15, 0.02], mats.wine)}
        {box([secretMidX, 1.6, wallZ - 0.16], [secretW - 0.32, 3.15, 0.02], mats.wine)}
        {box([secret.x1 - 0.16, 1.6, roomMidZ], [0.02, 3.15, roomD - 0.32], mats.wine)}
        {box([secret.x0 + 0.16, 1.6, mid(backZ + 0.16, secretDoor.z0)], [0.02, 3.15, secretDoor.z0 - backZ - 0.16], mats.wine)}
        {box([secret.x0 + 0.16, 1.6, mid(secretDoor.z1, wallZ - 0.16)], [0.02, 3.15, wallZ - 0.16 - secretDoor.z1], mats.wine)}
        {box([secret.x0 + 0.16, mid(2.25, 3.15), mid(secretDoor.z0, secretDoor.z1)], [0.02, 0.9, secretDoor.z1 - secretDoor.z0], mats.wine)}
        {/* Gold-framed portraits on the north and south walls, each under a picture light */}
        {A12_CHAR_IDS.map((id, i) => {
          const north = i < 2;
          const x = secret.x0 + 2.4 + (i % 2) * 3.4;
          const z = north ? backZ + 0.19 : wallZ - 0.19;
          return (
            <group key={id} position={[x, 1.65, z]} rotation={[0, north ? 0 : Math.PI, 0]} {...TAG("시크릿 룸 일러스트 액자", "2 시크릿 룸")}>
              {box([0, 0, 0], [1.42, 1.55, 0.06], mats.gold)}
              <mesh position={[0, 0, 0.035]} material={mats.chars[id]}>
                <planeGeometry args={[1.26, 1.38]} />
              </mesh>
              {box([0, 0.95, 0.18], [0.6, 0.06, 0.08], mats.glow)}
            </group>
          );
        })}
        {box([secretMidX + 0.6, 0.23, roomMidZ], [2.4, 0.46, 0.6], mats.velvet)}
        {/* Half-drawn velvet curtains in the aisle doorway */}
        {[secretDoor.z0 + 0.14, secretDoor.z1 - 0.14].map((z) => box([secret.x0 - 0.03, 1.12, z], [0.04, 2.2, 0.28], mats.curtain, z))}
        {box([secret.x0 - 0.04, 2.2, mid(secretDoor.z0, secretDoor.z1)], [0.06, 0.08, secretDoor.z1 - secretDoor.z0 + 0.2], mats.gold)}
      </group>

      {/* ==================== 3. GOODS SHOP (walk-in behind the mural) ==================== */}
      <group {...TAG("굿즈샵", "5 굿즈샵")}>
        {box([mid(shop.x0, shopDoor.x0), wallH / 2, wallZ - 0.075], [shopDoor.x0 - shop.x0, wallH, 0.15], mats.white)}
        {box([mid(shopDoor.x1, shop.x1), wallH / 2, wallZ - 0.075], [shop.x1 - shopDoor.x1, wallH, 0.15], mats.white)}
        {box([mid(shopDoor.x0, shopDoor.x1), mid(2.1, wallH), wallZ - 0.075], [shopDoor.x1 - shopDoor.x0, wallH - 2.1, 0.15], mats.white)}
        {box([mid(shop.x0, shop.x1), wallH / 2, backZ + 0.075], [shopW, wallH, 0.15], mats.white)}
        {box([shop.x0 + 0.075, wallH / 2, roomMidZ], [0.15, wallH, roomD], mats.white)}
        {box([shop.x1 - 0.075, wallH / 2, roomMidZ], [0.15, wallH, roomD], mats.white)}
        <mesh position={[mid(shop.x0, shop.x1), 0.04, roomMidZ]} rotation={[-Math.PI / 2, 0, 0]} material={mats.shopFloor}>
          <planeGeometry args={[shopW - 0.3, roomD - 0.3]} />
        </mesh>
        {/* Back-wall shelving with boxed goods, posters above */}
        {[0, 1, 2].map((s) => {
          const sx = shop.x0 + 1.0 + s * 2.4;
          return (
            <group key={s} position={[sx, 0, backZ + 0.35]}>
              {box([0, 0.9, -0.2], [2.1, 1.8, 0.04], mats.white)}
              {[0.4, 0.95, 1.5].map((y) => box([0, y, 0], [2.1, 0.03, 0.45], mats.white, y))}
              {[-1.03, 1.03].map((x) => box([x, 0.9, 0], [0.04, 1.8, 0.45], mats.white, x))}
            </group>
          );
        })}
        {inst.shelfGoods.map((items, i) => (
          <InstancedMeshes key={i} items={items} geometry={geos.box} material={[mats.giftRed, mats.giftGreen, mats.giftGold][i]} tag={TAG("굿즈 상품", "5 굿즈샵")} />
        ))}
        {A12_CHAR_IDS.slice(0, 3).map((id, i) => (
          <mesh key={id} position={[shop.x0 + 1.0 + i * 2.4, 2.75, backZ + 0.16]} material={mats.chars[id]}>
            <planeGeometry args={[1.2, 1.3]} />
          </mesh>
        ))}
        {/* Cashier counter with a POS */}
        {box([8.95, 0.5, -5.6], [0.7, 1.0, 2.0], mats.white)}
        <mesh position={[9.31, 0.55, -5.6]} rotation={[0, Math.PI / 2, 0]} material={mats.logoWhite}>
          <planeGeometry args={[1.6, 0.4]} />
        </mesh>
        {box([8.95, 1.1, -6.2], [0.3, 0.2, 0.25], mats.black)}
      </group>

      {/* ==================== 4. STAGE + CENTRE LED ==================== */}
      <group {...TAG("메인 무대·중앙 LED", "3 무대")}>
        {box([mid(stage.x0, stage.x1), stage.h / 2, mid(wallZ, stage.z1)], [stageW, stage.h, stage.z1 - wallZ], mats.white)}
        {box([mid(stage.x0, stage.x1), stage.h + 0.005, mid(wallZ, stage.z1)], [stageW - 0.02, 0.01, stage.z1 - wallZ - 0.02], mats.stageTop)}
        {/* Fascia panel seams */}
        {Array.from({ length: Math.floor(stageW / 1.9) }, (_, i) => box([stage.x0 + 1.9 * (i + 1), stage.h / 2, stage.z1 + 0.003], [0.015, stage.h - 0.04, 0.01], mats.seam, i))}
        {/* Centre stair down to the audience floor */}
        {[0, 1, 2].map((i) => {
          const top = stage.h - 0.25 * (i + 1);
          const d = (stair.z1 - stage.z1) / 3;
          return box([mid(stair.x0, stair.x1), top / 2, stage.z1 + d * (i + 0.5)], [stair.x1 - stair.x0, top, d], mats.white, i);
        })}
        {/* LED: 10 m × 2.95 m on the deck, flush with the mural (official render: LED 333 × 98 px on a 1000 px / 30 m wall) */}
        {box([0, stage.h + 1.475, wallZ + 0.03], [10.12, 3.07, 0.06], mats.black)}
        <mesh position={[0, stage.h + 1.475, wallZ + 0.065]} material={mats.led}>
          <planeGeometry args={[10.0, 2.95]} />
        </mesh>
      </group>

      {/* ==================== 5. OVERHEAD TRUSS, CEILING PRINT, LOGO BOX ==================== */}
      <group {...TAG("상부 트러스·천장 일러스트 프린트·로고 라이트박스")}>
        <InstancedMeshes items={inst.trussBars} geometry={geos.box} material={mats.truss} tag={TAG("상부 트러스")} />
        <InstancedMeshes items={inst.cables} geometry={geos.cyl} material={mats.truss} tag={TAG("트러스 와이어")} />
        {/* Seen from below: image top at the truss's back edge, image left to the west, as the render shows it from the aisle */}
        <mesh position={[0, truss.y, mid(truss.z0, truss.z1)]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.ceiling} material={mats.ceiling} {...TAG("천장 캐릭터 프린트")} />
        {/* Black skirts hanging under both ends */}
        {[truss.x0 + 1.0, truss.x1 - 1.0].map((x) => box([x, truss.y - 0.65, truss.z0 + 2.0], [0.06, 1.3, 3.2], mats.truss, x))}
        <group position={[0, truss.y - 0.05, truss.z1 + 0.05]} {...TAG("BROWN DUST II 로고 라이트박스")}>
          {box([0, 0, 0], [4.6, 1.3, 0.45], mats.black)}
          <mesh position={[0, 0, 0.23]} material={mats.logoBox}>
            <planeGeometry args={[4.5, 1.27]} />
          </mesh>
          <mesh position={[0, 0, -0.23]} rotation={[0, Math.PI, 0]} material={mats.logoBox}>
            <planeGeometry args={[4.5, 1.27]} />
          </mesh>
        </group>
      </group>

      {/* ==================== 6. VIP ZONE ==================== */}
      <group {...TAG("VIP 존 (레드 펜스·라운지)", "1 VIP 존")}>
        <InstancedMeshes items={inst.fenceLogo} geometry={geos.box} material={mats.fenceLogo} tag={TAG("VIP 펜스 (로고 프린트)", "1 VIP 존")} />
        <InstancedMeshes items={inst.fenceChibi} geometry={geos.box} material={mats.fenceChibi} tag={TAG("VIP 펜스 (미니 캐릭터 프린트)", "1 VIP 존")} />
        <InstancedMeshes items={inst.fenceCap} geometry={geos.box} material={mats.white} tag={TAG("VIP 펜스 상단 캡", "1 VIP 존")} />
        <InstancedMeshes items={inst.tableTops} geometry={geos.box} material={mats.white} tag={TAG("VIP 롱 테이블", "1 VIP 존")} />
        <InstancedMeshes items={inst.blackLegs} geometry={geos.box} material={mats.black} tag={TAG("테이블·의자 다리", "1 VIP 존")} />
        <InstancedMeshes items={inst.seats} geometry={geos.cyl} material={mats.beige} tag={TAG("VIP 베이지 텁 체어", "1 VIP 존")} />
        <InstancedMeshes items={inst.backs} geometry={geos.tubBack} material={mats.beige} tag={TAG("VIP 베이지 텁 체어", "1 VIP 존")} />
        {/* Drink cabinets against the wall (render: three white 1.6 m units) */}
        <group {...TAG("VIP 음료 캐비닛", "1 VIP 존")}>
          {[0, 1, 2].map((i) => {
            const w = (vipCabinet.x1 - vipCabinet.x0) / 3;
            return box([vipCabinet.x0 + w * (i + 0.5), vipCabinet.h / 2, wallZ + vipCabinet.d / 2], [w - 0.02, vipCabinet.h, vipCabinet.d], mats.white, i);
          })}
          {box([mid(vipCabinet.x0, vipCabinet.x1), 0.95, wallZ + vipCabinet.d + 0.12], [vipCabinet.x1 - vipCabinet.x0, 0.04, 0.3], mats.white)}
          {[-9.9, -8.7].map((x) => box([x, 1.15, wallZ + vipCabinet.d + 0.1], [0.32, 0.36, 0.28], mats.black, x))}
          {[-9.3, -9.1, -8.2, -8.0, -7.8].map((x) => (
            <mesh key={x} position={[x, 1.02, wallZ + vipCabinet.d + 0.15]} scale={[0.08, 0.1, 0.08]} geometry={geos.cyl} material={mats.white} />
          ))}
        </group>
      </group>

      {/* ==================== 7. FRONT: PHOTO FRAME, RECEPTION, PODIUM, QUEUES ==================== */}
      <group position={[photoFrame.x, 0, photoFrame.z]} {...TAG("포토 프레임 (스노우 액자)")}>
        {box([0, photoFrame.h / 2 + 0.05, 0], [photoFrame.w, photoFrame.h, 0.15], mats.white)}
        <mesh position={[0, photoFrame.h / 2 + 0.05, 0.077]} material={mats.photoFrame}>
          <planeGeometry args={[photoFrame.w - 0.04, photoFrame.h - 0.04]} />
        </mesh>
        {box([0, 0.025, -0.1], [photoFrame.w + 0.1, 0.05, 0.6], mats.white)}
      </group>
      <group position={[reception.x, 0, reception.z]} {...TAG("VIP 접수 데스크", "1 VIP 존")}>
        {box([0, 0.52, 0], [0.9, 1.04, 0.6], mats.white)}
        <mesh position={[0, 0.66, 0.302]} material={mats.logoWhite}>
          <planeGeometry args={[0.8, 0.2]} />
        </mesh>
      </group>
      <group {...TAG("전면 4단 포토 단상")}>
        {podium.tiers.map(([w, top], i) => {
          const zFront = podium.z1 - i * 0.2;
          const prev = i === 0 ? 0 : podium.tiers[i - 1][1];
          return box([0, mid(prev, top), mid(podium.z0, zFront)], [w, top - prev, zFront - podium.z0], mats.white, i);
        })}
        <mesh position={[0, mid(podium.tiers[1][1], podium.tiers[2][1]), podium.z1 - 0.4 + 0.003]} material={mats.logoWhite}>
          <planeGeometry args={[1.5, 0.2]} />
        </mesh>
      </group>
      <InstancedMeshes items={inst.posts} geometry={geos.cyl} material={mats.chrome} tag={TAG("줄서기 차단봉")} />
      <InstancedMeshes items={inst.rails} geometry={geos.box} material={mats.chrome} tag={TAG("줄서기 차단봉 레일")} />
      <InstancedMeshes items={inst.barricade} geometry={geos.box} material={mats.steel} tag={TAG("굿즈 대기열 바리케이드", "5 굿즈샵")} />

      {/* ==================== 8. COLUMNS, GOODS DISPLAY ==================== */}
      <group {...TAG("화이트 플루티드 기둥")}>
        {A12.columns.map(([x, z]) => (
          <mesh key={x} position={[x, 0.68, z]} scale={[0.58, 1.36, 0.58]} geometry={geos.cyl} material={mats.white} />
        ))}
        <InstancedMeshes items={inst.slats} geometry={geos.box} material={mats.white} tag={TAG("기둥 플루팅")} />
      </group>
      <group {...TAG("굿즈 디스플레이 카운터 (아크릴 스탠드)", "5 굿즈샵")}>
        {box([mid(displayCounter.x0, displayCounter.x1), 0.5, mid(displayCounter.z0, displayCounter.z1)], [displayCounter.x1 - displayCounter.x0, 1.0, displayCounter.z1 - displayCounter.z0], mats.white)}
        <InstancedMeshes items={inst.acrylic} geometry={geos.box} material={mats.acrylic} tag={TAG("아크릴 스탠드", "5 굿즈샵")} />
        <InstancedMeshes items={inst.redGoods} geometry={geos.box} material={mats.giftRed} tag={TAG("굿즈 샘플", "5 굿즈샵")} />
      </group>

      {/* ==================== 9. MINIGAME (gift toss into chimneys) ==================== */}
      <group {...TAG("미니게임 (선물 골인)", "4 미니게임")}>
        <mesh position={[mid(minigame.x0, minigame.x1), 0.036, mid(minigame.z0, minigame.z1)]} rotation={[-Math.PI / 2, 0, 0]} material={mats.redCarpet}>
          <planeGeometry args={[minigame.x1 - minigame.x0, minigame.z1 - minigame.z0]} />
        </mesh>
        <mesh position={[mid(tossMat.x0, tossMat.x1), 0.037, mid(tossMat.z0, tossMat.z1)]} rotation={[-Math.PI / 2, 0, 0]} material={mats.pinkMat}>
          <planeGeometry args={[tossMat.x1 - tossMat.x0, tossMat.z1 - tossMat.z0]} />
        </mesh>
        <mesh position={[tossMat.x1 + 0.05, 0.038, mid(tossMat.z0, tossMat.z1)]} rotation={[-Math.PI / 2, 0, 0]} material={mats.tape}>
          <planeGeometry args={[0.08, tossMat.z1 - tossMat.z0]} />
        </mesh>
        {/* Wicker basket of gifts to throw */}
        <mesh position={[6.81, 0.22, 2.17]} scale={[0.95, 0.42, 0.7]} geometry={geos.cyl} material={mats.wicker} />
        {A12.chimneys.map(([x, z]) => (
          <group key={`${x},${z}`} position={[x, 0, z]} {...TAG("굴뚝 골대", "4 미니게임")}>
            {box([0, 0.7, 0], [1.0, 1.4, 1.0], mats.brick)}
            {box([0, 1.45, 0], [1.16, 0.14, 1.16], mats.snow)}
            {box([0, 1.48, 0], [0.7, 0.12, 0.7], mats.hole)}
          </group>
        ))}
        {/* Prize showcase on the back edge: white counter, glass case, figures */}
        {box([mid(showcase.x0, showcase.x1), 0.475, mid(showcase.z0, showcase.z1)], [showcase.x1 - showcase.x0, 0.95, showcase.z1 - showcase.z0], mats.white)}
        {box([mid(showcase.x0, showcase.x1), 1.2, mid(showcase.z0, showcase.z1)], [showcase.x1 - showcase.x0 - 0.04, 0.5, showcase.z1 - showcase.z0 - 0.04], mats.glass)}
        {Array.from({ length: 8 }, (_, k) => {
          const x = showcase.x0 + 0.35 + k * 0.42;
          return (
            <group key={k} position={[x, 0.95, mid(showcase.z0, showcase.z1)]}>
              <mesh position={[0, 0.12, 0]} scale={[0.12, 0.24, 0.12]} geometry={geos.cyl} material={k === 6 ? mats.blue : mats.white} />
              <mesh position={[0, 0.3, 0]} scale={[0.12, 0.12, 0.12]} geometry={geos.sphere} material={mats.white} />
            </group>
          );
        })}
        {/* Front-east logo counter */}
        {box([mid(frontCounter.x0, frontCounter.x1), 0.55, mid(frontCounter.z0, frontCounter.z1)], [frontCounter.x1 - frontCounter.x0, 1.1, frontCounter.z1 - frontCounter.z0], mats.white)}
        <mesh position={[mid(frontCounter.x0, frontCounter.x1), 0.6, frontCounter.z1 + 0.003]} material={mats.logoWhite}>
          <planeGeometry args={[2.0, 0.5]} />
        </mesh>
      </group>
      {inst.gifts.map((items, i) => (
        <InstancedMeshes key={i} items={items} geometry={geos.box} material={[mats.giftRed, mats.giftGreen, mats.giftGold][i]} tag={TAG("선물 상자")} />
      ))}

      {/* ==================== 10. AIR BOUNCES ==================== */}
      <A12AirBounces west={A12.bounceWest} east={A12.bounceEast} />
    </group>
  );
};
