import { useEffect, useSyncExternalStore } from "react";
import type { AreaKind, MapData } from "../maps/types";
import { customBoothObstacles, isCustomBooth } from "./customBooths";
import { openDoors } from "./roadInteract";

type Booth = MapData["booths"][number];

export type ViewMode = "drone" | "road";
export type MoveKey = "forward" | "back" | "left" | "right" | "fast";
/**
 * Movement input, written by the keyboard and the touch controls and read by the camera rigs every frame.
 * `stick` is the touch stick's deflection (forward, right), its length at most 1; `run` is the touch run toggle;
 * `jump` is held (Space or the jump button) plus the time of the last press in performance.now() seconds.
 */
export type MoveInput = {
  keys: Set<MoveKey>;
  stick: { f: number; s: number };
  run: boolean;
  jump: { held: boolean; pressedAt: number };
  /**
   * One-click steps from the mouse-only pad (MousePad), still to be applied; the rigs ease them in and zero them.
   * yaw/pitch in radians (positive turns left/up); road: f metres to step forward (negative back); drone: f/s pan as a
   * fraction of the view distance, zoom a log factor (positive zooms in).
   */
  nudge: { yaw: number; pitch: number; f: number; s: number; zoom: number };
};
export const newMoveInput = (): MoveInput => ({
  keys: new Set(),
  stick: { f: 0, s: 0 },
  run: false,
  jump: { held: false, pressedAt: -Infinity },
  nudge: { yaw: 0, pitch: 0, f: 0, s: 0, zoom: 0 },
});

/**
 * Mouse-only mode, for a pointer with no keyboard (eye-tracking mouse, head mouse, switch-driven click): the pointer is
 * never captured (there is no Esc to free it), a click acts on what is under the pointer, and on-screen buttons stand
 * in for WASD and the wheel. Remembered across visits.
 */
const MOUSE_ONLY_KEY = "boken.mouseOnly";
let mouseOnly = (() => {
  try {
    return localStorage.getItem(MOUSE_ONLY_KEY) === "1";
  } catch {
    return false;
  }
})();
const mouseOnlySubs = new Set<() => void>();
export const getMouseOnly = () => mouseOnly;
export const setMouseOnly = (v: boolean) => {
  if (v === mouseOnly) return;
  mouseOnly = v;
  try {
    if (v) localStorage.setItem(MOUSE_ONLY_KEY, "1");
    else localStorage.removeItem(MOUSE_ONLY_KEY);
  } catch {
    // Private mode: it lasts for this visit.
  }
  mouseOnlySubs.forEach((f) => f());
};
/** How far (CSS px) a mouse press may stray and still count as a click on the 3D map: gaze and head pointers jitter. */
export const clickSlopPx = () => (mouseOnly ? 32 : 4);
export const useMouseOnly = () =>
  useSyncExternalStore(
    (f) => (mouseOnlySubs.add(f), () => void mouseOnlySubs.delete(f)),
    () => mouseOnly,
  );
/** Floor point (world x/z, meters) and heading; yaw 0 faces -z (map north), positive turns left. */
export type Pose = { x: number; z: number; yaw: number };
/** Axis-aligned floor rectangle in world meters. */
export type Rect = { x0: number; z0: number; x1: number; z1: number };
/** Wall run from (ax, az) to (bx, bz) in world meters, `r` = half its thickness. `idx` = structure.walls index; an open door's wall is skipped. */
export type Wall = { ax: number; az: number; bx: number; bz: number; r: number; idx?: number };
/** Everything the walker cannot enter, plus the booth footprints (open, walkable) that `rectAt` still finds. */
export type Obstacles = { rects: Rect[]; walls: Wall[]; fixed?: FixedGrid; booths: Rect[] };
/** Interior fixtures (columns, service-band walls, lifts) bucketed into square cells so a step only tests its own cell. */
export type FixedGrid = { cells: Map<number, { rects: Rect[]; walls: Wall[] }> };

const CELL_M = 5;
const INNER_WALL_R = 0.05;
const cellKey = (cx: number, cz: number) => cx * 100003 + cz;

const buildFixedGrid = (details: NonNullable<NonNullable<MapData["structure"]>["details"]>, m: number): FixedGrid => {
  const cells: FixedGrid["cells"] = new Map();
  // Registered in every cell the shape grown by the walker's reach touches, so a lookup needs one cell.
  const put = (x0: number, z0: number, x1: number, z1: number, add: (c: { rects: Rect[]; walls: Wall[] }) => void) => {
    const g = WALKER_R + 0.1;
    for (let cx = Math.floor((x0 - g) / CELL_M); cx <= Math.floor((x1 + g) / CELL_M); cx++) {
      for (let cz = Math.floor((z0 - g) / CELL_M); cz <= Math.floor((z1 + g) / CELL_M); cz++) {
        let c = cells.get(cellKey(cx, cz));
        if (!c) cells.set(cellKey(cx, cz), (c = { rects: [], walls: [] }));
        add(c);
      }
    }
  };
  const addWall = (w: Wall) =>
    put(Math.min(w.ax, w.bx) - w.r, Math.min(w.az, w.bz) - w.r, Math.max(w.ax, w.bx) + w.r, Math.max(w.az, w.bz) + w.r, (c) => c.walls.push(w));
  const addRect = (r: Rect) => put(r.x0, r.z0, r.x1, r.z1, (c) => c.rects.push(r));
  const boxRect = (b: number[]) => rectOf({ x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] }, m);
  for (const c of details.columns) {
    const r = boxRect(c.r);
    if (c.round) {
      // A round column is a zero-length wall as thick as its radius.
      addWall({ ax: (r.x0 + r.x1) / 2, az: (r.z0 + r.z1) / 2, bx: (r.x0 + r.x1) / 2, bz: (r.z0 + r.z1) / 2, r: (r.x1 - r.x0) / 2 });
    } else addRect(r);
  }
  for (const w of details.innerWalls) {
    addWall({ ax: w.a[0] * m, az: w.a[1] * m, bx: w.b[0] * m, bz: w.b[1] * m, r: INNER_WALL_R });
  }
  for (const e of details.elevators) addRect(boxRect(e));
  return { cells };
};

const fixedAt = ({ fixed }: Obstacles, x: number, z: number) => fixed?.cells.get(cellKey(Math.floor(x / CELL_M), Math.floor(z / CELL_M)));

export const WALKER_R = 0.35;
/** Road-view booth frame post: square section (m), standing inside each booth corner, outer faces flush with the plan rect. */
export const POST_M = 0.08;

/** Centres of a booth's four corner posts in world x/z. */
export const boothPosts = (r: Rect): [number, number][] => {
  const i = POST_M / 2;
  return [
    [r.x0 + i, r.z0 + i],
    [r.x1 - i, r.z0 + i],
    [r.x1 - i, r.z1 - i],
    [r.x0 + i, r.z1 - i],
  ];
};

/** Keyboard WASD/arrows/Shift into `input`; keys typed into a text field stay text. */
export const useMoveKeys = (input: MoveInput) => {
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const key = KEY_MAP[e.code];
      if (!key || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      input.keys.add(key);
      if (key !== "fast") e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => {
      const key = KEY_MAP[e.code];
      if (key) input.keys.delete(key);
    };
    // A key released while the window is unfocused never sends keyup; drop everything instead of walking forever.
    const clear = () => input.keys.clear();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, [input]);
};

export const isTypingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null);

/** Forward/strafe axes from the held keys plus the touch stick, scaled down to length 1 (a diagonal is no faster). */
export const moveAxes = (input: MoveInput) => {
  const k = input.keys;
  const f = (k.has("forward") ? 1 : 0) - (k.has("back") ? 1 : 0) + input.stick.f;
  const s = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0) + input.stick.s;
  const len = Math.hypot(f, s);
  return len > 1 ? { f: f / len, s: s / len } : { f, s };
};

/** Shift held or the touch run button on. */
export const isRunning = (input: MoveInput) => input.run || input.keys.has("fast");

/**
 * Booth corner posts, raised areas you cannot walk onto (seating and photo zones stay walkable) and the hall walls.
 * A booth is an open frame: only its posts block (each a zero-length wall as thick as its half-diagonal), so the walker
 * enters between them. Wall runs already stop at entrances, docks and doors, so those stay open; movable partitions
 * are floor seams, not walls.
 */
/** User: openings[54], openings[55] on the hall-1 end wall are cargo entrances with the roll shutter down (closed, solid); openings[56..59] are hall doors (a left click on the aimed door toggles them).
 * Building draws them; here they block the walker. A hall door's id in openDoors is HALL_DOOR_IDX_BASE + opening index (past every wall index). */
// User: Hall 5's end wall is the mirror of Hall 1's: openings[23], openings[24] are shuttered cargo entrances, openings[14..22] hall doors.
export const SHUTTER_OPENINGS = new Set([54, 55, 23, 24]);
export const HALL_DOOR_OPENINGS = new Set([56, 57, 58, 59, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
export const HALL_DOOR_IDX_BASE = 100000;

export const obstaclesOf = (data: MapData, booths: Booth[]): Obstacles => {
  const m = data.metersPerPx;
  const boothRects = booths.map((b) => rectOf(b, m));
  const postR = POST_M * Math.SQRT1_2;
  const customObs = booths.filter((b) => isCustomBooth(data, b.code)).map((b) => customBoothObstacles(data, b, m));
  return {
    rects: [
      ...data.areas.filter((a) => SOLID_AREAS.has(a.kind)).map((o) => rectOf(o, m)),
      ...customObs.flatMap((o) => o.rects),
    ],
    walls: [
      ...(data.structure?.walls ?? []).map((w, idx) => ({
        idx,
        ax: w.a[0] * m,
        az: w.a[1] * m,
        bx: w.b[0] * m,
        bz: w.b[1] * m,
        r: w.thicknessM / 2,
      })),
      ...(data.structure?.openings ?? []).flatMap((o, oi) =>
        SHUTTER_OPENINGS.has(oi) || HALL_DOOR_OPENINGS.has(oi)
          ? [{ idx: HALL_DOOR_OPENINGS.has(oi) ? HALL_DOOR_IDX_BASE + oi : undefined, ax: o.a[0] * m, az: o.a[1] * m, bx: o.b[0] * m, bz: o.b[1] * m, r: 0.2 }]
          : [],
      ),
      ...booths.flatMap((b, i) =>
        isCustomBooth(data, b.code) ? [] : boothPosts(boothRects[i]).map(([x, z]) => ({ ax: x, az: z, bx: x, bz: z, r: postR })),
      ),
      ...customObs.flatMap((o) => o.walls),
    ],
    fixed: data.structure?.details ? buildFixedGrid(data.structure.details, m) : undefined,
    booths: boothRects,
  };
};

/** Source-px box to world rect. */
export const rectOf = (o: { x: number; y: number; w: number; h: number }, m: number): Rect => ({
  x0: o.x * m,
  z0: o.y * m,
  x1: (o.x + o.w) * m,
  z1: (o.y + o.h) * m,
});

/**
 * Pushes the walker circle out of every rect and back onto the floor, in place.
 * Run after each step: pushing out along the contact normal makes walls slide instead of stick.
 */
export const collide = (p: { x: number; z: number }, obs: Obstacles, W: number, D: number) => {
  for (let pass = 0; pass < 3; pass++) {
    pushOut(p, obs.rects, obs.walls);
    const near = fixedAt(obs, p.x, p.z);
    if (near) pushOut(p, near.rects, near.walls);
  }
  p.x = clamp(p.x, WALKER_R, W - WALKER_R);
  p.z = clamp(p.z, WALKER_R, D - WALKER_R);
};

const pushOut = (p: { x: number; z: number }, rects: Rect[], walls: Wall[]) => {
  {
    for (const w of walls) {
      if (w.idx !== undefined && openDoors.has(w.idx)) continue;
      const vx = w.bx - w.ax;
      const vz = w.bz - w.az;
      const t = clamp(((p.x - w.ax) * vx + (p.z - w.az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
      const dx = p.x - (w.ax + vx * t);
      const dz = p.z - (w.az + vz * t);
      const reach = WALKER_R + w.r;
      const d = Math.hypot(dx, dz);
      if (d >= reach) continue;
      if (d > 1e-6) {
        p.x += (dx / d) * (reach - d);
        p.z += (dz / d) * (reach - d);
      } else {
        // Exactly on the wall line: step off along its normal.
        const len = Math.hypot(vx, vz) || 1;
        p.x += (-vz / len) * reach;
        p.z += (vx / len) * reach;
      }
    }
    for (const r of rects) {
      const dx = p.x - clamp(p.x, r.x0, r.x1);
      const dz = p.z - clamp(p.z, r.z0, r.z1);
      const d2 = dx * dx + dz * dz;
      if (d2 >= WALKER_R * WALKER_R) continue;
      if (d2 > 1e-12) {
        const k = (WALKER_R - Math.sqrt(d2)) / Math.sqrt(d2);
        p.x += dx * k;
        p.z += dz * k;
      } else {
        // Centre inside the rect: leave through the nearest side.
        const exits = [
          { d: p.x - r.x0 + WALKER_R, x: -1, z: 0 },
          { d: r.x1 - p.x + WALKER_R, x: 1, z: 0 },
          { d: p.z - r.z0 + WALKER_R, x: 0, z: -1 },
          { d: r.z1 - p.z + WALKER_R, x: 0, z: 1 },
        ].sort((a, b) => a.d - b.d)[0];
        p.x += exits.x * exits.d;
        p.z += exits.z * exits.d;
      }
    }
  }
};

/** Nearest point to (x, z) where the walker fits, searching outward in rings. */
export const freeSpotNear = (x: number, z: number, obs: Obstacles, W: number, D: number) => {
  if (isFree(x, z, obs, W, D)) return { x, z };
  for (let ring = 0.5; ring <= 60; ring += 0.5) {
    const n = Math.max(8, Math.ceil((2 * Math.PI * ring) / 0.5));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      const px = x + Math.cos(a) * ring;
      const pz = z + Math.sin(a) * ring;
      if (isFree(px, pz, obs, W, D)) return { x: px, z: pz };
    }
  }
  return { x: clamp(x, WALKER_R, W - WALKER_R), z: clamp(z, WALKER_R, D - WALKER_R) };
};

/**
 * A free spot facing `target` from its side nearest `from`, far enough back to take in that side.
 * Falls back to the nearest free spot around the target.
 */
export const spotFacing = (target: Rect, from: { x: number; z: number }, obs: Obstacles, W: number, D: number): Pose => {
  const cx = (target.x0 + target.x1) / 2;
  const cz = (target.z0 + target.z1) / 2;
  const sides = [
    { x: cx, z: target.z1, len: target.x1 - target.x0, nx: 0, nz: 1 },
    { x: cx, z: target.z0, len: target.x1 - target.x0, nx: 0, nz: -1 },
    { x: target.x0, z: cz, len: target.z1 - target.z0, nx: -1, nz: 0 },
    { x: target.x1, z: cz, len: target.z1 - target.z0, nx: 1, nz: 0 },
  ].sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
  const face = (x: number, z: number): Pose => ({ x, z, yaw: Math.atan2(-(cx - x), -(cz - z)) });
  // Comfortable spots first (whole face in view, a clear walk to it), then any spot on any side, then anywhere near.
  for (const minGap of [VIEW_GAP, 1.5]) {
    for (const s of sides) {
      const far = clamp(s.len * 0.5, minGap, 15);
      for (const gap of [far, (far + minGap) / 2, minGap]) {
        const x = s.x + s.nx * gap;
        const z = s.z + s.nz * gap;
        if (isFree(x, z, obs, W, D) && clearWalk(x, z, s.nx, s.nz, gap, obs, W, D)) return face(x, z);
      }
    }
  }
  const p = freeSpotNear(cx, target.z1 + VIEW_GAP, obs, W, D);
  return face(p.x, p.z);
};

/**
 * Distance from a booth face at which its whole wall (floor to the 3 m top, eye at 1.6 m) fits in a
 * 60deg vertical view: 1.6 / tan(30deg) ~ 2.8 m.
 */
const VIEW_GAP = 2.8;

/** The walker could walk straight from (x, z) back along -(nx, nz) to the face: nothing stands in between. */
const clearWalk = (x: number, z: number, nx: number, nz: number, gap: number, obs: Obstacles, W: number, D: number) => {
  for (let d = 0.5; d < gap - WALKER_R; d += 0.5) {
    if (!isFree(x - nx * d, z - nz * d, obs, W, D)) return false;
  }
  return true;
};

/** The obstacle or booth rect containing (x, z), if any. */
export const rectAt = (x: number, z: number, { rects, booths }: Obstacles) =>
  [...rects, ...booths].find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);

const isFree = (x: number, z: number, obs: Obstacles, W: number, D: number) => {
  const { rects, walls } = obs;
  const near = fixedAt(obs, x, z);
  return (
  x >= WALKER_R &&
  z >= WALKER_R &&
  x <= W - WALKER_R &&
  z <= D - WALKER_R &&
  rects.every((r) => Math.hypot(x - clamp(x, r.x0, r.x1), z - clamp(z, r.z0, r.z1)) >= WALKER_R) &&
  walls.every((w) => (w.idx !== undefined && openDoors.has(w.idx)) || segDist(x, z, w) >= WALKER_R + w.r) &&
  (near?.rects.every((r) => Math.hypot(x - clamp(x, r.x0, r.x1), z - clamp(z, r.z0, r.z1)) >= WALKER_R) ?? true) &&
  (near?.walls.every((w) => segDist(x, z, w) >= WALKER_R + w.r) ?? true)
  );
};

/** Farthest a click-teleport reaches when the view never meets the floor (looking level or up). */
const TELEPORT_MAX_M = 60;
const TELEPORT_STEP_M = 0.1;

/**
 * Click-to-teleport target: the floor point the view ray meets (eye at `eyeH`), reached by marching from the walker
 * along the view heading and stopping at the last spot the walker fits, so a wall, column or closed door in between
 * lands you just in front of it instead of past it. Null when the very first step is blocked.
 */
export const lookFloorSpot = (p: { x: number; z: number }, yaw: number, pitch: number, eyeH: number, obs: Obstacles, W: number, D: number) => {
  const reach = pitch < 0 ? Math.min(TELEPORT_MAX_M, eyeH / Math.tan(-pitch)) : TELEPORT_MAX_M;
  const d = freeRun(p, yaw, reach, obs, W, D);
  return d > 0 ? { x: p.x - Math.sin(yaw) * d, z: p.z - Math.cos(yaw) * d } : null;
};

/** How far (m, in TELEPORT_STEP_M steps) the walker fits along heading `yaw` before something blocks it, up to `reach`. */
export const freeRun = (p: { x: number; z: number }, yaw: number, reach: number, obs: Obstacles, W: number, D: number) => {
  const dx = -Math.sin(yaw);
  const dz = -Math.cos(yaw);
  let last = 0;
  for (let d = TELEPORT_STEP_M; d <= reach; d += TELEPORT_STEP_M) {
    if (!isFree(p.x + dx * d, p.z + dz * d, obs, W, D)) break;
    last = d;
  }
  return last;
};

/**
 * Index into `obs.booths` of the booth the view ray (eye at `eyeH`) meets first, as a `boothH`-tall box, before the
 * floor; null when none, or when a wall stops the walker well short of it (the booth is behind that wall).
 */
export const lookBooth = (p: { x: number; z: number }, yaw: number, pitch: number, eyeH: number, boothH: number, obs: Obstacles, W: number, D: number) => {
  const c = Math.cos(pitch);
  const dir = [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
  const o = [p.x, eyeH, p.z];
  let tMax = pitch < 0 ? eyeH / -dir[1] : Infinity;
  let best: number | null = null;
  obs.booths.forEach((r, i) => {
    const lo = [r.x0, 0, r.z0];
    const hi = [r.x1, boothH, r.z1];
    let t0 = 0;
    let t1 = tMax;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(dir[k]) < 1e-9) {
        if (o[k] < lo[k] || o[k] > hi[k]) return;
        continue;
      }
      const a = (lo[k] - o[k]) / dir[k];
      const b = (hi[k] - o[k]) / dir[k];
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
      if (t0 > t1) return;
    }
    tMax = t0;
    best = i;
  });
  if (best === null) return null;
  // Occlusion: the walker must get to within LOOK_BOOTH_SLACK_M of the booth's face (its own corner posts block a bit early).
  const flat = tMax * c;
  return freeRun(p, yaw, flat, obs, W, D) >= flat - LOOK_BOOTH_SLACK_M ? best : null;
};
const LOOK_BOOTH_SLACK_M = 1;

const segDist = (x: number, z: number, w: Wall) => {
  const vx = w.bx - w.ax;
  const vz = w.bz - w.az;
  const t = clamp(((x - w.ax) * vx + (z - w.az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  return Math.hypot(x - (w.ax + vx * t), z - (w.az + vz * t));
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const SOLID_AREAS = new Set<AreaKind>(["stage", "facility"]);

const KEY_MAP: Record<string, MoveKey> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ShiftLeft: "fast",
  ShiftRight: "fast",
};
