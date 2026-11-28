/**
 * Canvas bakes shared by the app and `npm run bake` (scripts/bake.mjs): the road-view wall face, the drone-view floor
 * atlas and the booth logo sheet. Kept free of three/DOM imports so the script can run it in Node with
 * @napi-rs/canvas; the app loads the script's output from /maps/<id>/baked/ instead of drawing it at load.
 */
import type { AreaKind, MapData } from "../maps/types";
import type { Structure } from "../maps/structure";
import { inkOn, type Ink } from "./contrast.ts";

/** Anything with a 2D context: an HTMLCanvasElement in the app, an @napi-rs/canvas Canvas in the bake script. */
export type Canvas2D = { width: number; height: number; getContext(type: "2d"): CanvasRenderingContext2D | null };
export type MakeCanvas = (w: number, h: number) => Canvas2D;
/** An image a bake draws: an HTMLImageElement or canvas in the app, an @napi-rs/canvas Image in the script. */
export type Img = CanvasImageSource;

/** Where `npm run bake` writes a map's outputs (under public/), and their file names. */
export const bakedDir = (mapId: string) => `/maps/${mapId}/baked/`;
export const BAKED = { wall: "wall.ktx2", wallCorner: "wall-corner.ktx2", floor: "floor.ktx2", logos: "logos.webp", logoRects: "logos.json" } as const;

export const fontUrl = "/fonts/boken-labels.woff";
export const FONT = "boken-labels";

/* ---------------------------------------------------------------- atlas ---------------------------------------------------------------- */

const ATLAS_W = 4096;
/** Texels of the tile's own background drawn around it, so mip levels do not bleed a neighbour in. */
const GUTTER = 6;

/** One atlas tile: size in texels, background drawn under it and into its gutter (null: transparent), and its content. */
export type Tile = {
  w: number;
  h: number;
  bg: string | null;
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
};
/** Atlas uv of the point (fx, fy) in tile i, fx/fy 0..1 from the tile's top-left. */
export type UvOf = (fx: number, fy: number) => [number, number];
export type AtlasPack = ReturnType<typeof packAtlas>;

/**
 * Shelf-packs tiles into an ATLAS_W wide sheet. Tiles are made at `density` texels per meter, lowered until the sheet is
 * at most `maxH` tall. Pure layout: the same tiles pack the same way in the app and in the bake script.
 */
export const packAtlas = (density: number, make: (dens: number) => Tile[], maxH = ATLAS_W) => {
  for (let dens = density; ; dens *= 0.85) {
    const tiles = make(dens).map((t) => ({ ...t, w: Math.max(1, Math.ceil(t.w)), h: Math.max(1, Math.ceil(t.h)) }));
    const order = tiles.map((_, i) => i).sort((a, b) => tiles[b].h - tiles[a].h);
    const at: { x: number; y: number }[] = [];
    let x = 0;
    let y = 0;
    let row = 0;
    for (const i of order) {
      const w = tiles[i].w + 2 * GUTTER;
      const h = tiles[i].h + 2 * GUTTER;
      if (x + w > ATLAS_W) {
        y += row;
        x = 0;
        row = 0;
      }
      at[i] = { x: x + GUTTER, y: y + GUTTER };
      x += w;
      row = Math.max(row, h);
    }
    const H = y + row;
    if (H > maxH && dens > 4) continue;
    const width = ATLAS_W;
    const height = Math.ceil(H / 4) * 4;
    const uv =
      (i: number): UvOf =>
      (fx, fy) => [(at[i].x + fx * tiles[i].w) / width, 1 - (at[i].y + fy * tiles[i].h) / height];
    return { tiles, at, dens, width, height, uv };
  }
};

/** Draws every tile of `pack` into a canvas of the pack's size. */
export const drawAtlas = (makeCanvas: MakeCanvas, pack: AtlasPack) => {
  const canvas = makeCanvas(pack.width, pack.height);
  const ctx = canvas.getContext("2d")!;
  pack.tiles.forEach((t, i) => {
    const p = pack.at[i];
    if (t.bg) {
      ctx.fillStyle = t.bg;
      ctx.fillRect(p.x - GUTTER, p.y - GUTTER, t.w + 2 * GUTTER, t.h + 2 * GUTTER);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, t.w, t.h);
    ctx.clip();
    t.draw(ctx, p.x, p.y, t.w, t.h);
    ctx.restore();
  });
  return canvas;
};

/* ---------------------------------------------------------------- areas ---------------------------------------------------------------- */

type Area = MapData["areas"][number];

export const AREA_STYLE: Record<AreaKind, { h: number; color: string }> = {
  stage: { h: 0.8, color: "#c9a0ff" },
  seating: { h: 0.3, color: "#9fb4c7" },
  facility: { h: 0.3, color: "#b8b8b8" },
  "photo-zone": { h: 0.3, color: "#f3a6c8" },
  "hall-label": { h: 0, color: "#8a8f98" },
  // Printed on the floor: drawn into the floor mesh, no box, and walk.ts lets you walk over it.
  "floor-marking": { h: 0, color: "#ffffff" },
};

/** Floor colour, the surface under hall labels and floor markings. */
export const FLOOR = "#ffffff";

/**
 * Label centred at (cx, cy) on a canvas at k texels per source px (m meters each). Tall narrow areas (locker, makeup room) read along
 * their long side, turned 90deg counter-clockwise seen from above.
 */
export const drawAreaLabel = (ctx: CanvasRenderingContext2D, a: Area, ink: Ink, cx: number, cy: number, k: number, m: number) => {
  const vertical = a.h > a.w * 1.4;
  const lw = vertical ? a.h : a.w;
  const ls = vertical ? a.w : a.h;
  // The size rule the 3D text used, in source px: at least 0.8 m, at most 6 m.
  const size = Math.max(0.8 / m, Math.min(ls * 0.6, (lw / Math.max(a.label.length, 1)) * 1.4, 6 / m)) * k;
  ctx.save();
  ctx.translate(cx, cy);
  if (vertical) ctx.rotate(-Math.PI / 2);
  ctx.font = `${size}px "${FONT}"`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  if (ink.outline) {
    // The halo rim is 0.06 em outside each glyph edge; a centred stroke needs twice that width.
    ctx.strokeStyle = ink.outline;
    ctx.lineWidth = size * 0.12;
    ctx.strokeText(a.label, 0, 0, lw * k);
  }
  ctx.fillStyle = ink.color;
  ctx.fillText(a.label, 0, 0, lw * k);
  ctx.restore();
};

/**
 * Index of the area each marker lies on: the highest raised area whose box contains the marker centre, or -1 when it
 * lies on the floor (no area, or only height-0 areas such as hall labels and floor markings).
 */
export const markerOwners = (data: MapData) =>
  (data.markers ?? []).map((mk) => {
    const cx = mk.x + mk.w / 2;
    const cy = mk.y + mk.h / 2;
    let best = -1;
    let top = 0;
    data.areas.forEach((a, i) => {
      const h = AREA_STYLE[a.kind].h;
      if (h > top && cx >= a.x && cx <= a.x + a.w && cy >= a.y && cy <= a.y + a.h) {
        best = i;
        top = h;
      }
    });
    return best;
  });

/* ---------------------------------------------------------------- floor ---------------------------------------------------------------- */

/** One rectangle drawn into the floor, in source px: a plan image, or a height-0 area's fill and label. */
export type Decal = { x: number; y: number; w: number; h: number; draw: (ctx: CanvasRenderingContext2D, x: number, y: number, k: number) => void };

/**
 * Every floor-level mark of the plan: height-0 areas (fill and label) and the plan images that lie on no raised area.
 * `image` resolves a marker's icon path; a decal whose image it does not return draws nothing (its rect still counts,
 * so the floor layout is the same whether or not the images are at hand).
 */
export const floorDecals = (data: MapData, image: (url: string) => Img | undefined): Decal[] => {
  const m = data.metersPerPx;
  const owner = markerOwners(data);
  const out: Decal[] = [];
  for (const a of data.areas) {
    if (AREA_STYLE[a.kind].h > 0) continue;
    const fill = a.color;
    const label = a.label !== "";
    if (!fill && !label) continue;
    out.push({
      x: a.x,
      y: a.y,
      w: a.w,
      h: a.h,
      draw: (ctx, x, y, k) => {
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fillRect(x, y, a.w * k, a.h * k);
        }
        if (label) drawAreaLabel(ctx, a, a.kind === "hall-label" ? inkOn(FLOOR, ["flat"]) : inkOn(fill ?? FLOOR), x + (a.w / 2) * k, y + (a.h / 2) * k, k, m);
      },
    });
  }
  (data.markers ?? []).forEach((mk, j) => {
    if (owner[j] !== -1) return;
    out.push({
      x: mk.x,
      y: mk.y,
      w: mk.w,
      h: mk.h,
      draw: (ctx, x, y, k) => {
        const img = image(mk.icon);
        if (img) ctx.drawImage(img, x, y, mk.w * k, mk.h * k);
      },
    });
  });
  return out;
};

/** Atlas texels of each cell's surroundings drawn around it, so mip levels sample the true neighbour, not another tile. */
const DECAL_GUTTER = 4;
/** Longest cell side in source px, so long frame strips still shelf-pack into the atlas width. */
const CELL_MAX = 2048;
/** Floor atlas height cap: the KTX2 encoder takes at most 12.58 Mtexels (4096 x 3072) per image. */
const FLOOR_ATLAS_MAX_H = 3072;

/** Sorted cut positions along one axis: 0, size, every decal edge, and extra cuts so no cell is longer than CELL_MAX. */
const cuts = (size: number, edges: number[]) => {
  const base = [...new Set([0, size, ...edges.map((e) => Math.min(size, Math.max(0, e)))])].sort((p, q) => p - q);
  const out: number[] = [];
  base.forEach((p, i) => {
    out.push(p);
    const next = base[i + 1];
    if (next === undefined) return;
    const n = Math.ceil((next - p) / CELL_MAX);
    for (let s = 1; s < n; s++) out.push(p + ((next - p) * s) / n);
  });
  return out;
};

export type FloorCell = { x0: number; y0: number; x1: number; y1: number };

/**
 * The drone-view floor's layout. The plan rectangle is cut on every decal edge into a grid of cells; `plain` cells are
 * paper white, and each `marked` cell (under a decal) gets an atlas tile where white and every decal over it are
 * composited, starting at 1 texel per source px. Each tile carries its own DECAL_GUTTER margin showing the plan around
 * the cell; `cellUv` gives the cell's uv rect inset past that margin.
 */
export const floorLayout = (data: MapData, decals: Decal[]) => {
  const Wpx = data.source.widthPx;
  const Hpx = data.source.heightPx;
  const m = data.metersPerPx;
  const xs = cuts(Wpx, decals.flatMap((d) => [d.x, d.x + d.w]));
  const ys = cuts(Hpx, decals.flatMap((d) => [d.y, d.y + d.h]));
  const plain: FloorCell[] = [];
  const marked: FloorCell[] = [];
  for (let j = 0; j + 1 < ys.length; j++) {
    for (let i = 0; i + 1 < xs.length; i++) {
      const c = { x0: xs[i], y0: ys[j], x1: xs[i + 1], y1: ys[j + 1] };
      const under = decals.some((d) => c.x0 >= d.x && c.x1 <= d.x + d.w && c.y0 >= d.y && c.y1 <= d.y + d.h);
      (under ? marked : plain).push(c);
    }
  }
  const g = DECAL_GUTTER;
  const pack =
    marked.length > 0
      ? packAtlas(1 / m, (dens) =>
          marked.map((c): Tile => {
            const k = dens * m;
            return {
              w: (c.x1 - c.x0) * k + 2 * g,
              h: (c.y1 - c.y0) * k + 2 * g,
              bg: FLOOR,
              draw: (ctx, x, y, w, h) => {
                // packAtlas rounds tiles up to whole texels; stretch so the cell's plan extent fills exactly the inset.
                const sx = (w - 2 * g) / (c.x1 - c.x0);
                const sy = (h - 2 * g) / (c.y1 - c.y0);
                ctx.translate(x + g, y + g);
                ctx.scale(sx / k, sy / k);
                const gx = g / sx;
                const gy = g / sy;
                for (const d of decals) {
                  if (d.x > c.x1 + gx || d.x + d.w < c.x0 - gx || d.y > c.y1 + gy || d.y + d.h < c.y0 - gy) continue;
                  d.draw(ctx, (d.x - c.x0) * k, (d.y - c.y0) * k, k);
                }
              },
            };
          }),
          FLOOR_ATLAS_MAX_H,
        )
      : null;
  /** [u0, v0, u1, v1] of marked cell i; v0 is the cell's north edge (plan y0), the tile's top row past the margin. */
  const cellUv = (i: number): [number, number, number, number] => {
    const p = pack!;
    const t = p.tiles[i];
    const uv = p.uv(i);
    const [u0, v0] = uv(g / t.w, g / t.h);
    const [u1, v1] = uv(1 - g / t.w, 1 - g / t.h);
    return [u0, v0, u1, v1];
  };
  return { plain, marked, pack, cellUv };
};

/* ---------------------------------------------------------------- logos ---------------------------------------------------------------- */

/** Longest side of a logo in the sheet: above what any atlas draws it at (a 6 m sign at 96 texels per meter, a booth top at 64). */
export const LOGO_MAX_PX = 640;
const LOGO_GAP = 2;

/** Sheet layout for logos of the given pixel sizes (already capped at LOGO_MAX_PX): shelf-packed, tallest first. */
export const packLogos = (sizes: { code: string; w: number; h: number }[]) => {
  const order = [...sizes].sort((a, b) => b.h - a.h);
  const width = 2048;
  const rects: Record<string, [number, number, number, number]> = {};
  let x = 0;
  let y = 0;
  let row = 0;
  for (const s of order) {
    if (x + s.w > width) {
      y += row + LOGO_GAP;
      x = 0;
      row = 0;
    }
    rects[s.code] = [x, y, s.w, s.h];
    x += s.w + LOGO_GAP;
    row = Math.max(row, s.h);
  }
  return { width, height: y + row, rects };
};

/* ---------------------------------------------------------------- wall ----------------------------------------------------------------- */

/** 벽 패널 줄눈: texture baked into the faces of the walls in TEXTURED_WALLS (structure.walls indices), floor to door height; above that the wall's own colour (user photo: warm-grey panel, thin horizontal seams). */
export const TEXTURED_WALLS = new Set([0, 1]);

/**
 * How the wall bake tiles: the door-band height, the ochre tile width, and the U origin and span of the textured run.
 * Null when the structure has no exit door to size the tiles from.
 */
export const wallTiling = (s: Structure, m: number) => {
  const doorH = s.walls.find((w) => w.side === "exit-door")?.heightM;
  const leaf = s.exits?.[0]?.doors[0];
  if (!doorH || !leaf) return null;
  const leafW = (Math.hypot(leaf.b[0] - leaf.a[0], leaf.b[1] - leaf.a[1]) * m) / 2;
  // User: tile joints fall exactly on the outer ends of the textured wall run (walls[0]'s left end, walls[1]'s right end):
  // the run holds a whole number of tiles, each stretched slightly from the door-leaf width, and U is measured from the run's start.
  const along = (a: [number, number], b: [number, number], p: [number, number]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return ((p[0] * (b[0] - a[0]) + p[1] * (b[1] - a[1])) / len) * m;
  };
  const ends = s.walls
    .filter((w, i) => TEXTURED_WALLS.has(i) && w.side !== "exit-door")
    .flatMap((w) => [along(w.a, w.b, w.a) - w.thicknessM / 2, along(w.a, w.b, w.b) + w.thicknessM / 2]);
  const originU = ends.length ? Math.min(...ends) : 0;
  const runSpan = ends.length ? Math.max(...ends) - originU : 0;
  // User: one tile fewer than fits at the leaf width, then 1.25x wider (rounded to a whole tile count so both ends stay joints).
  const tileW = runSpan > 0 ? runSpan / Math.max(1, Math.round((Math.floor(runSpan / leafW) - WALL_TILE_FEWER) / WALL_TILE_WIDEN)) : leafW;
  return { doorH, originU, tileW, H: s.ceilingM, band: Math.min(doorH, s.ceilingM) };
};

/** Both wall faces: the ivory-band bake and the orange-band one of CORNER_WALLS. */
export const drawWallBakes = (makeCanvas: MakeCanvas, s: Structure, m: number) => {
  const t = wallTiling(s, m);
  if (!t) return null;
  return {
    wall: drawWallBake(makeCanvas, t.H, t.band, t.tileW),
    wallCorner: drawWallBake(makeCanvas, t.H, t.band, t.tileW, CORNER_PANEL_BASE, CORNER_PANEL_LINE),
  };
};

const PANEL_BASE = "#c9c5bb";
/** User: on CORNER_WALLS only, the bottom band is orange instead of ivory; exact shade is a placeholder. */
const CORNER_PANEL_BASE = "#b5825a";
const CORNER_PANEL_LINE = "#8a6446";
/** User: the area above the panel band is WALL_TILE_ROWS equal rows of ochre (황토) tile, joints in the darker shade; tile width = one exit-door leaf (derived from the door data, so the texture period is that width). */
const WALL_TILE_OCHRE = "#c9b393";
const WALL_TILE_JOINT = "#9c8a6e";
export const WALL_TILE_ROWS = 6;
const WALL_TILE_FEWER = 1;
const WALL_TILE_WIDEN = 1.25;
export const WALL_TILE_SHIFT = 0.5;
/** User: the topmost of the WALL_TILE_ROWS rows is painted dark grey (no tile joints in it). */
const WALL_TOP_ROW_GREY = "#808080";
const PANEL_LINE = "#8f8b83";
/** User layout: the band (floor to door height) is WALL_PANEL_ROWS equal rows; the top row is split into WALL_PANEL_TOP_SUBROWS equal rows. V spans the band, so rows scale with h. */
const WALL_PANEL_ROWS = 5;
const WALL_PANEL_TOP_SUBROWS = 10;
const PANEL_PX_PER_M = 256;
const PANEL_LINE_PX = 2;
const PANEL_NOISE_DOTS = 500;
/** User: the ivory band below gets a vertical seam every 2.5 ochre tiles. The canvas spans BAKE_PERIOD_TILES tiles (the first whole multiple of 2.5) so both patterns repeat. */
const PANEL_VSEAM_TILES = 2.5;
export const BAKE_PERIOD_TILES = 5;
/** User: natural weathering. Ochre tiles: blotchy noise darkening. Bottom panel band: grime that spreads from each joint line with a noisy reach,
 * plus dust rising from the floor and clinging to the wall. All noise wraps along U (period = canvas width) so the repeating texture stays seamless. */
// User: "아직 이정도로 낡진 않았어 강도 낮춰" (was ochre 0.16, line 0.38, dust 0.45); then "바닥 먼지는 약간 더 세게 하고 위쪽 벽은 약간 더 약하게" (ochre 0.07 -> 0.045, dust 0.18 -> 0.26).
// User: "위쪽도 경계선 노이즈 추가하고 pane 자체는 더 약하게" (pane 0.045 -> 0.025; tile joints get the same noisy grime as the band, a bit lighter).
const WEATHER_OCHRE_DARKEN = 0.025;
const WEATHER_TILE_LINE_DARKEN = 0.12;
const WEATHER_LINE_DARKEN = 0.15;
const WEATHER_LINE_SPREAD_M = 0.025;
const WEATHER_DUST_M = 0.7;
const WEATHER_DUST = [118, 106, 88] as const;
const WEATHER_DUST_MAX = 0.26;

/** Value noise on a lattice of `cell` px, periodic in x over width w (w is rounded to whole cells per period); y wraps too so offset lookups stay on the lattice. */
const periodicNoise = (w: number, hgt: number, cell: number, seed: number) => {
  const nx = Math.max(1, Math.round(w / cell));
  const ny = Math.ceil(hgt / cell) + 2;
  const lat = new Float32Array(nx * ny);
  let s = seed >>> 0;
  for (let i = 0; i < lat.length; i++) lat[i] = (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const cx = w / nx;
  return (x: number, y: number) => {
    const fx = x / cx;
    const fy = y / cell;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const xa = ((x0 % nx) + nx) % nx;
    const xb = (xa + 1) % nx;
    const ya = ((y0 % ny) + ny) % ny;
    const r0 = ya * nx;
    const r1 = ((ya + 1) % ny) * nx;
    const a = lat[r0 + xa] + (lat[r0 + xb] - lat[r0 + xa]) * sx;
    const b = lat[r1 + xa] + (lat[r1 + xb] - lat[r1 + xa]) * sx;
    return a + (b - a) * sy;
  };
};

const weatherWall = (g: CanvasRenderingContext2D, w: number, ph: number, top: number, greyRowPx: number, hLines: number[], vLines: number[], tileHLines: number[], tileVLines: number[]) => {
  const img = g.getImageData(0, 0, w, ph);
  const d = img.data;
  const P = PANEL_PX_PER_M;
  const big = periodicNoise(w, ph, Math.round(0.9 * P), 11);
  const mid = periodicNoise(w, ph, Math.round(0.25 * P), 23);
  const fine = periodicNoise(w, ph, Math.round(0.05 * P), 37);
  const grain = periodicNoise(w, ph, 3, 53);
  const fbm = (x: number, y: number) => big(x, y) * 0.5 + mid(x, y) * 0.3 + fine(x, y) * 0.2;
  // Nearest joint distance per row / column inside the band (vertical seams wrap at the canvas edge).
  const dy = new Float32Array(ph).fill(1e9);
  for (let y = top; y < ph; y++) for (const ly of hLines) dy[y] = Math.min(dy[y], Math.abs(y - ly));
  const dx = new Float32Array(w).fill(1e9);
  for (let x = 0; x < w; x++) for (const lx of vLines) { const t = Math.abs(x - lx); dx[x] = Math.min(dx[x], t, w - t); }
  const tdy = new Float32Array(ph).fill(1e9);
  for (let y = 0; y < top; y++) for (const ly of tileHLines) tdy[y] = Math.min(tdy[y], Math.abs(y - ly));
  const tdx = new Float32Array(w).fill(1e9);
  for (let x = 0; x < w; x++) for (const lx of tileVLines) { const t = Math.abs(x - lx); tdx[x] = Math.min(tdx[x], t, w - t); }
  const spread = WEATHER_LINE_SPREAD_M * P;
  const dustH = WEATHER_DUST_M * P;
  for (let y = greyRowPx; y < ph; y++) {
    const inBand = y >= top;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let k = 1;
      if (!inBand) {
        const n = fbm(x, y);
        const reach = spread * (0.4 + 1.6 * n);
        const grime = Math.exp(-Math.min(tdy[y], tdx[x]) / reach) * (0.35 + 0.65 * fine(x, y)) * (0.6 + 0.4 * grain(x, y));
        k = 1 - WEATHER_OCHRE_DARKEN * Math.max(0, n * 1.6 - 0.35) - 0.01 * grain(x, y) - WEATHER_TILE_LINE_DARKEN * grime;
      } else {
        const n = fbm(x, y);
        const reach = spread * (0.4 + 1.6 * n);
        const dist = Math.min(dy[y], dx[x]);
        const grime = Math.exp(-dist / reach) * (0.35 + 0.65 * fine(x, y)) * (0.6 + 0.4 * grain(x, y));
        k = 1 - WEATHER_LINE_DARKEN * grime;
      }
      let r = d[i] * k;
      let gg = d[i + 1] * k;
      let b = d[i + 2] * k;
      const up = ph - y;
      if (up < dustH * 1.6) {
        // Dust edge height wanders with the noise; denser right at the floor, speckled by the grain.
        const edge = dustH * (0.55 + 0.9 * mid(x, y + 997));
        const t = Math.max(0, 1 - up / edge);
        const a = WEATHER_DUST_MAX * t * t * (0.55 + 0.45 * fine(x + 311, y)) * (0.75 + 0.25 * grain(x + 7, y));
        r += (WEATHER_DUST[0] - r) * a;
        gg += (WEATHER_DUST[1] - gg) * a;
        b += (WEATHER_DUST[2] - b) * a;
      }
      d[i] = r;
      d[i + 1] = gg;
      d[i + 2] = b;
    }
  }
  g.putImageData(img, 0, 0);
};

/** Wall-face bake (no texture: the caller encodes or uploads the canvas): the whole wall height H in one canvas; grey panel rows in the bottom band h, ochre tiles above. The canvas is one tile wide (tileW metres) and repeats along U. */
export const drawWallBake = (makeCanvas: MakeCanvas, H: number, h: number, tileW: number, bandColor = PANEL_BASE, bandLine = PANEL_LINE) => {
  const tw = Math.round(tileW * PANEL_PX_PER_M);
  const w = tw * BAKE_PERIOD_TILES;
  const ph = Math.ceil(H * PANEL_PX_PER_M);
  const band = Math.round(h * PANEL_PX_PER_M);
  const top = ph - band;
  const c = makeCanvas(w, ph);
  const g = c.getContext("2d")!;
  g.fillStyle = WALL_TILE_OCHRE;
  g.fillRect(0, 0, w, ph);
  g.fillStyle = bandColor;
  g.fillRect(0, top, w, band);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let k = 0; k < PANEL_NOISE_DOTS; k++) {
    g.fillStyle = `rgba(0,0,0,${0.02 + rnd() * 0.03})`;
    g.fillRect(Math.floor(rnd() * w), top + Math.floor(rnd() * band), 1 + Math.floor(rnd() * 2), 1);
  }
  for (let k = 0; k < PANEL_NOISE_DOTS; k++) {
    g.fillStyle = `rgba(0,0,0,${0.02 + rnd() * 0.04})`;
    g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * top), 1 + Math.floor(rnd() * 2), 1);
  }
  g.fillStyle = WALL_TILE_JOINT;
  const tileRow = (H - h) / WALL_TILE_ROWS;
  g.fillRect(0, 0, PANEL_LINE_PX / 2, top);
  for (let k = 1; k < BAKE_PERIOD_TILES; k++) g.fillRect(k * tw - PANEL_LINE_PX / 2, 0, PANEL_LINE_PX, top);
  g.fillRect(w - PANEL_LINE_PX / 2, 0, PANEL_LINE_PX / 2, top);
  for (let k = 0; k < WALL_TILE_ROWS; k++) g.fillRect(0, Math.round(ph - (h + k * tileRow) * PANEL_PX_PER_M) - PANEL_LINE_PX / 2, w, PANEL_LINE_PX);
  g.fillStyle = WALL_TOP_ROW_GREY;
  g.fillRect(0, 0, w, Math.round(tileRow * PANEL_PX_PER_M) - PANEL_LINE_PX / 2);
  g.fillStyle = bandLine;
  const hLines: number[] = [];
  const vLines: number[] = [];
  const line = (zFromFloor: number) => {
    const y = Math.round(ph - zFromFloor * PANEL_PX_PER_M);
    hLines.push(y);
    g.fillRect(0, y - PANEL_LINE_PX / 2, w, PANEL_LINE_PX);
  };
  const row = h / WALL_PANEL_ROWS;
  line(h);
  for (let k = 1; k < WALL_PANEL_ROWS; k++) line(k * row);
  for (let j = 1; j < WALL_PANEL_TOP_SUBROWS; j++) line(h - row + (j * row) / WALL_PANEL_TOP_SUBROWS);
  for (let k = 0; k * PANEL_VSEAM_TILES < BAKE_PERIOD_TILES; k++) {
    const x = Math.round(k * PANEL_VSEAM_TILES * tw);
    vLines.push(x);
    if (x === 0) {
      g.fillRect(0, top, PANEL_LINE_PX / 2, band);
      g.fillRect(w - PANEL_LINE_PX / 2, top, PANEL_LINE_PX / 2, band);
    } else g.fillRect(x - PANEL_LINE_PX / 2, top, PANEL_LINE_PX, band);
  }
  const tileHLines = Array.from({ length: WALL_TILE_ROWS }, (_, k) => Math.round(ph - (h + k * tileRow) * PANEL_PX_PER_M));
  const tileVLines = Array.from({ length: BAKE_PERIOD_TILES }, (_, k) => k * tw);
  weatherWall(g, w, ph, top, Math.round(tileRow * PANEL_PX_PER_M), hLines, vLines, tileHLines, tileVLines);
  return c;
};
