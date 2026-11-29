import { useEffect, useState } from "react";
import * as THREE from "three";

export const A14_CHAR_IDS = ["minie", "ohana", "shamy"] as const;
export type A14CharId = (typeof A14_CHAR_IDS)[number];

export const A14_ART_IDS = ["agf-kv", "front-led", "popsicle-banner", "world-tasogare"] as const;
export type A14ArtId = (typeof A14_ART_IDS)[number];

export type A14Assets = {
  logo: HTMLImageElement | null;
  chars: Partial<Record<A14CharId, HTMLImageElement>>;
  art: Partial<Record<A14ArtId, HTMLImageElement>>;
};

export const useA14Assets = (): A14Assets => {
  const [assets, setAssets] = useState<A14Assets>({ logo: null, chars: {}, art: {} });

  useEffect(() => {
    let live = true;
    const load = (url: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
    const base = "/maps/agf-2026/booths/a14";
    Promise.all([
      load("/maps/agf-2026/logos/A14.webp"),
      ...A14_CHAR_IDS.map((id) => load(`${base}/chars/${id}.webp`)),
      ...A14_ART_IDS.map((id) => load(`${base}/art/${id}.webp`)),
    ]).then(([logo, ...rest]) => {
      if (!live) return;
      const chars: Partial<Record<A14CharId, HTMLImageElement>> = {};
      A14_CHAR_IDS.forEach((id, i) => {
        const im = rest[i];
        if (im) chars[id] = im;
      });
      const art: Partial<Record<A14ArtId, HTMLImageElement>> = {};
      A14_ART_IDS.forEach((id, i) => {
        const im = rest[A14_CHAR_IDS.length + i];
        if (im) art[id] = im;
      });
      setAssets({ logo, chars, art });
    });
    return () => {
      live = false;
    };
  }, []);

  return assets;
};

const FONT = `"boken-labels", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
const SERIF = `"Noto Serif KR", "Batang", Georgia, serif`;

const makeCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
};

export const toTex = (c: HTMLCanvasElement, aniso: number, repeat?: [number, number]) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, aniso);
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
};

const drawCover = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
};

const drawContained = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
};

/**
 * Converts the official dark+vermilion A14 logo into a crisp white+vermilion variant for dark wood plaques
 * and glowing floating overhead signs: dark charcoal pixels become bright white while red accent strokes stay vibrant.
 */
const makeLightLogoCanvas = (logo: HTMLImageElement): HTMLCanvasElement => {
  const w = logo.naturalWidth || 512;
  const h = logo.naturalHeight || 190;
  const { c, ctx } = makeCanvas(w, h);
  ctx.drawImage(logo, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 8) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const redness = r - Math.max(g, b);
    if (redness > 40) {
      // Preserve signature Fareidolia vermilion-orange accent arcs, boosted slightly for dark backgrounds
      d[i] = Math.min(255, Math.round(r * 1.18 + 30));
      d[i + 1] = Math.min(255, Math.round(g * 1.25 + 42));
      d[i + 2] = Math.min(255, Math.round(b * 1.1 + 12));
    } else {
      // Dark charcoal glyphs -> luminous crisp warm-white
      d[i] = 252;
      d[i + 1] = 250;
      d[i + 2] = 245;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
};

/** Warm cream horizontal wooden clapboard siding for Tasogarekan exterior walls. */
export const makeClapboardTexture = (aniso: number, repeat: [number, number] = [6, 3]) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#efe7d6";
  ctx.fillRect(0, 0, 512, 512);
  const boards = 10;
  const bh = 512 / boards;
  for (let i = 0; i < boards; i++) {
    const y = i * bh;
    const g = ctx.createLinearGradient(0, y, 0, y + bh);
    g.addColorStop(0, "#f5efe0");
    g.addColorStop(0.75, "#ece3cf");
    g.addColorStop(0.92, "#dfd4bc");
    g.addColorStop(1, "#b4a38a");
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 512, bh);
    // Subtle wood grain horizontal streaks
    ctx.fillStyle = "rgba(130, 108, 78, 0.055)";
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(0, y + ((i * 17 + k * 11) % Math.floor(bh - 4)), 512, 1.5);
    }
    // Cast shadow groove under board lip
    ctx.fillStyle = "rgba(85, 67, 47, 0.28)";
    ctx.fillRect(0, y + bh - 3, 512, 3);
  }
  return toTex(c, aniso, repeat);
};

/** Weathered brown shingled mansard roof texture (matching world.jpg & A14_inv_3.jpg). */
export const makeMansardShingleTexture = (aniso: number, repeat: [number, number] = [8, 2]) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#6c523e";
  ctx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const cols = 6;
  const rh = 512 / rows;
  const cw = 512 / cols;
  const tones = ["#785c47", "#6f5440", "#644b38", "#7d624c", "#5d4635", "#725742"];
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + offset;
      const y = r * rh;
      ctx.fillStyle = tones[(r * 5 + col + 12) % tones.length];
      ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
      // Soft top highlight & bottom overlap shadow
      ctx.fillStyle = "rgba(255,236,210,0.06)";
      ctx.fillRect(x + 1, y + 1, cw - 2, 4);
      ctx.fillStyle = "rgba(32,22,14,0.34)";
      ctx.fillRect(x, y + rh - 4, cw, 4);
      ctx.fillStyle = "rgba(32,22,14,0.22)";
      ctx.fillRect(x, y, 2, rh);
    }
  }
  return toTex(c, aniso, repeat);
};

/** Traditional Japanese dark charcoal-slate kawara ribbed roof tiles for the Sento pavilion. */
export const makeKawaraTileTexture = (aniso: number, repeat: [number, number] = [5, 3]) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#2f373f";
  ctx.fillRect(0, 0, 512, 512);
  const cols = 10;
  const rows = 8;
  const cw = 512 / cols;
  const rh = 512 / rows;
  for (let col = 0; col < cols; col++) {
    const x = col * cw;
    const g = ctx.createLinearGradient(x, 0, x + cw, 0);
    g.addColorStop(0, "#1d2329");
    g.addColorStop(0.25, "#3d4752");
    g.addColorStop(0.55, "#4c5764");
    g.addColorStop(0.85, "#2b333b");
    g.addColorStop(1, "#1a2026");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, cw, 512);
  }
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctx.fillStyle = "rgba(12, 16, 20, 0.48)";
    ctx.fillRect(0, y + rh - 4, 512, 4);
    ctx.fillStyle = "rgba(210, 224, 240, 0.1)";
    ctx.fillRect(0, y, 512, 2);
  }
  return toTex(c, aniso, repeat);
};

/**
 * Unified 2048×1024 full-booth ground carpet texture:
 * Lush green grass around Tasogarekan lawn edges, curving sandy-beige garden flagstone path
 * running through the central sakura archway (x ∈ [-1.2..+4.2]), branching to the Sento & Onion Patch,
 * warm parquet inside the foyer, and fallen pink cherry-blossom petals under the sakura tree!
 */
export const makeCourtyardGroundTexture = (aniso: number) => {
  const W = 2048;
  const H = 1024;
  const { c, ctx } = makeCanvas(W, H);

  // Map local booth world coords x ∈ [-14.82..+14.82], z ∈ [-7.20..+7.20] -> pixel (u, v)
  const px = (x: number) => ((x + 14.82) / 29.64) * W;
  const pz = (z: number) => ((z + 7.2) / 14.4) * H;

  // Deterministic pseudo-random helper for crisp organic turf & sandy dirt grain
  let seed = 13379;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  // 1. Base rich lush green exhibition grass across the entire booth footprint
  const turfGrad = ctx.createLinearGradient(0, 0, 0, H);
  turfGrad.addColorStop(0, "#518636");
  turfGrad.addColorStop(0.5, "#598f3c");
  turfGrad.addColorStop(1, "#4d7f33");
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 24000; i++) {
    const gx = rand() * W;
    const gy = rand() * H;
    const r = rand();
    ctx.fillStyle =
      r < 0.34
        ? "rgba(118, 174, 72, 0.24)"
        : r < 0.68
          ? "rgba(52, 92, 30, 0.24)"
          : "rgba(148, 194, 92, 0.16)";
    ctx.fillRect(gx, gy, 2 + rand() * 3, 1 + rand() * 2);
  }

  // 2. Organic sandy-ochre packed-earth dirt path (흙길):
  //    - Enters from South Central Archway (x ∈ [-0.2..+3.3], z = +7.2)
  //    - Flows through the Central Archway courtyard around the Sakura grass island
  //    - Splits on the North side:
  //        (a) flares out to the North edge (z = -7.2) West of the Sento pavilion (x ∈ [-1.0..+2.5])
  //        (b) arches cleanly BEHIND the compact Sento pavilion (z ∈ [-4.65..-2.3]) and sweeps East
  //            past the front of Shamy's Green Onion troughs out to the East edge (x = +14.82)!
  const drawDirtPathShape = () => {
    ctx.beginPath();
    // West edge: South archway -> North archway -> flares NW past the streetlamp to North edge (z = -7.2)
    ctx.moveTo(px(-0.2), pz(7.2));
    ctx.bezierCurveTo(px(0.35), pz(5.4), px(0.15), pz(2.8), px(0.15), pz(0.2));
    ctx.bezierCurveTo(px(0.15), pz(-1.9), px(0.05), pz(-4.4), px(-1.15), pz(-7.2));
    // Across North edge (West of Sento pavilion)
    ctx.lineTo(px(2.45), pz(-7.2));
    // Inner curve hugging West side of Sento -> arching OVER/BEHIND Sento (z = -4.65..-4.2) -> sweeping down to East edge!
    ctx.bezierCurveTo(px(2.45), pz(-5.3), px(2.55), pz(-4.45), px(3.8), pz(-4.35));
    ctx.bezierCurveTo(px(5.4), pz(-4.2), px(7.2), pz(-4.4), px(8.4), pz(-5.15));
    ctx.bezierCurveTo(px(10.2), pz(-6.2), px(12.4), pz(-6.75), px(14.82), pz(-6.85));
    // East edge thickness
    ctx.lineTo(px(14.82), pz(-5.35));
    // Outer curve returning from East edge -> in front of Green Onion troughs -> behind Sento against East Wing -> South archway
    ctx.bezierCurveTo(px(12.2), pz(-5.15), px(9.6), pz(-4.35), px(7.4), pz(-3.1));
    ctx.bezierCurveTo(px(5.8), pz(-2.25), px(4.2), pz(-2.15), px(3.55), pz(-2.15));
    ctx.bezierCurveTo(px(3.35), pz(0.5), px(3.25), pz(4.2), px(3.3), pz(7.2));
    ctx.closePath();
  };

  ctx.save();
  drawDirtPathShape();
  ctx.fillStyle = "#c8ac74";
  ctx.fill();
  ctx.clip();

  // Warm mottled packed-earth & fine sandy gravel grain strictly inside the dirt path
  for (let i = 0; i < 1600; i++) {
    const dx = rand() * W;
    const dy = rand() * H;
    const rad = 8 + rand() * 26;
    ctx.fillStyle = i % 2 === 0 ? "rgba(170, 138, 84, 0.14)" : "rgba(232, 212, 168, 0.14)";
    ctx.beginPath();
    ctx.ellipse(dx, dy, rad * 1.4, rad * 0.7, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 28000; i++) {
    const sx = rand() * W;
    const sy = rand() * H;
    const r = rand();
    ctx.fillStyle =
      r < 0.35
        ? "rgba(138, 108, 62, 0.28)"
        : r < 0.7
          ? "rgba(242, 226, 186, 0.25)"
          : "rgba(182, 152, 98, 0.24)";
    ctx.fillRect(sx, sy, 1.5 + rand() * 2.5, 1.5 + rand() * 2);
  }
  ctx.restore();

  // Soft natural border blend along dirt-to-grass transition
  ctx.save();
  drawDirtPathShape();
  ctx.strokeStyle = "rgba(154, 134, 82, 0.32)";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  // 3. Round green grass island directly beneath the Central Sakura Tree (x=+1.75, z=+1.75)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(px(1.75), pz(1.75), (1.05 / 29.64) * W, (1.05 / 14.4) * H, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#548a38";
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(122, 178, 76, 0.26)" : "rgba(52, 94, 30, 0.24)";
    ctx.fillRect(px(0.65) + rand() * ((2.2 / 29.64) * W), pz(0.65) + rand() * ((2.2 / 14.4) * H), 3, 2);
  }
  ctx.restore();

  // 4. Rich Dark-Walnut Wooden Plank Floor (나무바닥) under North PC Demo Zone & NW Voice Interaction Lounge
  // Leaves a crisp green grass border along the North edge (z=-7.20..-6.68) and West edge (x=-14.82..-14.44)!
  const drawWoodPlankArea = (x0: number, z0: number, x1: number, z1: number, baseTones: string[]) => {
    const ux0 = px(x0);
    const uz0 = pz(z0);
    const uw = px(x1) - ux0;
    const uh = pz(z1) - uz0;
    ctx.save();
    ctx.fillStyle = baseTones[0];
    ctx.fillRect(ux0, uz0, uw, uh);
    const plankH = 12;
    const rows = Math.ceil(uh / plankH);
    for (let r = 0; r < rows; r++) {
      const ry = uz0 + r * plankH;
      const rh = Math.min(plankH, uz0 + uh - ry);
      ctx.fillStyle = baseTones[r % baseTones.length];
      ctx.fillRect(ux0, ry, uw, rh);
      // Plank seam
      ctx.fillStyle = "rgba(32, 20, 12, 0.32)";
      ctx.fillRect(ux0, ry + rh - 1.5, uw, 1.5);
      // Staggered vertical plank joints
      const offset = (r % 3) * 44;
      for (let jx = ux0 + offset; jx < ux0 + uw; jx += 132) {
        ctx.fillRect(jx, ry, 1.5, rh);
      }
      // Subtle wood grain streaks
      ctx.fillStyle = "rgba(255, 224, 190, 0.045)";
      ctx.fillRect(ux0, ry + 3, uw, 2);
    }
    ctx.strokeStyle = "#3c2a1d";
    ctx.lineWidth = 3;
    ctx.strokeRect(ux0, uz0, uw, uh);
    ctx.restore();
  };

  // North PC Demo Zone + NW Interaction Lounge dark walnut plank floor
  drawWoodPlankArea(-14.42, -6.68, -1.28, -2.15, ["#614a39", "#69513f", "#5a4434", "#644c3b"]);
  // West Portico Foyer warm oak wood entryway floor
  drawWoodPlankArea(-14.36, 3.55, -10.4, 6.82, ["#9a7b58", "#a4845f", "#8f714f", "#9e7f5c"]);

  // 5. Soft scattered pink sakura petals around the central cherry blossom tree
  const tx = px(1.75);
  const tz = pz(1.75);
  for (let i = 0; i < 95; i++) {
    const a = i * 2.39996;
    const r = 38 + Math.sqrt(i) * 14;
    const x = tx + Math.cos(a) * r;
    const y = tz + Math.sin(a) * r * 0.9;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = i % 3 === 0 ? "rgba(247, 196, 212, 0.8)" : i % 3 === 1 ? "rgba(242, 159, 185, 0.75)" : "rgba(253, 227, 236, 0.8)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return toTex(c, aniso);
};

/** Authentic woven Japanese tatami mat texture with dark green cloth heri borders. */
export const makeTatamiFloorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#d5c690";
  ctx.fillRect(0, 0, 512, 512);
  // Draw 4 interlocking tatami mats
  const mats: [number, number, number, number, boolean][] = [
    [0, 0, 256, 256, true],
    [256, 0, 256, 256, false],
    [0, 256, 256, 256, false],
    [256, 256, 256, 256, true],
  ];
  for (const [x, y, w, h, horiz] of mats) {
    ctx.fillStyle = horiz ? "#d8c993" : "#cfc08a";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(135, 118, 66, 0.13)";
    if (horiz) {
      for (let yy = y; yy < y + h; yy += 4) ctx.fillRect(x, yy, w, 1.5);
    } else {
      for (let xx = x; xx < x + w; xx += 4) ctx.fillRect(xx, y, 1.5, h);
    }
    // Dark green heri border along long edges
    ctx.fillStyle = "#2f4733";
    ctx.fillRect(x, y, w, 8);
    ctx.fillRect(x, y + h - 8, w, 8);
    ctx.strokeStyle = "rgba(25, 35, 22, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  return toTex(c, aniso, [2, 1.5]);
};

/** Green-and-cream checkerboard floor tiles for the Sento (銭湯) pavilion interior. */
export const makeSentoCheckerTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  const n = 8;
  const s = 512 / n;
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? "#2c5b43" : "#e5dfc9";
      ctx.fillRect(col * s, r * s, s, s);
      ctx.strokeStyle = "rgba(30, 35, 30, 0.18)";
      ctx.strokeRect(col * s + 0.5, r * s + 0.5, s - 1, s - 1);
    }
  }
  return toTex(c, aniso, [2.5, 2]);
};

/** Warm oak wood parquet / wall panel texture. */
export const makeWoodPanelTexture = (aniso: number, dark = false, repeat: [number, number] = [2, 2]) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = dark ? "#4b3828" : "#8b6949";
  ctx.fillRect(0, 0, 512, 512);
  const planks = 8;
  const pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    ctx.fillStyle = dark
      ? i % 2 === 0
        ? "#513d2c"
        : "#463425"
      : i % 2 === 0
        ? "#93704f"
        : "#826143";
    ctx.fillRect(x + 1, 0, pw - 2, 512);
    ctx.fillStyle = "rgba(20, 12, 6, 0.25)";
    ctx.fillRect(x, 0, 2, 512);
    // Subtle vertical grain
    ctx.fillStyle = "rgba(255, 232, 200, 0.04)";
    for (let k = 0; k < 5; k++) ctx.fillRect(x + ((i * 13 + k * 11) % Math.floor(pw - 4)), 0, 1.5, 512);
  }
  return toTex(c, aniso, repeat);
};

/** Ornate tall Tasogarekan upper-story window with arched golden-oak crown, dark mullions, and parted cream curtains. */
export const makeArchedWindowTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 640);
  ctx.clearRect(0, 0, 512, 640);

  // Outer walnut window frame + arched pediment header
  ctx.fillStyle = "#6c523c";
  ctx.fillRect(34, 96, 444, 520);
  // Decorative curved arched top pediment
  ctx.beginPath();
  ctx.arc(256, 118, 178, Math.PI, 0, false);
  ctx.closePath();
  ctx.fillStyle = "#6c523c";
  ctx.fill();
  ctx.strokeStyle = "#b59668";
  ctx.lineWidth = 10;
  ctx.stroke();

  // Inner warm lit window glass
  const gg = ctx.createLinearGradient(0, 110, 0, 590);
  gg.addColorStop(0, "#4b4a4d");
  gg.addColorStop(0.45, "#686259");
  gg.addColorStop(1, "#8d7b62");
  ctx.fillStyle = gg;
  ctx.fillRect(62, 122, 388, 466);

  // Parted beige curtains draped on left & right inside glass
  ctx.fillStyle = "#e6dcc8";
  ctx.beginPath();
  ctx.moveTo(62, 122);
  ctx.lineTo(188, 122);
  ctx.quadraticCurveTo(170, 320, 96, 425);
  ctx.lineTo(132, 588);
  ctx.lineTo(62, 588);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(450, 122);
  ctx.lineTo(324, 122);
  ctx.quadraticCurveTo(342, 320, 416, 425);
  ctx.lineTo(380, 588);
  ctx.lineTo(450, 588);
  ctx.closePath();
  ctx.fill();

  // Curtain tie-backs & fold shading
  ctx.strokeStyle = "#b8a88c";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(66, 415);
  ctx.lineTo(128, 428);
  ctx.moveTo(446, 415);
  ctx.lineTo(384, 428);
  ctx.stroke();

  // Wooden window mullions (2×3 panes)
  ctx.fillStyle = "#6a513b";
  ctx.fillRect(248, 122, 16, 466);
  ctx.fillRect(62, 274, 388, 14);
  ctx.fillRect(62, 430, 388, 14);

  // Protruding sill at bottom
  ctx.fillStyle = "#8a6d52";
  ctx.fillRect(16, 586, 480, 34);
  ctx.fillStyle = "#543e2c";
  ctx.fillRect(24, 616, 464, 10);

  // Small crest emblem in pediment
  ctx.fillStyle = "#d8c08e";
  ctx.beginPath();
  ctx.arc(256, 62, 18, 0, Math.PI * 2);
  ctx.fill();

  return toTex(c, aniso);
};

/** Ground-floor multi-pane wooden window (1F East kitchen wing). */
export const makeSquareWindowTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 440);
  ctx.fillStyle = "#6a503a";
  ctx.fillRect(18, 18, 476, 396);
  const g = ctx.createLinearGradient(0, 40, 0, 390);
  g.addColorStop(0, "#75787c");
  g.addColorStop(0.5, "#8f8b81");
  g.addColorStop(1, "#6c655c");
  ctx.fillStyle = g;
  ctx.fillRect(42, 42, 428, 344);
  // Subtle diagonal window glass sheen
  ctx.fillStyle = "rgba(255, 250, 235, 0.14)";
  ctx.beginPath();
  ctx.moveTo(60, 42);
  ctx.lineTo(190, 42);
  ctx.lineTo(90, 386);
  ctx.lineTo(42, 386);
  ctx.closePath();
  ctx.fill();
  // Mullions (3×2 panes)
  ctx.fillStyle = "#684e38";
  ctx.fillRect(180, 42, 14, 344);
  ctx.fillRect(320, 42, 14, 344);
  ctx.fillRect(42, 206, 428, 14);
  // Sill
  ctx.fillStyle = "#866a50";
  ctx.fillRect(8, 392, 496, 32);
  return toTex(c, aniso);
};

/** Stained-glass French door leaf for the West Portico entrance (sky blue, lavender & warm gold diamond panes). */
export const makeStainedGlassDoorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(384, 768);
  // Soft steel-blue wooden door surround
  ctx.fillStyle = "#6a889e";
  ctx.fillRect(0, 0, 384, 768);
  ctx.strokeStyle = "#486073";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 368, 752);

  // Lower solid raised wood panel
  ctx.fillStyle = "#5a768c";
  ctx.fillRect(42, 540, 300, 180);
  ctx.strokeStyle = "#8aa7bd";
  ctx.lineWidth = 5;
  ctx.strokeRect(54, 552, 276, 156);

  // Upper stained-glass window panel
  const gx = 42;
  const gy = 46;
  const gw = 300;
  const gh = 466;
  const bg = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
  bg.addColorStop(0, "#d7eefc");
  bg.addColorStop(0.5, "#f5e3cc");
  bg.addColorStop(1, "#c8dcf5");
  ctx.fillStyle = bg;
  ctx.fillRect(gx, gy, gw, gh);

  // Colored diamond mosaic panes
  const palette = ["rgba(116,174,226,0.52)", "rgba(242,196,138,0.48)", "rgba(182,158,214,0.45)", "rgba(255,244,218,0.5)"];
  const step = 60;
  for (let y = gy; y < gy + gh; y += step) {
    for (let x = gx; x < gx + gw; x += step) {
      ctx.fillStyle = palette[((x / step + y / step) | 0) % palette.length];
      ctx.beginPath();
      ctx.moveTo(x + step / 2, y);
      ctx.lineTo(x + step, y + step / 2);
      ctx.lineTo(x + step / 2, y + step);
      ctx.lineTo(x, y + step / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(80, 96, 112, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "#4c6678";
  ctx.lineWidth = 8;
  ctx.strokeRect(gx, gy, gw, gh);

  // Brass door handle
  ctx.fillStyle = "#d9b466";
  ctx.fillRect(322, 470, 16, 68);
  return toTex(c, aniso);
};

/** Glowing white+vermilion Fareidolia logo on transparent OR on warm walnut signboard plaque. */
export const makeLogoSignTexture = (
  aniso: number,
  logo: HTMLImageElement | null,
  variant: "floating" | "walnut" | "portico",
) => {
  const { c, ctx } = makeCanvas(1024, 384);
  if (variant === "walnut") {
    // Rich dark walnut hanging wooden signboard with thin cream inner border
    const g = ctx.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, "#4c3627");
    g.addColorStop(1, "#39271b");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = "rgba(235, 218, 186, 0.55)";
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 988, 348);
  } else if (variant === "portico") {
    // Cream arched portico fascia
    ctx.fillStyle = "#f2ebdc";
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = "#b59d7a";
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 996, 356);
  } else {
    ctx.clearRect(0, 0, 1024, 384);
  }

  if (logo) {
    if (variant === "portico") {
      drawContained(ctx, logo, 96, 56, 832, 272);
    } else {
      const light = makeLightLogoCanvas(logo);
      const iw = light.width;
      const ih = light.height;
      const padX = variant === "floating" ? 36 : 96;
      const padY = variant === "floating" ? 24 : 58;
      const w = 1024 - padX * 2;
      const h = 384 - padY * 2;
      const s = Math.min(w / iw, h / ih);
      const dw = iw * s;
      const dh = ih * s;
      if (variant === "floating") {
        ctx.shadowColor = "rgba(255, 240, 215, 0.55)";
        ctx.shadowBlur = 18;
      }
      ctx.drawImage(light, (1024 - dw) / 2, (384 - dh) / 2, dw, dh);
    }
  } else {
    ctx.fillStyle = variant === "portico" ? "#2a2320" : "#ffffff";
    ctx.font = `700 96px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("파레이돌리아", 512, 170);
    ctx.font = `500 38px ${SERIF}`;
    ctx.fillText("F A R E I D O L I A", 512, 275);
  }
  return toTex(c, aniso);
};

/** Information Desk `黄昏館` brass/oak plaque texture. */
export const makeTasogarePlaqueTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 160);
  ctx.fillStyle = "#5c4532";
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = "#d9c292";
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = "#f2dfb5";
  ctx.font = `700 84px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("黄 昏 館", 256, 84);
  return toTex(c, aniso);
};

/** Cream service shutter & red circular `i` Information icon panel (front West-Center bay, 888×512 = 1.734 aspect). */
export const makeInfoWallTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(888, 512);
  ctx.fillStyle = "#efe7d6";
  ctx.fillRect(0, 0, 888, 512);
  // Horizontal clapboard grooves
  for (let y = 0; y < 512; y += 44) {
    ctx.fillStyle = "rgba(110, 90, 65, 0.16)";
    ctx.fillRect(0, y + 41, 888, 3);
  }
  // White louvered service window frame in center
  ctx.fillStyle = "#8a6d52";
  ctx.fillRect(210, 95, 360, 340);
  ctx.fillStyle = "#f7f4ec";
  ctx.fillRect(232, 117, 316, 296);
  for (let y = 135; y < 400; y += 22) {
    ctx.fillStyle = "rgba(180, 172, 158, 0.38)";
    ctx.fillRect(242, y, 296, 3);
  }
  // Red circular 'i' info badge on right side (exact 1:1 circle on 3.95 × 2.28 m wall!)
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(718, 170, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c9463e";
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = "#c9463e";
  ctx.font = `700 72px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("i", 718, 174);
  // Small golden Tasogarekan emblem on left side
  ctx.fillStyle = "#d9c292";
  ctx.beginPath();
  ctx.arc(105, 340, 26, 0, Math.PI * 2);
  ctx.fill();
  return toTex(c, aniso);
};

/** Sunlit green garden & wooden shoji/engawa doors backdrop for the Front Tatami Photo Zone. */
export const makeTatamiGardenBackdropTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(1024, 512);
  // Warm tatami room plaster side walls
  ctx.fillStyle = "#d9cca8";
  ctx.fillRect(0, 0, 1024, 512);
  // Wood pillar framing around wide central engawa sliding doors
  ctx.fillStyle = "#6c4e35";
  ctx.fillRect(0, 0, 1024, 34);
  ctx.fillRect(256, 0, 24, 512);
  ctx.fillRect(744, 0, 24, 512);

  // Center sunlit garden vista
  const gx = 280;
  const gw = 464;
  const sky = ctx.createLinearGradient(0, 34, 0, 490);
  sky.addColorStop(0, "#eef9df");
  sky.addColorStop(0.55, "#c9e8a8");
  sky.addColorStop(1, "#85b560");
  ctx.fillStyle = sky;
  ctx.fillRect(gx, 34, gw, 478);

  // Soft sunlit tree silhouettes & dappled light beams
  ctx.fillStyle = "rgba(88, 138, 60, 0.55)";
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(gx + 40 + i * 62, 130 + (i % 3) * 38, 68 + (i % 2) * 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255, 250, 210, 0.32)";
  ctx.beginPath();
  ctx.moveTo(gx + 140, 34);
  ctx.lineTo(gx + 340, 34);
  ctx.lineTo(gx + 464, 512);
  ctx.lineTo(gx + 60, 512);
  ctx.closePath();
  ctx.fill();

  // Left & right sliding shoji lattices (partially pushed open)
  for (const sx of [46, 782]) {
    ctx.fillStyle = "#f2ead5";
    ctx.fillRect(sx, 50, 196, 446);
    ctx.strokeStyle = "#8a6d4f";
    ctx.lineWidth = 6;
    ctx.strokeRect(sx, 50, 196, 446);
    for (let y = 110; y < 480; y += 64) {
      ctx.fillStyle = "#8a6d4f";
      ctx.fillRect(sx, y, 196, 4);
    }
    ctx.fillRect(sx + 96, 50, 4, 446);
  }
  return toTex(c, aniso);
};

/** Retro Japanese 2nd-floor kitchen diorama backdrop (tiled backsplash, white cabinets, stove, shelf, microwave). */
export const makeKitchenInteriorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(1024, 512);
  // Warm lit cream plaster upper wall
  ctx.fillStyle = "#f4ebd7";
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle cream-white subway tile backsplash across middle band
  ctx.fillStyle = "#ede6d6";
  ctx.fillRect(40, 160, 944, 175);
  ctx.strokeStyle = "rgba(150, 140, 122, 0.35)";
  ctx.lineWidth = 2;
  for (let y = 160; y <= 335; y += 28) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(984, y);
    ctx.stroke();
  }
  for (let x = 40; x <= 984; x += 52) {
    ctx.beginPath();
    ctx.moveTo(x, 160);
    ctx.lineTo(x, 335);
    ctx.stroke();
  }

  // Center kitchen window with mullions
  ctx.fillStyle = "#6c533c";
  ctx.fillRect(360, 40, 304, 185);
  ctx.fillStyle = "#e8f3ef";
  ctx.fillRect(378, 56, 268, 152);
  ctx.fillStyle = "#6c533c";
  ctx.fillRect(506, 56, 12, 152);
  ctx.fillRect(378, 126, 268, 10);

  // Left upper wall cabinet & microwave
  ctx.fillStyle = "#e3d9c6";
  ctx.fillRect(62, 46, 250, 122);
  ctx.strokeStyle = "#8a755c";
  ctx.lineWidth = 5;
  ctx.strokeRect(62, 46, 250, 122);
  ctx.beginPath();
  ctx.moveTo(187, 46);
  ctx.lineTo(187, 168);
  ctx.stroke();

  // Right upper shelves with mugs & jars
  ctx.fillStyle = "#826448";
  ctx.fillRect(700, 92, 260, 14);
  ctx.fillRect(700, 162, 260, 14);
  const jarColors = ["#cf5c4c", "#5d8fa6", "#e6b85c", "#749e6b", "#d98873"];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = jarColors[i];
    ctx.fillRect(718 + i * 48, 54, 28, 38);
    ctx.fillStyle = jarColors[(i + 2) % 5];
    ctx.fillRect(722 + i * 48, 126, 24, 36);
  }

  // Lower counter & white-mint cabinets across bottom
  ctx.fillStyle = "#c8b79e";
  ctx.fillRect(32, 326, 960, 22);
  ctx.fillStyle = "#e8e3d5";
  ctx.fillRect(32, 348, 960, 164);
  ctx.strokeStyle = "#9c907b";
  ctx.lineWidth = 4;
  for (let x = 32; x < 980; x += 120) {
    ctx.strokeRect(x + 8, 360, 104, 138);
    // Cabinet handle
    ctx.fillStyle = "#6c533c";
    ctx.fillRect(x + 50, 382, 20, 6);
  }
  // Red retro microwave & kettle on counter
  ctx.fillStyle = "#524a46";
  ctx.fillRect(108, 252, 132, 74);
  ctx.fillStyle = "#26282b";
  ctx.fillRect(120, 264, 82, 50);
  ctx.fillStyle = "#c7443a";
  ctx.beginPath();
  ctx.arc(620, 304, 24, 0, Math.PI * 2);
  ctx.fill();

  return toTex(c, aniso);
};

/** North-West Interaction Room cream wallpaper + dark walnut wainscot + eclectic brass-framed picture gallery (1024×648 = 1.580 aspect). */
export const makeGalleryWallTexture = (aniso: number, worldArt: HTMLImageElement | null, agfKv: HTMLImageElement | null) => {
  const { c, ctx } = makeCanvas(1024, 648);
  // Warm cream striped Victorian wallpaper (upper 65%)
  ctx.fillStyle = "#f2e7cf";
  ctx.fillRect(0, 0, 1024, 420);
  ctx.fillStyle = "rgba(180, 158, 118, 0.14)";
  for (let x = 0; x < 1024; x += 28) ctx.fillRect(x, 0, 10, 420);

  // Dark walnut wainscot lower wall (bottom 35%)
  ctx.fillStyle = "#4d3929";
  ctx.fillRect(0, 420, 1024, 228);
  ctx.fillStyle = "#6e523b";
  ctx.fillRect(0, 412, 1024, 16);
  ctx.strokeStyle = "#35261a";
  ctx.lineWidth = 5;
  for (let x = 24; x < 1000; x += 140) {
    ctx.strokeRect(x, 448, 114, 168);
  }

  // Eclectic cluster of framed paintings (matching A14_inv_4.jpg right wall!)
  const drawFrame = (x: number, y: number, w: number, h: number, img: HTMLImageElement | null, fallbackColor: string, oval = false) => {
    ctx.save();
    if (oval) {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#7a5b3b";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2 - 8, h / 2 - 8, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = fallbackColor;
      ctx.fillRect(x, y, w, h);
      if (img) drawCover(ctx, img, x, y, w, h);
    } else {
      ctx.fillStyle = "#5c422c";
      ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
      ctx.strokeStyle = "#c9a86e";
      ctx.lineWidth = 4;
      ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
      ctx.fillStyle = fallbackColor;
      ctx.fillRect(x, y, w, h);
      if (img) drawCover(ctx, img, x, y, w, h);
    }
    ctx.restore();
  };

  drawFrame(84, 72, 136, 116, worldArt, "#7ba0b8");
  drawFrame(252, 62, 104, 132, agfKv, "#c89b6e", true);
  drawFrame(392, 86, 170, 122, worldArt, "#8ca892");
  drawFrame(228, 246, 140, 102, agfKv, "#b88966");
  drawFrame(600, 68, 118, 152, agfKv, "#6e7d91");
  drawFrame(752, 98, 156, 120, worldArt, "#9fb5a0");
  drawFrame(616, 268, 112, 86, worldArt, "#8b6d52");
  return toTex(c, aniso);
};

/** Ornate classical Roman-numeral Clock Tower dial (matching world.jpg & A14_inv_3.jpg). */
export const makeClockFaceTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Outer carved bronze-cream ornamental wreath ring
  ctx.fillStyle = "#8a7052";
  ctx.beginPath();
  ctx.arc(256, 256, 244, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e6dbc4";
  ctx.beginPath();
  ctx.arc(256, 256, 226, 0, Math.PI * 2);
  ctx.fill();

  // Inner parchment dial face
  const g = ctx.createRadialGradient(256, 240, 20, 256, 256, 212);
  g.addColorStop(0, "#fdf9ee");
  g.addColorStop(1, "#e8dec6");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(256, 256, 206, 0, Math.PI * 2);
  ctx.fill();

  // Outer & inner chapter rings
  ctx.strokeStyle = "#4d3c2c";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 256, 198, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(256, 256, 136, 0, Math.PI * 2);
  ctx.stroke();

  // 60 minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30 - Math.PI / 2;
    const r0 = i % 5 === 0 ? 182 : 190;
    ctx.strokeStyle = "#4a392a";
    ctx.lineWidth = i % 5 === 0 ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * 198, 256 + Math.sin(a) * 198);
    ctx.stroke();
  }

  // Roman numerals
  const romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  ctx.fillStyle = "#3a2c20";
  ctx.font = `700 32px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  romans.forEach((txt, i) => {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    const x = 256 + Math.cos(a) * 160;
    const y = 256 + Math.sin(a) * 160;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(txt, 0, 0);
    ctx.restore();
  });

  // Ornate clock hands (10:10 aesthetic)
  ctx.strokeStyle = "#2b2017";
  ctx.lineCap = "round";
  // Hour hand
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(180, 212);
  ctx.stroke();
  // Minute hand
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(342, 166);
  ctx.stroke();
  // Center brass boss
  ctx.fillStyle = "#b8904e";
  ctx.beginPath();
  ctx.arc(256, 256, 13, 0, Math.PI * 2);
  ctx.fill();

  return toTex(c, aniso);
};

/** Crimson-maroon 3-panel Japanese Sento noren curtain reading `銭 ♨ 湯` with vertical cloth slits (768×412 = 1.864 aspect). */
export const makeSentoNorenTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(768, 412);
  ctx.clearRect(0, 0, 768, 412);

  // Top dark rod sleeve
  ctx.fillStyle = "#7a2328";
  ctx.fillRect(0, 0, 768, 52);

  // 3 hanging cloth panels with narrow slits between them
  const panels: [number, number][] = [
    [0, 248],
    [260, 248],
    [520, 248],
  ];
  for (const [px, pw] of panels) {
    const g = ctx.createLinearGradient(px, 0, px, 412);
    g.addColorStop(0, "#8f2b30");
    g.addColorStop(0.6, "#9e3137");
    g.addColorStop(1, "#7d2429");
    ctx.fillStyle = g;
    ctx.fillRect(px, 46, pw, 364);
    // Subtle woven linen texture
    ctx.fillStyle = "rgba(255, 225, 215, 0.05)";
    for (let y = 52; y < 408; y += 8) ctx.fillRect(px, y, pw, 2);
  }

  // White traditional brush typography: 銭 | ♨ | 湯
  ctx.fillStyle = "#f7f1e3";
  ctx.font = `700 132px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("銭", 124, 232);
  ctx.fillText("湯", 644, 232);

  // Center stylized hot-spring blossom emblem (♨)
  ctx.strokeStyle = "#f7f1e3";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(384, 276, 52, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (const dx of [-26, 0, 26]) {
    ctx.beginPath();
    ctx.moveTo(384 + dx, 244);
    ctx.bezierCurveTo(384 + dx - 14, 212, 384 + dx + 14, 188, 384 + dx, 158);
    ctx.stroke();
  }

  return toTex(c, aniso);
};

/** Cute cream & walnut signboard reading `샤미의 파뽑기 알바` with Shamy holding green onion motif (768×384 = 2.000 aspect). */
export const makeOnionSignTexture = (aniso: number, shamy: HTMLImageElement | null) => {
  const { c, ctx } = makeCanvas(768, 384);
  ctx.clearRect(0, 0, 768, 384);

  // Upper Shamy portrait peeking above the wooden signboard at exact source aspect
  if (shamy) {
    const sw = shamy.naturalWidth || 381;
    const sh = shamy.naturalHeight || 1024;
    const cropH = sh * 0.44;
    const dh = 228;
    const dw = Math.round(dh * (sw / cropH));
    ctx.drawImage(shamy, 0, 0, sw, cropH, Math.round(384 - dw / 2), 12, dw, dh);
  }

  // Cute green onion icon beside Shamy
  ctx.save();
  ctx.translate(292, 146);
  ctx.rotate(-0.28);
  ctx.fillStyle = "#f7f6ee";
  ctx.fillRect(-7, 10, 14, 48);
  ctx.fillStyle = "#4ea343";
  ctx.fillRect(-7, -46, 7, 58);
  ctx.fillRect(1, -38, 7, 50);
  ctx.restore();

  // Horizontal wooden-framed cream signboard banner
  ctx.fillStyle = "#6e523b";
  ctx.fillRect(46, 212, 676, 148);
  ctx.fillStyle = "#f5efdf";
  ctx.fillRect(60, 226, 648, 120);
  ctx.strokeStyle = "#b59d78";
  ctx.lineWidth = 4;
  ctx.strokeRect(70, 236, 628, 100);

  ctx.fillStyle = "#3f2e22";
  ctx.font = `700 62px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("샤미의 파뽑기 알바", 384, 288);

  return toTex(c, aniso);
};

/** North Overhead Wide LED Banner: popsicle street visual on left + luminous `파레이돌리아 FAREIDOLIA` lockup on right. */
export const makePopsicleBannerTexture = (aniso: number, popsicle: HTMLImageElement | null, logo: HTMLImageElement | null) => {
  const { c, ctx } = makeCanvas(1536, 420);
  const bg = ctx.createLinearGradient(0, 0, 1536, 0);
  bg.addColorStop(0, "#4c6c91");
  bg.addColorStop(0.58, "#31496b");
  bg.addColorStop(1, "#243754");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1536, 420);

  if (popsicle) {
    drawCover(ctx, popsicle, 0, 0, 960, 420);
    // Smooth gradient blend from art into deep navy-blue logo zone on right
    const fade = ctx.createLinearGradient(760, 0, 1000, 0);
    fade.addColorStop(0, "rgba(38, 57, 86, 0)");
    fade.addColorStop(1, "rgba(38, 57, 86, 1)");
    ctx.fillStyle = fade;
    ctx.fillRect(760, 0, 240, 420);
  }
  if (logo) {
    const light = makeLightLogoCanvas(logo);
    const s = Math.min(470 / light.width, 220 / light.height);
    const dw = light.width * s;
    const dh = light.height * s;
    ctx.drawImage(light, 960 + (540 - dw) / 2, (420 - dh) / 2, dw, dh);
  }
  return toTex(c, aniso);
};

/** Crisp aspect-covered LED screen texture for `front-led.webp` or `agf-kv.webp`. */
export const makeArtScreenTexture = (aniso: number, img: HTMLImageElement | null, w = 1024, h = 512, fallback = "#1f2633") => {
  const { c, ctx } = makeCanvas(w, h);
  ctx.fillStyle = fallback;
  ctx.fillRect(0, 0, w, h);
  if (img) drawCover(ctx, img, 0, 0, w, h);
  return toTex(c, aniso);
};

/** Glowing Korean demo build monitor screen for the 16 PC Demo Zone stations. */
export const makeDemoScreenTexture = (aniso: number, agfKv: HTMLImageElement | null) => {
  const { c, ctx } = makeCanvas(512, 288);
  ctx.fillStyle = "#1d2738";
  ctx.fillRect(0, 0, 512, 288);
  if (agfKv) drawCover(ctx, agfKv, 0, 0, 512, 288);
  // Subtle in-game HUD dialogue bar overlay at bottom
  ctx.fillStyle = "rgba(18, 22, 32, 0.72)";
  ctx.fillRect(24, 212, 464, 58);
  ctx.strokeStyle = "rgba(245, 228, 190, 0.65)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 212, 464, 58);
  ctx.fillStyle = "#f7eed8";
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText("파레이돌리아 · 한국어 최초 시연 빌드", 42, 246);
  return toTex(c, aniso);
};

/** Full-height transparent character standee cutout (`minie`, `ohana`, `shamy`) with crisp white standee contour. */
export const makeStandeeTexture = (aniso: number, img: HTMLImageElement | null, fallbackName: string) => {
  const { c, ctx } = makeCanvas(512, 1024);
  ctx.clearRect(0, 0, 512, 1024);
  if (img) {
    // Subtle white PVC standee edge glow behind character
    ctx.save();
    ctx.shadowColor = "rgba(255, 255, 255, 0.92)";
    ctx.shadowBlur = 10;
    drawContained(ctx, img, 24, 16, 464, 996);
    ctx.restore();
    drawContained(ctx, img, 24, 16, 464, 996);
  } else {
    ctx.fillStyle = "#e8dfd0";
    ctx.fillRect(140, 120, 232, 860);
    ctx.fillStyle = "#3a2e25";
    ctx.font = `700 44px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(fallbackName, 256, 520);
  }
  return toTex(c, aniso);
};
