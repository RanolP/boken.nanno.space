import type { MapData } from "../maps/types";
import { a02Obstacles } from "./a02Layout";
import { a12Obstacles } from "./a12Layout";
import { a14Obstacles } from "./a14Layout";
import { a33Obstacles } from "./a33Layout";
import type { Rect, Wall } from "./walk";

type Booth = MapData["booths"][number];

const CUSTOM_AGF_2026 = new Set(["A02", "A12", "A14", "A33"]);

/** Booths that replace the generic shell-scheme stand with a bespoke 3D model in road view. */
export const isCustomBooth = (data: MapData, code: string) => data.id === "agf-2026" && CUSTOM_AGF_2026.has(code);

/** World-space collision obstacles for a custom-modeled booth. */
export const customBoothObstacles = (data: MapData, booth: Booth, m: number): { rects: Rect[]; walls: Wall[] } => {
  if (data.id !== "agf-2026") return { rects: [], walls: [] };
  if (booth.code === "A02") return a02Obstacles(booth, m);
  if (booth.code === "A12") return a12Obstacles(booth, m);
  if (booth.code === "A14") return a14Obstacles(booth, m);
  if (booth.code === "A33") return a33Obstacles(booth, m);
  return { rects: [], walls: [] };
};
