import type { MapData } from "../maps/types";
import type { Rect, Wall } from "./walk";

type Booth = MapData["booths"][number];

/** Local X centres of the 8 demo PC seats per row in the North Demo Zone (2 rows × 8 = 16 stations). */
export const A14_DEMO_SEAT_XS = [-7.35, -6.58, -5.81, -5.04, -4.27, -3.5, -2.73, -1.96] as const;

/**
 * World-space collision shapes for A14 (Fareidolia / 파레이돌리아 — 타소가레관, ~29.6 m × 14.4 m, Hall 3 center island).
 * Local axes match world axes centred on A14:
 *   +x = east (2F Kitchen Cutout Diorama, East-Facing Mini-Stage, Sento Pavilion, Shami's Green Onion Patch)
 *   -x = west (Tasogarekan Portico Foyer, Information Desk, Tatami Photo Diorama, North PC Demo Zone, Interaction Room)
 *   +z = south (front main facade facing Hall 3 Gate)
 *   -z = north (back facade facing A15/A16 aisle)
 *
 * Walkable routes preserved:
 *   - Full 360° perimeter promenade around the island booth
 *   - Central archway garden path (x ∈ [-1.1..+3.9], z ∈ [-7.2..+7.2]) — open walk-through around the sakura planter!
 *   - West Portico Foyer entryway (open double French doors at x ∈ [-13.2..-11.6], z = +6.4)
 *   - North Sento (銭湯) pavilion open front portal & checkerboard interior (x ∈ [+2.5..+7.2], z ∈ [-6.8..-4.2])
 *   - North Interaction Zone west pergola lounge entrance
 */
export const a14Obstacles = (booth: Booth, m: number): { rects: Rect[]; walls: Wall[] } => {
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
    // 1. West Wing core enclosed mass (behind Info Desk & Tatami Diorama, z=-2.15..+3.55; leaves Foyer & Tatami front open!)
    rect(-14.45, -2.15, -1.25, 3.55),
    // West Wing Info Desk front bay & counter (x=-10.35..-6.25, z=+3.55..+6.95)
    rect(-10.35, 3.55, -6.25, 6.95),
    // Tatami Photo Diorama raised deck (walk right up to z=+6.35; protects CRT TV, table & Minie standee)
    rect(-6.2, 3.55, -1.25, 6.25),

    // 2. Central Courtyard Sakura Tree square planter (x=+1.05..+2.45, z=+1.05..+2.45; curved walk-through paths open on both sides!)
    rect(1.05, 1.05, 2.45, 2.45),

    // 3. East Wing main building mass (under 2F Kitchen Cutout, x=+4.05..+8.35, z=-2.15..+6.35)
    rect(4.05, -2.15, 8.35, 6.35),
    // East Wing rear NE block behind the 45° chamfered stage wall (x=+8.35..+13.86, z=-2.15..+0.85)
    rect(8.35, -2.15, 13.86, 0.85),
    // Mint retro bicycle parked in front of SE kitchen wall
    rect(6.55, 6.42, 8.15, 6.92),

    // 4. Inner triangle behind 45° chamfered photo-wall & raised stage deck (diagonally bounded by walls below)
    rect(8.35, 0.85, 11.2, 3.65),

    // 5. North-Center Demo Play Zone: 2 stepped PC demo counter banks (x=-7.95..-1.45)
    rect(-7.95, -4.45, -1.45, -3.55),
    rect(-7.95, -6.15, -1.45, -5.25),

    // 6. North-West Vintage Interaction Zone: east gallery cabinet/clock bay (x=-10.9..-8.25, z=-6.6..-2.15)
    rect(-10.85, -6.55, -8.25, -2.15),

    // 7. North-East Sento Pavilion (compact walk-through gatehouse z=-6.65..-4.68): inner east shoe-locker cubby & side wing piers
    rect(6.5, -6.58, 7.55, -4.72),
    rect(2.75, -6.62, 3.45, -4.72),

    // 8. Far North-East Shami's Green Onion Pulling planter troughs tucked beneath the wall sign (x=+8.2..+12.75, z=-3.65..-2.55)
    rect(8.2, -3.65, 10.35, -2.55),
    rect(10.6, -3.65, 12.75, -2.55),
  ];

  const walls: Wall[] = [
    // West Portico Foyer perimeter walls (west wall + south jambs leaving wide double doorway x=[-13.2..-11.55] open!)
    wall(-14.45, 3.55, -14.45, 6.45),
    wall(-14.45, 6.45, -13.25, 6.45),
    wall(-11.55, 6.45, -10.35, 6.45),
    // North-West Interaction Zone pergola low half-walls (west & north sides, open doorway facing NW!)
    wall(-14.45, -6.85, -14.45, -2.15, 0.16),
    wall(-14.45, -6.85, -12.85, -6.85, 0.16),
    // North-East Sento Pavilion compact east & west end walls (walk-through portal + open lawn walkway behind it!)
    wall(7.55, -6.65, 7.55, -4.68, 0.16),
    wall(2.75, -6.65, 2.75, -4.68, 0.16),
    // 45° chamfered South-East Photo-Wall & Raised Mini-Stage perimeter (allows walking around the SE diagonal plaza!)
    wall(8.35, 6.35, 9.65, 6.88, 0.2),
    wall(9.65, 6.88, 10.78, 6.42, 0.2),
    wall(10.78, 6.42, 13.94, 3.24, 0.2),
    wall(13.94, 3.24, 14.36, 2.1, 0.2),
    wall(14.36, 2.1, 13.86, 0.84, 0.2),
  ];

  return { rects, walls };
};
