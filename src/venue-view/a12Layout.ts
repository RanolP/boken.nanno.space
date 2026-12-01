import type { MapData } from "../maps/types";
import type { Rect, Wall } from "./walk";

type Booth = MapData["booths"][number];

/**
 * Shared plan of A12 (브라운더스트2 크리스마스 타운, 30.1 m × 17.6 m island in Hall 1), in metres from the booth centre.
 * Measured off the official 크리스마스 타운맵 (zones 1–6, ~46 px/m), with heights and front details from the official
 * front 3D render (back wall 5 m, 1 m stage, 4-tier photo podium):
 *   +x = east (4 미니게임, 5 굿즈샵), -x = west (1 VIP 존, 2 시크릿 룸)
 *   +z = south (open front: photo podium, 6 에어바운스 at both corners), -z = north (back mass)
 */
export const A12 = {
  /** Front face of the back mass (the mural wall, flush with the stage LED), the mass's north face, its height. */
  wallZ: -3.8,
  backZ: -8.8,
  wallH: 5.0,
  /** 2 시크릿 룸 x range; its door opens on the west aisle near the back corner (the render's mural has no door). */
  secret: { x0: -15.06, x1: -6.8 },
  secretDoor: { z0: -8.1, z1: -6.9 },
  /** 5 굿즈샵 x range (walk-in, door at the queue lane), and its stock room behind the divider. */
  shop: { x0: 5.35, x1: 12.7 },
  shopDoor: { x0: 5.55, x1: 6.75 },
  /** 3 무대: 1 m deck along the wall, centre stair down to the audience floor. */
  stage: { x0: -6.4, x1: 5.1, z1: -1.8, h: 1.0 },
  stair: { x0: -1.3, x1: 1.1, z1: -0.5 },
  /** 1 VIP 존: west, east and front fence lines, the front-west notch kept for the air bounce, the gate. */
  vip: { west: -15.0, east: -5.7, back: -1.8, front: 7.0, notchX: -10.8, notchZ: 5.0, gate: { x0: -7.4, x1: -5.7 } },
  /** VIP long tables (centre x, centre z), 3.2 m × 0.7 m, tub chairs on both long sides. */
  vipTables: [
    [-13.1, 0.05],
    [-13.1, 1.9],
    [-13.1, 3.6],
    [-7.5, -0.55],
    [-7.5, 1.15],
    [-7.5, 2.85],
    [-7.5, 4.55],
  ] as [number, number][],
  /** VIP drink cabinets against the wall. */
  vipCabinet: { x0: -10.4, x1: -6.9, d: 0.55, h: 1.6 },
  /** 6 에어바운스: 윾돌이 (west) and 유스티아 (east) on square plinths at the front corners. */
  bounceWest: [-13.7, 7.25] as [number, number],
  bounceEast: [13.48, 7.35] as [number, number],
  /** Front-centre 4-tier photo podium (width, top height); every tier runs back to z0, fronts step back 0.2 m each. */
  podium: { z0: 7.0, z1: 8.65, tiers: [[3.67, 0.24], [3.08, 0.44], [2.47, 0.66], [1.9, 0.97]] as [number, number][] },
  /** Free-standing snow photo frame, reception cube, front-east logo counter. */
  photoFrame: { x: -9.75, z: 7.95, w: 2.5, h: 2.45 },
  reception: { x: -6.45, z: 8.25 },
  frontCounter: { x0: 5.2, x1: 8.9, z0: 8.0, z1: 8.7 },
  /** Fluted white columns either side of the stage. */
  columns: [
    [-6.3, -1.3],
    [7.25, -3.35],
  ] as [number, number][],
  /** Goods display counter (acrylic stands) against the wall right of the column. */
  displayCounter: { x0: 7.8, x1: 10.4, z0: -3.8, z1: -3.25 },
  /** 4 미니게임: red carpet, pink toss mat, prize showcase on its back edge, chimney goals. */
  minigame: { x0: 4.9, x1: 15.0, z0: 0.95, z1: 5.9 },
  tossMat: { x0: 6.1, x1: 7.9, z0: 1.6, z1: 4.85 },
  showcase: { x0: 9.5, x1: 13.1, z0: 0.85, z1: 1.35 },
  chimneys: [
    [10.2, 3.0],
    [12.0, 4.5],
    [13.5, 2.7],
  ] as [number, number][],
} as const;

/** Rope stanchion lines (start x, start z, end x, end z): stage front, audience front row, minigame front. */
export const A12_STANCHION_LINES: [number, number, number, number][] = [
  [-5.5, -1.3, -1.6, -1.3],
  [1.4, -1.3, 4.9, -1.3],
  [-4.4, 6.3, -2.1, 6.3],
  [2.1, 6.3, 4.8, 6.3],
  [5.4, 6.3, 11.8, 6.3],
];

/** Crowd-control barricade lines: the goods queue lane from the open floor to the shop door. */
export const A12_BARRICADE_LINES: [number, number, number, number][] = [
  [5.42, -3.7, 5.42, 0.3],
  [6.88, -3.1, 6.88, 0.3],
];

/** World-space collision shapes for A12 (BROWNDUST2). */
export const a12Obstacles = (booth: Booth, m: number): { rects: Rect[]; walls: Wall[] } => {
  const cx = (booth.x + booth.w / 2) * m;
  const cz = (booth.y + booth.h / 2) * m;
  const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0: cx + x0, z0: cz + z0, x1: cx + x1, z1: cz + z1 });
  const wall = (ax: number, az: number, bx: number, bz: number, r = 0.12): Wall => ({ ax: cx + ax, az: cz + az, bx: cx + bx, bz: cz + bz, r });
  const { wallZ, backZ, secret, secretDoor, shop, shopDoor, stage, stair, vip, vipCabinet, podium, photoFrame, reception, frontCounter } = A12;
  const sq = ([x, z]: readonly [number, number], r: number) => rect(x - r, z - r, x + r, z + r);

  const rects: Rect[] = [
    // Backstage behind the LED, and the shop's stock room
    rect(secret.x1, backZ, shop.x0, wallZ),
    rect(shop.x1, backZ, 15.06, wallZ),
    // Shop fittings: cashier counter, back shelves
    rect(8.6, -6.6, 9.3, -4.6),
    rect(shop.x0 + 0.2, backZ, shop.x1 - 0.2, backZ + 0.65),
    // Stage deck and its stair
    rect(stage.x0, wallZ, stage.x1, stage.z1),
    rect(stair.x0, stage.z1, stair.x1, stair.z1),
    // VIP lounge: tables with chairs, drink cabinets
    ...A12.vipTables.map(([x, z]) => rect(x - 1.7, z - 0.8, x + 1.7, z + 0.8)),
    rect(vipCabinet.x0, wallZ, vipCabinet.x1, wallZ + vipCabinet.d),
    // Front: photo frame, reception cube, podium, air bounces, logo counter
    rect(photoFrame.x - photoFrame.w / 2, photoFrame.z - 0.3, photoFrame.x + photoFrame.w / 2, photoFrame.z + 0.3),
    sq([reception.x, reception.z], 0.5),
    rect(-podium.tiers[0][0] / 2, podium.z0, podium.tiers[0][0] / 2, podium.z1),
    sq(A12.bounceWest, 1.3),
    sq(A12.bounceEast, 1.3),
    rect(frontCounter.x0, frontCounter.z0, frontCounter.x1, frontCounter.z1),
    // Columns, display counter, minigame showcase, chimney goals
    ...A12.columns.map((c) => sq(c, 0.35)),
    rect(A12.displayCounter.x0, A12.displayCounter.z0, A12.displayCounter.x1, A12.displayCounter.z1),
    rect(A12.showcase.x0, A12.showcase.z0, A12.showcase.x1, A12.showcase.z1),
    ...A12.chimneys.map((c) => sq(c, 0.55)),
  ];

  const walls: Wall[] = [
    // 2 시크릿 룸 shell, door on the west aisle
    wall(secret.x0, backZ, secret.x0, secretDoor.z0),
    wall(secret.x0, secretDoor.z1, secret.x0, wallZ),
    wall(secret.x0, backZ, secret.x1, backZ),
    wall(secret.x1, backZ, secret.x1, wallZ),
    wall(secret.x0, wallZ, secret.x1, wallZ),
    // 5 굿즈샵 shell: front wall either side of the door, back, stock divider
    wall(shop.x0, wallZ, shopDoor.x0, wallZ),
    wall(shopDoor.x1, wallZ, shop.x1, wallZ),
    wall(shop.x0, backZ, shop.x1, backZ),
    wall(shop.x0, backZ, shop.x0, wallZ),
    wall(shop.x1, backZ, shop.x1, wallZ),
    // 1 VIP 존 fence (west, front notch, front up to the gate, east)
    wall(vip.west, wallZ, vip.west, vip.notchZ, 0.1),
    wall(vip.west, vip.notchZ, vip.notchX, vip.notchZ, 0.1),
    wall(vip.notchX, vip.notchZ, vip.notchX, vip.front, 0.1),
    wall(vip.notchX, vip.front, vip.gate.x0, vip.front, 0.1),
    wall(vip.east, vip.back, vip.east, vip.front, 0.1),
    // Stanchion and barricade lines
    ...A12_STANCHION_LINES.map(([ax, az, bx, bz]) => wall(ax, az, bx, bz, 0.06)),
    ...A12_BARRICADE_LINES.map(([ax, az, bx, bz]) => wall(ax, az, bx, bz, 0.1)),
  ];

  return { rects, walls };
};
