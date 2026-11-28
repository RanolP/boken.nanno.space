import type { MapData } from "../maps/types";
import type { Rect, Wall } from "./walk";

type Booth = MapData["booths"][number];

/** Booths that replace the generic shell-scheme stand with a bespoke 3D model in road view. */
export const isCustomBooth = (data: MapData, code: string) => data.id === "agf-2026" && code === "A02";

/** Local X centres of the 5 double-sided demo PC rows in Zone 5 (Demo Zone, 5 rows × 10 seats = 50 stations). */
export const A02_DEMO_ROW_XS = [3.5, 5.8, 8.1, 10.4, 12.7] as const;

/**
 * World-space collision shapes for A02 (Silver Palace / 실버 팰리스, ~29.6 m × 15.0 m).
 * Local axes match world axes centred on A02: +x = east (Hall 4), -x = west (Hall 2),
 * +z = south (Hall 3 lobby entrance / stage front), -z = north (interior aisle / back pavilions).
 */
export const a02Obstacles = (booth: Booth, m: number): { rects: Rect[]; walls: Wall[] } => {
  const cx = (booth.x + booth.w / 2) * m;
  const cz = (booth.y + booth.h / 2) * m;
  const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({
    x0: cx + x0,
    z0: cz + z0,
    x1: cx + x1,
    z1: cz + z1,
  });
  const wall = (ax: number, az: number, bx: number, bz: number, r = 0.14): Wall => ({
    ax: cx + ax,
    az: cz + az,
    bx: cx + bx,
    bz: cz + bz,
    r,
  });

  const rects: Rect[] = [
    // 1. LS Pegasus Photo Zone circular plinth
    rect(-13.35, 2.6, -10.05, 5.9),
    // 2. Main Stage deck & curved LED backdrop
    rect(-7.9, -0.6, 7.3, 5.95),
    // 3. Silvernia Station back wall (repositioned to z=[4.95..5.65] matching img3 #3; front red carpet & Zone 4 stay walkable!)
    rect(8.45, 4.95, 12.85, 5.65),
    // 5. Demo Zone: 5 double-sided PC desk rows (walkable aisles between rows)
    ...A02_DEMO_ROW_XS.map((rx) => rect(rx - 0.55, -6.05, rx + 0.55, -2.15)),
    // 7. Prize Redemption Pavilion (NW curved drum + SW/SE back rooms; keeps NE diagonal plaza in front of counter walkable!)
    rect(-14.4, -6.15, -11.3, -4.2),
    rect(-14.4, -4.4, -10.4, 1.1),
    rect(-10.5, -2.2, -7.85, 1.1),
  ];

  const walls: Wall[] = [
    // East Victorian perimeter wall of Demo Zone ONLY (closed exterior wall with windows; Zone 4 south of z=-1.1 is completely open!)
    wall(14.2, -6.9, 14.2, -1.1),
    // Demo Zone north facade: closed side French-door panels & brass gate + OPEN CENTER EXIT under the gable crest x=[7.4..9.0]
    wall(1.75, -6.9, 7.4, -6.9),
    wall(9.0, -6.9, 14.2, -6.9),
    // Demo Zone west divider (between Zone 5 and Zone 6)
    wall(1.75, -6.9, 1.75, -1.1),
    // Demo Zone south facade wall (z=-1.1): solid behind stage + WIDE OPEN ARCHWAY ENTRANCE from Queue Zone 4 at x=[8.85..12.25]
    wall(1.75, -1.1, 8.85, -1.1),
    wall(12.25, -1.1, 14.2, -1.1),
    // Event Zone back wall (Gallery Exhibition Wall; front bay is completely open & walkable)
    wall(-6.8, -1.1, 1.75, -1.1),
    // 7. Prize Redemption Pavilion NE diagonal counter facade & curved East edge
    wall(-12.25, -5.05, -7.9, -1.85, 0.25),
    wall(-7.9, -1.85, -7.85, 1.05, 0.22),
  ];

  return { rects, walls };
};
