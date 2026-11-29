import type { MapData } from "../maps/types";
import type { Rect, Wall } from "./walk";

type Booth = MapData["booths"][number];

/** Local X centres of the 3 stepped PC demo tiers (west-to-east rising risers). */
export const A33_PC_TIER_XS = [15.4, 18.6, 21.8] as const;

/**
 * World-space collision shapes for A33 (Astrae Oratio / 아스트라에 오라티오, ~59.3 m × 11.8 m, Halls 2–3 north wall).
 * Local axes match world axes centred on A33:
 *   +x = east (Hall 3 / Demo Zone / THE HOSHI Goods Shop)
 *   -x = west (Hall 2 / Akina Ghost Story Lab Cinema & Ticket Box)
 *   +z = south (front promenade facing R04 & R05 Asora Refresh Zones)
 *   -z = north (KINTEX north back wall)
 *
 * Walkable routes preserved:
 *   - West cinema promenade (x ∈ [-29.6..-28.2]) past the sofa, standees, and 1/2/3관 doors
 *   - South front promenade along all zones
 *   - Minato-ward rooftop east terrace into Coffee Shop Ichigo (x ∈ [-18.3..-16.2])
 *   - Coffee Shop Ichigo interior up to the espresso counter and sofa
 *   - Seiran Association open garage pass-through (x ∈ [-12.7..-10.6]) to the back street
 *   - Main Stage center aisle (x ∈ [+2.4..+4.0]) up to the TOKYO 1889 stage steps
 *   - East Goods Shop (THE HOSHI) checkerboard promenade (x ∈ [+27.6..+29.6])
 */
export const a33Obstacles = (booth: Booth, m: number): { rects: Rect[]; walls: Wall[] } => {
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
    // 1. Akina Ghost Story Lab Cinema enclosed screening rooms (full 14m depth z=-9.55..+4.45) + SW Ticket Box counters
    rect(-28.1, -9.55, -22.35, 4.45),
    rect(-28.1, 4.45, -24.0, 5.4),
    // Green sofa at NW cinema promenade
    rect(-29.2, -9.2, -28.2, -7.25),

    // 2. Minato-ward Rooftop Pool (rotated 90° facing east +x: pool, loungers & SE parasol on z=[+1.2..+5.3]; north terrace & crosswalk street stay walkable!)
    rect(-22.25, 1.35, -16.85, 5.3),
    // 3 white emblem pedestals along Minato-ward west backdrop (facing east +x)
    rect(-22.25, -0.95, -21.25, 1.05),
    // Streetlamp signpost at south end of crosswalk street
    rect(-16.4, 4.95, -16.0, 5.35),

    // 3. Coffee Shop Ichigo: west sofa/table alcove (z=-5.1..-2.75) + recessed north espresso bar & cabinets (z=-9.4..-6.1)
    rect(-22.2, -5.05, -20.25, -2.85),
    rect(-20.05, -9.4, -12.85, -6.15),

    // 4. Seiran Association: blue vintage car + stanchion bay (east interior of garage)
    rect(-10.55, 2.35, -8.35, 5.25),

    // 5. Special Ward Office (특구청) cabinetry (right of open doorway x=[-8.0..-6.7]), reception counter, photo-booth pavilion & north courtyard sakura planter
    rect(-6.68, 1.5, -4.15, 2.6),
    rect(-6.75, 3.6, -4.35, 4.85),
    rect(-4.15, 2.15, -2.55, 5.35),
    rect(-9.82, -6.72, -7.38, -4.28),

    // 6. Main Stage raised deck & TOKYO 1889 LED wall (expanded north z=-9.4..-5.0)
    rect(-1.85, -9.4, 8.25, -5.0),
    // Audience folding chair blocks (1.6 m central aisle x=[+2.4..+4.0] stays walkable!)
    rect(-1.45, -2.95, 2.35, 3.85),
    rect(4.05, -2.95, 7.85, 3.85),

    // 7. Game Demo Zone: Mobile 3-table block + 3-tier stepped PC amphitheater + 2 front reception desks (full 15.4m depth)
    rect(9.4, -8.4, 13.3, 3.15),
    rect(13.8, -8.55, 24.4, 3.25),
    rect(10.1, 4.0, 12.7, 5.05),
    rect(17.1, 4.0, 19.7, 5.05),

    // 8. THE HOSHI Official Store: back 6-bay sales counter + front 2-bay writing counter + SE glass showcase (east aisle stays walkable!)
    rect(24.95, -8.85, 26.95, 2.9),
    rect(27.52, -0.8, 28.4, 3.0),
    rect(25.45, 3.45, 27.6, 5.15),
  ];

  const walls: Wall[] = [
    // Minato-ward west backdrop wall & outward-angled short north divider wall (matching clan1.jpg & Ichigo slanted left wall!)
    wall(-22.3, -1.55, -22.3, 5.25),
    wall(-22.25, -1.55, -20.85, -1.19),

    // Coffee Shop Ichigo stepped perimeter: west sofa wall -> protruding NW niche wall -> receding arch wall -> recessed north cabinet wall -> low east return
    wall(-22.25, -6.75, -22.25, -1.55),
    wall(-22.25, -6.75, -20.05, -6.75),
    wall(-20.05, -9.35, -20.05, -6.75),
    wall(-20.05, -9.35, -12.65, -9.35),
    wall(-12.85, -9.35, -12.85, -6.75),

    // Seiran Association: brick QR garden wall (west) + garage walls (WEST side z=1.1..4.75 & NORTH-WEST side OPEN per birdseye.jpg & clan2.jpg!)
    wall(-15.85, 4.9, -13.6, 4.9, 0.2),
    wall(-13.6, 4.75, -13.6, 5.3),
    wall(-13.6, 0.55, -13.6, 1.1),
    wall(-8.2, 0.55, -8.2, 5.3),
    // Garage front portal jambs leaving wide entrance x=[-12.95..-8.85]
    wall(-13.6, 5.3, -12.95, 5.3),
    wall(-8.85, 5.3, -8.2, 5.3),
    // Garage back wall (closed on east behind chalkboard, open on west x=[-13.2..-10.85] onto street!)
    wall(-10.85, 0.55, -8.2, 0.55),

    // Wooden lattice planter divider between Special Ward Office / Photo Booth and Main Stage
    wall(-2.55, -9.3, -2.55, 2.15, 0.2),

    // Demo Zone west guardrail (separating stage from mobile demo zone) + North & East walls
    wall(8.9, -9.2, 8.9, 4.85, 0.14),
    wall(8.8, -9.45, 24.85, -9.45, 0.18),
    wall(24.85, -9.45, 24.85, 5.35, 0.2),
  ];

  return { rects, walls };
};
