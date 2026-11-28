import { Suspense, useEffect, useMemo, useState } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { MapData } from "../maps/types";
import { A02_DEMO_ROW_XS } from "./a02Layout";
import { debug } from "./DebugInspector";

type Booth = MapData["booths"][number];

const LOGO_EN_SRC = "/maps/agf-2026/booths/a02/logo-en.svg";
const LOGO_KO_SRC = "/maps/agf-2026/booths/a02/logo-ko.svg";
const LOGO_ELEMENTA_SRC = "/maps/agf-2026/logos/A02.webp";
const PEGASUS_GLB_SRC = "/maps/agf-2026/booths/a02/pegasus.glb";

/** Official Silver Palace character IDs matched against the two sneak-peek renders (9 tapestries + 4 standees). */
const CHAR_IDS = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11] as const;
type CharId = (typeof CHAR_IDS)[number];

/** Exact hanging tapestry slots matched from both sneak-peek renders (5 on back -z truss, 4 staggered on front +z truss). */
const BACK_TAPESTRIES: readonly { x: number; id: CharId; label: string; topTint: string }[] = [
  { x: 8.0, id: 11, label: "벤담", topTint: "#3e3c78" },
  { x: 4.0, id: 8, label: "붉은 장미", topTint: "#8c3342" },
  { x: 0.0, id: 4, label: "신데렐라", topTint: "#b8642c" },
  { x: -4.0, id: 6, label: "퍼소", topTint: "#4a5244" },
  { x: -8.0, id: 10, label: "렉스", topTint: "#343e52" },
];
const FRONT_TAPESTRIES: readonly { x: number; id: CharId; label: string; topTint: string }[] = [
  { x: 6.0, id: 9, label: "그라티아", topTint: "#7fa4b0" },
  { x: 2.0, id: 1, label: "탐정 (남)", topTint: "#383e7c" },
  { x: -2.0, id: 0, label: "탐정 (여)", topTint: "#3e4280" },
  { x: -6.0, id: 2, label: "알프", topTint: "#b85652" },
];

type OfficialAssets = {
  en: HTMLImageElement | null;
  ko: HTMLImageElement | null;
  elementa: HTMLImageElement | null;
  chars: Partial<Record<CharId, HTMLImageElement>>;
};

const useOfficialAssets = (): OfficialAssets => {
  const [assets, setAssets] = useState<OfficialAssets>({ en: null, ko: null, elementa: null, chars: {} });
  useEffect(() => {
    let live = true;
    const load = (url: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
    Promise.all([
      load(LOGO_EN_SRC),
      load(LOGO_KO_SRC),
      load(LOGO_ELEMENTA_SRC),
      ...CHAR_IDS.map((id) => load(`/maps/agf-2026/booths/a02/chars/${id}.webp`)),
    ]).then(([en, ko, elementa, ...loadedChars]) => {
      if (!live) return;
      const chars: Partial<Record<CharId, HTMLImageElement>> = {};
      CHAR_IDS.forEach((id, i) => {
        if (loadedChars[i]) chars[id] = loadedChars[i]!;
      });
      setAssets({ en, ko, elementa, chars });
    });
    return () => {
      live = false;
    };
  }, []);
  return assets;
};

/** Draws `img` fitted inside `(x, y, w, h)` preserving aspect ratio. */
const drawContained = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
};

/** Renders a silhouette-tinted copy of `img` fitted with padding `(padX, padY)`. */
const tintLogoCanvas = (img: HTMLImageElement, color: string, w: number, h: number, padX: number, padY: number) => {
  const { c, ctx } = makeCanvas(w, h);
  drawContained(ctx, img, padX, padY, w - padX * 2, h - padY * 2);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
};

const TAG = (what: string, detail?: string, note = "@SilverPalace_KO AGF 2026 부스 조감도·평면도 기반") =>
  debug({
    what,
    source: "임의",
    ref: detail ? `booth A02 (${detail})` : "booth A02",
    component: "A02Booth.tsx",
    note,
  });

const FONT_STACK = `"boken-labels", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;

/* ----------------------------------------------------------- canvas textures ----------------------------------------------------------- */

const makeCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
};

const toTex = (c: HTMLCanvasElement, aniso: number) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, aniso);
  return t;
};

/** Subtle neutral polished exhibition floor for A02 footprint (no fabricated navy/gold frame). */
const makeFloorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = "#c8cdd4";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "rgba(90, 98, 112, 0.12)";
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  return toTex(c, aniso);
};

/** Curved wide Main Stage LED screen matching the exact visual in the left sneak-peek render. */
const makeLedScreenTexture = (aniso: number, logoKo: HTMLImageElement | null) => {
  const { c, ctx } = makeCanvas(2048, 768);
  const bg = ctx.createLinearGradient(0, 0, 0, 768);
  bg.addColorStop(0, "#10215e");
  bg.addColorStop(0.45, "#1b40b2");
  bg.addColorStop(0.84, "#2d64e0");
  bg.addColorStop(1, "#326ae6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 2048, 768);

  // Subtle deep ultramarine edge vignette + luminous cobalt nebula clouds
  const vig = ctx.createRadialGradient(1040, 380, 320, 1040, 380, 1220);
  vig.addColorStop(0, "rgba(62, 122, 245, 0.28)");
  vig.addColorStop(0.65, "rgba(22, 50, 148, 0.12)");
  vig.addColorStop(1, "rgba(8, 18, 72, 0.56)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 2048, 768);

  // Sample Catmull-Rom spline for smooth variable-width Liquid Silver ribbons
  const sampleSpline = (pts: [number, number][], steps = 16): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };

  /** Variable-width filled liquid energy ribbon (swells organically along curves and tapers cleanly at ends). */
  const drawLiquidRibbon = (
    pts: [number, number][],
    baseW: number,
    color: string,
    blur: number,
    widthFn: (t: number) => number = (t) => 0.35 + 0.65 * Math.sin(t * Math.PI),
  ) => {
    const sp = sampleSpline(pts, 14);
    const leftEdge: [number, number][] = [];
    const rightEdge: [number, number][] = [];
    const n = sp.length;
    for (let i = 0; i < n; i++) {
      const prev = sp[Math.max(0, i - 1)];
      const next = sp[Math.min(n - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const hw = Math.max(0.8, (baseW * widthFn(i / (n - 1))) / 2);
      leftEdge.push([sp[i][0] + nx * hw, sp[i][1] + ny * hw]);
      rightEdge.push([sp[i][0] - nx * hw, sp[i][1] - ny * hw]);
    }
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = "#9ad8ff";
    ctx.shadowBlur = blur;
    ctx.beginPath();
    ctx.moveTo(leftEdge[0][0], leftEdge[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(leftEdge[i][0], leftEdge[i][1]);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(rightEdge[i][0], rightEdge[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return sp;
  };

  // --- BIG FLOW MATCHED DIRECTLY TO img2 STAGE SCREEN ---
  // 1. Left-to-center sweeping Liquid Silver arch (far-left -> high arch -> plunging under eclipse -> curling up right rim)
  const leftMain: [number, number][] = [
    [-20, 325],
    [135, 160],
    [390, 92],
    [665, 132],
    [820, 345],
    [910, 512],
    [1048, 488],
    [1145, 392],
  ];
  const leftUpper: [number, number][] = [
    [150, -10],
    [380, 52],
    [675, 92],
    [860, 295],
    [965, 458],
    [1112, 422],
  ];
  const leftFork: [number, number][] = [
    [-20, 220],
    [185, 208],
    [418, 125],
    [620, 198],
    [770, 392],
    [885, 538],
    [1058, 505],
  ];
  const leftWisp: [number, number][] = [
    [-15, 435],
    [220, 265],
    [455, 378],
    [685, 455],
    [845, 532],
  ];

  // 2. Massive bottom-center -> top-right surging Liquid Silver river (signature diagonal of img2!)
  const rightMain: [number, number][] = [
    [1125, 780],
    [1245, 622],
    [1440, 478],
    [1665, 338],
    [1840, 165],
    [1955, -15],
  ];
  const rightSub: [number, number][] = [
    [1225, 780],
    [1375, 592],
    [1590, 428],
    [1790, 245],
    [1925, 85],
    [2015, -15],
  ];
  const rightInner: [number, number][] = [
    [1070, 488],
    [1245, 462],
    [1455, 412],
    [1665, 298],
    [1835, 138],
    [1915, -15],
  ];
  const rightBranch: [number, number][] = [
    [1440, 478],
    [1660, 392],
    [1865, 355],
    [2060, 420],
  ];

  // 3. Upper-right glowing secondary orb + curving comet tail
  const orbTail: [number, number][] = [
    [1445, 165],
    [1525, 122],
    [1592, 52],
    [1630, -15],
  ];

  const surgeProfile = (t: number) => 0.45 + 0.85 * Math.sin(t * Math.PI * 0.85) + 0.35 * Math.pow(t, 2);
  const archProfile = (t: number) => 0.32 + 0.88 * Math.sin(t * Math.PI) * (0.8 + 0.25 * Math.cos(t * Math.PI * 3));

  // Pass 1: Broad icy-cyan atmospheric liquid aura
  const spLeft = drawLiquidRibbon(leftMain, 96, "rgba(118, 202, 255, 0.42)", 36, archProfile);
  drawLiquidRibbon(leftUpper, 52, "rgba(118, 202, 255, 0.34)", 26, archProfile);
  drawLiquidRibbon(leftFork, 54, "rgba(130, 208, 255, 0.32)", 24, archProfile);
  drawLiquidRibbon(leftWisp, 26, "rgba(120, 196, 255, 0.24)", 18);
  const spRight = drawLiquidRibbon(rightMain, 118, "rgba(122, 206, 255, 0.46)", 40, surgeProfile);
  const spRightSub = drawLiquidRibbon(rightSub, 82, "rgba(135, 212, 255, 0.38)", 32, surgeProfile);
  drawLiquidRibbon(rightInner, 44, "rgba(125, 202, 255, 0.3)", 24, surgeProfile);
  drawLiquidRibbon(rightBranch, 28, "rgba(115, 195, 255, 0.24)", 18);
  drawLiquidRibbon(orbTail, 54, "rgba(148, 212, 255, 0.44)", 24);

  // Pass 2: Bright liquid-silver milky core
  drawLiquidRibbon(leftMain, 42, "rgba(222, 245, 255, 0.86)", 14, archProfile);
  drawLiquidRibbon(leftUpper, 20, "rgba(220, 244, 255, 0.78)", 10, archProfile);
  drawLiquidRibbon(leftFork, 22, "rgba(218, 242, 255, 0.76)", 10, archProfile);
  drawLiquidRibbon(leftWisp, 9, "rgba(210, 238, 255, 0.52)", 6);
  drawLiquidRibbon(rightMain, 54, "rgba(228, 247, 255, 0.9)", 16, surgeProfile);
  drawLiquidRibbon(rightSub, 32, "rgba(222, 244, 255, 0.82)", 12, surgeProfile);
  drawLiquidRibbon(rightInner, 16, "rgba(216, 240, 255, 0.72)", 8, surgeProfile);
  drawLiquidRibbon(rightBranch, 10, "rgba(206, 234, 255, 0.56)", 6);
  drawLiquidRibbon(orbTail, 24, "rgba(232, 246, 255, 0.85)", 10);

  // Pass 3: Blazing pure-white hot energy filaments
  drawLiquidRibbon(leftMain, 14, "rgba(255, 255, 255, 0.96)", 4, archProfile);
  drawLiquidRibbon(leftUpper, 6, "rgba(255, 255, 255, 0.88)", 3, archProfile);
  drawLiquidRibbon(leftFork, 7, "rgba(255, 255, 255, 0.85)", 3, archProfile);
  drawLiquidRibbon(rightMain, 18, "rgba(255, 255, 255, 0.98)", 5, surgeProfile);
  drawLiquidRibbon(rightSub, 11, "rgba(255, 255, 255, 0.9)", 3, surgeProfile);
  drawLiquidRibbon(orbTail, 10, "rgba(255, 255, 255, 0.95)", 3);

  // 4. Upper-right glowing orb (x=1445, y=165)
  ctx.save();
  const orbGlow = ctx.createRadialGradient(1445, 165, 10, 1445, 165, 96);
  orbGlow.addColorStop(0, "rgba(255, 253, 255, 1)");
  orbGlow.addColorStop(0.32, "rgba(238, 236, 255, 0.92)");
  orbGlow.addColorStop(0.62, "rgba(160, 210, 255, 0.42)");
  orbGlow.addColorStop(1, "rgba(80, 145, 255, 0)");
  ctx.fillStyle = orbGlow;
  ctx.beginPath();
  ctx.arc(1445, 165, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Central Gargantua-style gravitational lensing black hole (x=1040, y=336)
  const ex = 1040;
  const ey = 336;
  ctx.save();
  // Warm golden-peach outer corona + cool blue outer aura
  const corona = ctx.createRadialGradient(ex, ey, 68, ex, ey, 210);
  corona.addColorStop(0, "rgba(255, 250, 234, 0.96)");
  corona.addColorStop(0.28, "rgba(255, 212, 168, 0.86)");
  corona.addColorStop(0.55, "rgba(148, 198, 255, 0.34)");
  corona.addColorStop(1, "rgba(24, 60, 168, 0)");
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(ex, ey, 210, 0, Math.PI * 2);
  ctx.fill();

  // Flared horizontal accretion disk curving UP over the black hole like a glowing golden-white bell arch!
  const drawBellArch = (w: number, color: string, blur: number, yPeak: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.shadowColor = "#ffdcb0";
    ctx.shadowBlur = blur;
    ctx.beginPath();
    ctx.moveTo(380, ey + 4);
    ctx.bezierCurveTo(790, ey + 4, 865, yPeak, ex, yPeak);
    ctx.bezierCurveTo(1215, yPeak, 1290, ey + 4, 1700, ey + 4);
    ctx.stroke();
    ctx.restore();
  };
  drawBellArch(38, "rgba(255, 208, 162, 0.45)", 28, 192);
  drawBellArch(18, "rgba(255, 244, 224, 0.88)", 12, 200);
  drawBellArch(6, "rgba(255, 255, 255, 0.98)", 4, 204);

  // Sharp horizontal equatorial flare line passing through the eclipse
  const flare = ctx.createLinearGradient(340, ey + 4, 1740, ey + 4);
  flare.addColorStop(0, "rgba(255,255,255,0)");
  flare.addColorStop(0.28, "rgba(215,238,255,0.65)");
  flare.addColorStop(0.5, "rgba(255,252,240,0.98)");
  flare.addColorStop(0.72, "rgba(215,238,255,0.65)");
  flare.addColorStop(1, "rgba(255,255,255,0)");
  ctx.strokeStyle = flare;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(340, ey + 4);
  ctx.lineTo(1740, ey + 4);
  ctx.stroke();

  // Thick luminous oval lensing ring + deep dark cosmic indigo core
  ctx.shadowColor = "#ffe4bc";
  ctx.shadowBlur = 24;
  ctx.strokeStyle = "#fff9ee";
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.ellipse(ex, ey, 84, 96, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowBlur = 0;
  const coreGrad = ctx.createRadialGradient(ex - 12, ey - 14, 10, ex, ey, 84);
  coreGrad.addColorStop(0, "#1c2458");
  coreGrad.addColorStop(0.65, "#111640");
  coreGrad.addColorStop(1, "#0b1030");
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.ellipse(ex, ey, 72, 82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Liquid Silver droplets & splashes concentrated along the sweeping ribbons + cosmic stars
  let seed = 77;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const splashCurves = [spLeft, spRight, spRightSub];
  for (const curve of splashCurves) {
    for (let i = 0; i < 85; i++) {
      const [bx, by] = curve[Math.floor(rnd() * curve.length)];
      const spread = (rnd() - 0.5 + (rnd() - 0.5)) * 155;
      const spreadY = (rnd() - 0.5 + (rnd() - 0.5)) * 125;
      const r = rnd() > 0.78 ? 5 + rnd() * 7 : 2 + rnd() * 3.5;
      ctx.fillStyle = `rgba(240, 249, 255, ${0.55 + rnd() * 0.45})`;
      ctx.beginPath();
      ctx.arc(bx + spread, by + spreadY, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 320; i++) {
    const sx = rnd() * 2048;
    const sy = rnd() * 640;
    ctx.fillStyle = `rgba(236, 246, 255, ${0.24 + rnd() * 0.72})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1 + rnd() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Official Korean title glowing beneath the central eclipse (visible in left render)
  ctx.save();
  ctx.shadowColor = "#9ad8ff";
  ctx.shadowBlur = 16;
  ctx.globalAlpha = 0.9;
  if (logoKo) {
    drawContained(ctx, logoKo, 884, 488, 310, 102);
  } else {
    ctx.font = `700 46px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f5faff";
    ctx.fillText("실버 팰리스", ex, 534);
  }
  ctx.restore();

  // 8. Soft atmospheric Silvernia Victorian skyline (cool silvery-blue left + warm golden-amber glowing spires right!)
  // Soft cyan-white horizon mist blending the lower edge
  const mist = ctx.createLinearGradient(0, 580, 0, 768);
  mist.addColorStop(0, "rgba(130, 186, 255, 0)");
  mist.addColorStop(0.65, "rgba(155, 206, 255, 0.28)");
  mist.addColorStop(1, "rgba(210, 232, 255, 0.48)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 580, 2048, 188);

  const drawSkylineRange = (xStart: number, xEnd: number, warmRight: boolean) => {
    let bx = xStart;
    while (bx < xEnd) {
      const bw = 26 + rnd() * 52;
      const bh = (warmRight ? 72 : 52) + rnd() * (warmRight ? 118 : 88);
      const yTop = 768 - bh;
      const g = ctx.createLinearGradient(0, yTop - 36, 0, 768);
      if (warmRight && rnd() > 0.34) {
        g.addColorStop(0, "rgba(255, 224, 148, 0.86)");
        g.addColorStop(0.55, "rgba(232, 182, 108, 0.82)");
        g.addColorStop(1, "rgba(128, 152, 228, 0.88)");
      } else if (warmRight) {
        g.addColorStop(0, "rgba(170, 186, 245, 0.78)");
        g.addColorStop(1, "rgba(110, 145, 226, 0.88)");
      } else {
        g.addColorStop(0, "rgba(196, 226, 255, 0.74)");
        g.addColorStop(1, "rgba(124, 178, 246, 0.84)");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx, 768);
      ctx.lineTo(bx, yTop);
      if (rnd() > 0.48) {
        ctx.lineTo(bx + bw * 0.5, yTop - 22 - rnd() * 44);
        ctx.lineTo(bx + bw - 2, yTop);
      } else {
        ctx.lineTo(bx + bw - 2, yTop);
      }
      ctx.lineTo(bx + bw - 2, 768);
      ctx.closePath();
      ctx.fill();
      // Soft glowing spire windows on warm golden right skyline
      if (warmRight && rnd() > 0.3) {
        ctx.fillStyle = "rgba(255, 246, 206, 0.65)";
        for (let wy = yTop + 18; wy < 748; wy += 22) {
          for (let wx = bx + 7; wx < bx + bw - 10; wx += 14) {
            if (rnd() > 0.45) ctx.fillRect(wx, wy, 5, 9);
          }
        }
      }
      bx += bw;
    }
  };
  drawSkylineRange(0, 780, false);
  drawSkylineRange(1360, 2048, true);
  return toTex(c, aniso);
};

/** Freestanding glowing official English "SILVER PALACE" logo (exact native 6.558:1 aspect ratio, zero distortion). */
const makeStageLogoTexture = (aniso: number, logoEn: HTMLImageElement | null) => {
  const W = 1312;
  const H = 200;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (logoEn) {
    const rim = tintLogoCanvas(logoEn, "#1a2240", W, H, 20, 14);
    ctx.globalAlpha = 0.72;
    for (const [dx, dy] of [
      [-3, 0],
      [3, 0],
      [0, -3],
      [0, 3],
      [0, 5],
    ]) {
      ctx.drawImage(rim, dx, dy);
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = "#d6ecff";
    ctx.shadowBlur = 16;
    drawContained(ctx, logoEn, 20, 14, W - 40, H - 28);
  } else {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 18;
    ctx.font = `700 84px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("SILVER PALACE", W / 2, H / 2);
  }
  ctx.restore();
  return toTex(c, aniso);
};

/** Outer part of canopy extension wing: opaque white panel with fine even transverse ribs. */
const makeExtWhiteTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(1024, 128);
  ctx.fillStyle = "#f4f5f7";
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = "rgba(130, 140, 158, 0.22)";
  for (let x = 0; x < 1024; x += 12) ctx.fillRect(x, 0, 3, 128);
  ctx.fillStyle = "#d4dae4";
  ctx.fillRect(0, 0, 1024, 5);
  ctx.fillRect(0, 123, 1024, 5);
  return toTex(c, aniso);
};

/** Inner part of canopy extension wing: translucent sky-blue gridded glass strip. */
const makeExtBlueTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(1024, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#d9eefc");
  g.addColorStop(0.5, "#bfe1f8");
  g.addColorStop(1, "#a6d2f2");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 128);
  ctx.strokeStyle = "rgba(44, 62, 92, 0.42)";
  ctx.lineWidth = 3;
  for (let x = 0; x <= 1024; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.lineWidth = 2.5;
  for (const y of [4, 64, 124]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  return toTex(c, aniso);
};

/** Freestanding white official channel-letter signs at exact native aspect ratio (KO 3.077:1, ElementA 5.021:1). */
const makeChannelSignTexture = (kind: "silver-palace" | "elementa", aniso: number, img: HTMLImageElement | null) => {
  const W = 1024;
  const H = kind === "silver-palace" ? 333 : 204;
  const padX = 24;
  const padY = 14;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (img) {
    const rim = tintLogoCanvas(img, "#232a3e", W, H, padX, padY);
    const white = tintLogoCanvas(img, "#ffffff", W, H, padX, padY);
    ctx.globalAlpha = 0.72;
    for (const [dx, dy] of [
      [-4, 0],
      [4, 0],
      [0, -4],
      [0, 5],
    ]) {
      ctx.drawImage(rim, dx, dy);
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = "#e6f2ff";
    ctx.shadowBlur = 14;
    ctx.drawImage(white, 0, 0);
  } else {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#e6f2ff";
    ctx.shadowBlur = 16;
    ctx.font = kind === "silver-palace" ? `700 148px ${FONT_STACK}` : `700 124px "Segoe UI", Arial, sans-serif`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#2b3248";
    const label = kind === "silver-palace" ? "실버 팰리스" : "ElementA";
    ctx.strokeText(label, W / 2, H / 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(label, W / 2, H / 2);
  }
  ctx.restore();
  return toTex(c, aniso);
};

/**
 * Heightened half-cylinder interior sky-blue ceiling texture:
 * - Evenly divided into longitudinal strips parallel to the cylinder's cut axis (X).
 * - Along both lower flanks: bottom-semicircle arches (`∪`, radius r) placed at 1n,
 *   plus offset 1n+0.5 bottom-semicircles with the parts occluded by filled 1n semicircles removed,
 *   and `| | |` vertical parallel bar clusters between the semicircles (matching canopy_left & canopy_right).
 */
const makeCanopyInteriorTexture = (aniso: number) => {
  // 25.6 m length vs ~7.67 m half-ellipse arc -> 2048×616 gives ~80 px/m on both axes so semicircles stay true circles in 3D.
  const W = 2048;
  const H = 616;
  const { c, ctx } = makeCanvas(W, H);
  // Symmetric sky-blue gradient (brightest near arch crown v=0.5, deeper blue near both lower edges v=0,1)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#9bc6e8");
  g.addColorStop(0.25, "#c4e1f7");
  g.addColorStop(0.5, "#eef7fe");
  g.addColorStop(0.75, "#c4e1f7");
  g.addColorStop(1, "#9bc6e8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Evenly spaced longitudinal division lines parallel to the cut axis (X) — 12 even strips across the arch
  ctx.strokeStyle = "rgba(42, 62, 96, 0.42)";
  ctx.lineWidth = 3.5;
  const strips = 12;
  for (let i = 1; i < strips; i++) {
    const y = (i / strips) * H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Offscreen transparent layer for Victorian ironwork so `destination-out` occlusion keeps the blue strips intact
  const { c: iron, ctx: ic } = makeCanvas(W, H);
  const bays = 8;
  const P = W / bays; // 256 px per bay
  const r = P * 0.5; // 128 px: 1n spans [-r, +r], 1n+0.5 overlaps halfway & pokes out cleanly at junctions

  // Draw one flank's overlapping bottom-semicircle pattern (`down = +1` for front flank near y=H, `-1` for back flank near y=0)
  const drawFlankPattern = (down: 1 | -1) => {
    const cy = down === 1 ? H - r - 8 : r + 8;
    const a0 = down === 1 ? 0 : Math.PI;
    const a1 = down === 1 ? Math.PI : Math.PI * 2;

    // 1. Draw the 1n + 0.5 bottom-semicircles first (behind the 1n semicircles)
    ic.save();
    ic.globalCompositeOperation = "source-over";
    ic.strokeStyle = "rgba(28, 36, 54, 0.82)";
    ic.lineWidth = 5;
    for (let n = -1; n <= bays; n++) {
      const cx = (n + 0.5) * P;
      ic.beginPath();
      ic.arc(cx, cy, r, a0, a1);
      ic.stroke();
    }

    // 2. Occlude any part of the 1n + 0.5 semicircles hidden inside filled 1n semicircles
    ic.globalCompositeOperation = "destination-out";
    ic.fillStyle = "#000000";
    for (let n = -1; n <= bays + 1; n++) {
      const cx = n * P;
      ic.beginPath();
      ic.arc(cx, cy, r, a0, a1);
      ic.closePath();
      ic.fill();
    }

    // 3. Stroke the 1n bottom-semicircles on top
    ic.globalCompositeOperation = "source-over";
    ic.strokeStyle = "rgba(24, 32, 48, 0.9)";
    ic.lineWidth = 6;
    for (let n = -1; n <= bays + 1; n++) {
      const cx = n * P;
      ic.beginPath();
      ic.arc(cx, cy, r, a0, a1);
      ic.stroke();
    }
    ic.restore();
  };

  drawFlankPattern(1);
  drawFlankPattern(-1);

  // 4. Vertical parallel bar clusters `| | |` between the 1n semicircles (at every 1n + 0.5 junction)
  ic.save();
  ic.globalCompositeOperation = "source-over";
  for (let n = 0; n < bays; n++) {
    const bx = (n + 0.5) * P;
    for (const [dx, lw, alpha] of [
      [-14, 3, 0.65],
      [0, 5, 0.85],
      [14, 3, 0.65],
    ] as const) {
      ic.strokeStyle = `rgba(26, 34, 52, ${alpha})`;
      ic.lineWidth = lw;
      ic.beginPath();
      ic.moveTo(bx + dx, 0);
      ic.lineTo(bx + dx, H);
      ic.stroke();
    }
  }
  ic.restore();

  ctx.drawImage(iron, 0, 0);
  return toTex(c, aniso);
};

/**
 * Official hanging character tapestry texture matching both sneak-peek renders:
 * Character-tinted top gradient fading into crisp pure white at the bottom, with the official full-body character art.
 */
const makeTapestryTexture = (topTint: string, img: HTMLImageElement | null, aniso: number) => {
  const W = 360;
  const H = 640;
  const { c, ctx } = makeCanvas(W, H);
  // Crisp white base with soft character-themed gradient across the upper half (matches right_banners_4x & left_banners_3x)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, topTint);
  g.addColorStop(0.28, `${topTint}88`);
  g.addColorStop(0.58, "#f7f8fb");
  g.addColorStop(1, "#ffffff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (img) {
    drawContained(ctx, img, 12, 18, W - 24, H - 72);
  }
  // Subtle bottom hairline accent
  ctx.fillStyle = `${topTint}55`;
  ctx.fillRect(28, H - 30, W - 56, 3);
  return toTex(c, aniso);
};

/**
 * Zone 6 Center Gallery Exhibition Wall (exact match to center of right sneak-peek render):
 * Crisp rectangular grid of framed artworks, posters & info cards on a clean cream-white gallery board.
 */
const makeGalleryWallTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(1536, 512);
  ctx.fillStyle = "#f2eee5";
  ctx.fillRect(0, 0, 1536, 512);

  // Clean arranged collage of rectangular framed artworks & info panels (no red strings, no invented header)
  const cards: { x: number; y: number; w: number; h: number; bg: string; art: string }[] = [
    { x: 34, y: 34, w: 200, h: 260, bg: "#ffffff", art: "#36467a" },
    { x: 34, y: 312, w: 200, h: 166, bg: "#faf6ec", art: "#8c6b48" },
    { x: 252, y: 34, w: 164, h: 196, bg: "#ffffff", art: "#9e3848" },
    { x: 252, y: 248, w: 164, h: 230, bg: "#f9f7f2", art: "#3b5954" },
    { x: 434, y: 34, w: 254, h: 214, bg: "#ffffff", art: "#283561" },
    { x: 434, y: 266, w: 120, h: 212, bg: "#faf6ed", art: "#7a537f" },
    { x: 568, y: 266, w: 120, h: 212, bg: "#ffffff", art: "#b88a4d" },
    { x: 706, y: 34, w: 218, h: 292, bg: "#ffffff", art: "#2f4178" },
    { x: 706, y: 344, w: 218, h: 134, bg: "#f7f4ec", art: "#55648c" },
    { x: 942, y: 34, w: 176, h: 168, bg: "#ffffff", art: "#a64c5a" },
    { x: 942, y: 220, w: 176, h: 258, bg: "#faf7f0", art: "#3e4e73" },
    { x: 1136, y: 34, w: 184, h: 248, bg: "#ffffff", art: "#7e6542" },
    { x: 1136, y: 300, w: 184, h: 178, bg: "#faf6ec", art: "#344d66" },
    { x: 1338, y: 34, w: 164, h: 204, bg: "#ffffff", art: "#624678" },
    { x: 1338, y: 256, w: 164, h: 222, bg: "#f9f6ef", art: "#2b3b5e" },
  ];

  cards.forEach((cd, i) => {
    ctx.fillStyle = "rgba(40, 35, 28, 0.14)";
    ctx.fillRect(cd.x + 3, cd.y + 4, cd.w, cd.h);
    ctx.fillStyle = cd.bg;
    ctx.fillRect(cd.x, cd.y, cd.w, cd.h);
    ctx.strokeStyle = "#cfc5b4";
    ctx.lineWidth = 2;
    ctx.strokeRect(cd.x, cd.y, cd.w, cd.h);
    // Framed illustration area
    const pad = 10;
    const artH = cd.h * (i % 3 === 1 ? 0.56 : 0.72);
    ctx.fillStyle = cd.art;
    ctx.fillRect(cd.x + pad, cd.y + pad, cd.w - pad * 2, artH);
    // Soft highlight band inside artwork
    ctx.fillStyle = "rgba(255, 246, 224, 0.28)";
    ctx.fillRect(cd.x + pad + 10, cd.y + pad + 10, (cd.w - pad * 2) * 0.45, artH * 0.45);
    // Subtle caption lines below artwork
    ctx.fillStyle = "#8a8072";
    const ty = cd.y + pad + artH + 14;
    if (ty + 10 < cd.y + cd.h) ctx.fillRect(cd.x + pad, ty, (cd.w - pad * 2) * 0.75, 5);
    if (ty + 24 < cd.y + cd.h) ctx.fillRect(cd.x + pad, ty + 12, (cd.w - pad * 2) * 0.5, 4);
  });

  // Thin warm-gold outer molding frame matching right render
  ctx.strokeStyle = "#b59d78";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 1522, 498);
  return toTex(c, aniso);
};

/** Life-size die-cut foamboard character standee texture using official character art with crisp white outline. */
const makeStandeeTexture = (img: HTMLImageElement | null, aniso: number) => {
  const W = 400;
  const H = 640;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  if (img) {
    // Crisp white foamboard die-cut halo around the official character silhouette
    const halo = tintLogoCanvas(img, "#f7f8fc", W, H, 18, 14);
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.drawImage(halo, Math.cos(ang) * 7, Math.sin(ang) * 7);
    }
    drawContained(ctx, img, 18, 14, W - 36, H - 28);
  }
  return toTex(c, aniso);
};

/** Zone 3 Silvernia Station: dark green Victorian side timetable bay (left & right of center arch in left render). */
const makeStationSideBoardTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(384, 512);
  ctx.fillStyle = "#162d26";
  ctx.fillRect(0, 0, 384, 512);
  ctx.strokeStyle = "#2d5247";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 364, 492);
  // Glowing pale-sage timetable rows (clearly visible in left render!)
  ctx.fillStyle = "rgba(198, 224, 208, 0.72)";
  ctx.fillRect(42, 46, 300, 26);
  ctx.fillStyle = "rgba(182, 206, 190, 0.48)";
  for (let i = 0; i < 11; i++) {
    ctx.fillRect(42, 98 + i * 32, 165, 10);
    ctx.fillRect(230, 98 + i * 32, 112, 10);
  }
  return toTex(c, aniso);
};

/** Zone 3 Silvernia Station: tall central vertical character poster visible inside the green center arch. */
const makeStationCenterPosterTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(384, 640);
  const g = ctx.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, "#242c54");
  g.addColorStop(0.5, "#5c4d7a");
  g.addColorStop(1, "#2a1f3d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 384, 640);
  const h = ctx.createRadialGradient(192, 260, 20, 192, 260, 180);
  h.addColorStop(0, "rgba(255, 240, 210, 0.75)");
  h.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, 384, 640);
  // Ornate arch motif inside poster
  ctx.strokeStyle = "#dfd2b0";
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 348, 604);
  ctx.fillStyle = "#f2efe8";
  ctx.font = `700 32px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText("SILVER PALACE", 192, 578);
  return toTex(c, aniso);
};

/** Zone 5 Demo Zone semi-circular pale silver-lavender crest sign with official Korean logo ("실버 팰리스"). */
const makeGableSignTexture = (aniso: number, logoKo: HTMLImageElement | null) => {
  const { c, ctx } = makeCanvas(768, 256);
  ctx.clearRect(0, 0, 768, 256);
  ctx.fillStyle = "#c5c9de";
  ctx.beginPath();
  ctx.moveTo(28, 246);
  ctx.quadraticCurveTo(384, -36, 740, 246);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f7f6f2";
  ctx.lineWidth = 16;
  ctx.stroke();

  ctx.save();
  ctx.shadowColor = "rgba(45, 55, 95, 0.35)";
  ctx.shadowBlur = 8;
  if (logoKo) {
    drawContained(ctx, logoKo, 154, 96, 460, 140);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 78px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("실버 팰리스", 384, 174);
  }
  ctx.restore();
  return toTex(c, aniso);
};

/** Zone 7 pale-lavender Victorian molded front counter panel below the open arched window (right render!). */
const makePrizeCounterTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 200);
  ctx.fillStyle = "#b8b6d4";
  ctx.fillRect(0, 0, 512, 200);
  // Subtle vertical soft shading
  const g = ctx.createLinearGradient(0, 0, 0, 200);
  g.addColorStop(0, "rgba(255,255,255,0.18)");
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(40,42,70,0.16)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 200);
  // Crisp white Victorian double molding frame with concave-notched corners
  const drawFrame = (pad: number, cut: number, lw: number, color: string) => {
    const x0 = pad;
    const x1 = 512 - pad;
    const y0 = pad;
    const y1 = 200 - pad;
    ctx.beginPath();
    ctx.moveTo(x0 + cut, y0);
    ctx.lineTo(x1 - cut, y0);
    ctx.quadraticCurveTo(x1 - cut, y0 + cut, x1, y0 + cut);
    ctx.lineTo(x1, y1 - cut);
    ctx.quadraticCurveTo(x1 - cut, y1 - cut, x1 - cut, y1);
    ctx.lineTo(x0 + cut, y1);
    ctx.quadraticCurveTo(x0 + cut, y1 - cut, x0, y1 - cut);
    ctx.lineTo(x0, y0 + cut);
    ctx.quadraticCurveTo(x0 + cut, y0 + cut, x0 + cut, y0);
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  drawFrame(14, 22, 6, "#f2f1f6");
  drawFrame(24, 18, 2.5, "rgba(255,255,255,0.55)");
  return toTex(c, aniso);
};

/** Zone 7 royal-indigo swallowtail hanging pennant banner with white star crest (right render!). */
const makePennantTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);
  ctx.beginPath();
  ctx.moveTo(8, 6);
  ctx.lineTo(120, 6);
  ctx.lineTo(120, 246);
  ctx.lineTo(64, 202);
  ctx.lineTo(8, 246);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#29277a");
  g.addColorStop(1, "#1e1c62");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(230, 232, 248, 0.72)";
  ctx.lineWidth = 4;
  ctx.stroke();
  // Crisp white 4-point Silver Palace star emblem near upper third
  ctx.fillStyle = "#f4f6ff";
  ctx.beginPath();
  const cx = 64;
  const cy = 64;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? 22 : 8;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return toTex(c, aniso);
};

/** Zone 7 South facade arched classical niche facing Zone 1 (visible behind left LED edge in img2 left render!). */
const makePrizeSouthArchTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 384);
  ctx.fillStyle = "#f4f2ec";
  ctx.fillRect(0, 0, 512, 384);
  // Wide recessed pale silver-grey arched alcove
  ctx.beginPath();
  ctx.moveTo(82, 384);
  ctx.lineTo(82, 162);
  ctx.quadraticCurveTo(256, 36, 430, 162);
  ctx.lineTo(430, 384);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 70, 0, 384);
  g.addColorStop(0, "#c8ccd8");
  g.addColorStop(0.55, "#dde0e8");
  g.addColorStop(1, "#eceef2");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 10;
  ctx.stroke();
  // Subtle classical top frieze & side pilaster lines
  ctx.strokeStyle = "#d8d4ca";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 348);
  ctx.strokeRect(46, 86, 26, 290);
  ctx.strokeRect(440, 86, 26, 290);
  return toTex(c, aniso);
};

/**
 * Nine-patch-like Victorian cartouche wall plaque texture (for exterior wall sconces):
 * Fixed corner ogee-notched top & bottom peaks stretched cleanly to any `(w, h)` aspect,
 * pale lavender-silver fill with soft upward sconce light bloom, and crisp dark charcoal-bronze rim.
 */
const makeCartoucheTexture = (wM: number, hM: number, aniso: number) => {
  const H = 512;
  const W = Math.max(128, Math.round((wM / hM) * H));
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  const traceCartouche = (inset: number) => {
    const x0 = inset;
    const x1 = W - inset;
    const y0 = inset;
    const y1 = H - inset;
    const mx = W / 2;
    const my = H / 2;
    const hw = (x1 - x0) / 2;
    // Exact two-circle construction matched visually against zoomed img2 renders:
    // proud top/bottom circle (r = 0.56 * hw) meeting large shoulder circle (R = 1.60 * hw) just above equator (u = -0.25 * r),
    // with squircle-like continuous-curvature cubic Bezier transitions where the shoulders meet the left/right vertical cuts.
    const r = hw * 0.56;
    const R = hw * 1.6;
    const u = -0.25 * r;
    const xInt = Math.sqrt(Math.max(1, r * r - u * u));
    const ysTop = y0 + r;
    const yIntTop = ysTop + u;
    const yLTop = yIntTop + Math.sqrt(Math.max(1, R * R - xInt * xInt));

    // Shoulder -> vertical-edge squircle corner geometry (top-right, then mirrored cleanly to all 4 corners)
    const xA = xInt + (hw - xInt) * 0.5;
    const dyA = -Math.sqrt(Math.max(1, R * R - xA * xA));
    const yATop = yLTop + dyA;
    // Clockwise unit tangent along R-circle at (xA, dyA)
    const tx = -dyA / R;
    const ty = xA / R;
    const sA = (hw - xA) / tx;
    const qyTop = yATop + sA * ty;
    const sB = Math.min(sA * 1.45, Math.max(4, my - qyTop));
    const kSquircle = 0.72;

    const pATopRx = mx + xA;
    const pATopLx = mx - xA;
    const c1TopRx = pATopRx + kSquircle * sA * tx;
    const c1TopLx = pATopLx - kSquircle * sA * tx;
    const c1TopY = yATop + kSquircle * sA * ty;
    const pBTopY = qyTop + sB;
    const c2TopY = pBTopY - kSquircle * sB;

    // Bottom mirrored centres & corner points
    const mirY = (y: number) => y0 + y1 - y;
    const ysBot = y1 - r;
    const yLBot = mirY(yLTop);
    const yIntBot = mirY(yIntTop);
    const yABot = mirY(yATop);
    const c1BotY = mirY(c1TopY);
    const c2BotY = mirY(c2TopY);
    const pBBotY = mirY(pBTopY);

    ctx.beginPath();
    // 1. Top small circle cap (left cusp -> top apex -> right cusp, clockwise)
    ctx.arc(mx, ysTop, r, Math.atan2(yIntTop - ysTop, -xInt), Math.atan2(yIntTop - ysTop, xInt), false);
    // 2. Top-right large circle shoulder + squircle corner into right vertical edge
    ctx.arc(mx, yLTop, R, Math.atan2(yIntTop - yLTop, xInt), Math.atan2(yATop - yLTop, xA), false);
    ctx.bezierCurveTo(c1TopRx, c1TopY, x1, c2TopY, x1, pBTopY);
    // 3. Straight right vertical edge down to bottom-right squircle entry
    ctx.lineTo(x1, pBBotY);
    // 4. Bottom-right squircle corner + large circle shoulder
    ctx.bezierCurveTo(x1, c2BotY, c1TopRx, c1BotY, pATopRx, yABot);
    ctx.arc(mx, yLBot, R, Math.atan2(yABot - yLBot, xA), Math.atan2(yIntBot - yLBot, xInt), false);
    // 5. Bottom small circle cap (right cusp -> bottom apex -> left cusp)
    ctx.arc(mx, ysBot, r, Math.atan2(yIntBot - ysBot, xInt), Math.atan2(yIntBot - ysBot, -xInt), false);
    // 6. Bottom-left large circle shoulder + squircle corner into left vertical edge
    ctx.arc(mx, yLBot, R, Math.atan2(yIntBot - yLBot, -xInt), Math.atan2(yABot - yLBot, -xA), false);
    ctx.bezierCurveTo(c1TopLx, c1BotY, x0, c2BotY, x0, pBBotY);
    // 7. Straight left vertical edge up to top-left squircle entry
    ctx.lineTo(x0, pBTopY);
    // 8. Top-left squircle corner + large circle shoulder back to top-left cusp
    ctx.bezierCurveTo(x0, c2TopY, c1TopLx, c1TopY, pATopLx, yATop);
    ctx.arc(mx, yLTop, R, Math.atan2(yATop - yLTop, -xA), Math.atan2(yIntTop - yLTop, -xInt), false);
    ctx.closePath();
  };

  // Pale cool lavender-silver panel base (matches sconce_left_panel & sconce_right_panel)
  traceCartouche(10);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#d4d6e4");
  bg.addColorStop(0.45, "#c5c7da");
  bg.addColorStop(1, "#b8bad0");
  ctx.fillStyle = bg;
  ctx.fill();

  // Soft warm-white upward glow cast onto the upper half of the plaque by the 3D wall sconce diffuser cup
  ctx.save();
  ctx.clip();
  const glow = ctx.createRadialGradient(W / 2, H * 0.24, 10, W / 2, H * 0.24, Math.max(W * 0.78, 150));
  glow.addColorStop(0, "rgba(255, 253, 245, 0.82)");
  glow.addColorStop(0.38, "rgba(252, 250, 244, 0.46)");
  glow.addColorStop(0.72, "rgba(238, 240, 252, 0.14)");
  glow.addColorStop(1, "rgba(200, 204, 224, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Subtle inner highlight line + dark charcoal-bronze outer Victorian molding rim
  traceCartouche(19);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();

  traceCartouche(10);
  ctx.strokeStyle = "#3a3843";
  ctx.lineWidth = 10;
  ctx.stroke();

  return toTex(c, aniso);
};

/**
 * Vertical milky frosted-glass diffusion texture for the tall sconce cup (LatheGeometry UV v=0 at base -> v=1 at crown).
 * Warm milky scattering around the lower bulb transitioning smoothly into softer translucent frosted glass toward the dome crown.
 */
const makeFrostedCupTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(64, 256);
  ctx.clearRect(0, 0, 64, 256);
  // Canvas y=0 -> v=1 (dome crown), y=256 -> v=0 (base seated on saucer around bulb)
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, "rgba(244, 246, 252, 0.56)");
  g.addColorStop(0.25, "rgba(248, 248, 252, 0.58)");
  g.addColorStop(0.58, "rgba(255, 250, 238, 0.72)");
  g.addColorStop(0.84, "rgba(255, 252, 240, 0.82)");
  g.addColorStop(1.0, "rgba(252, 246, 232, 0.80)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  return toTex(c, aniso);
};

/** Minimal subtle blue-white monitor glow (no fabricated HUD). */
const makeDemoMonitorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(256, 144);
  const g = ctx.createLinearGradient(0, 0, 0, 144);
  g.addColorStop(0, "#1d3572");
  g.addColorStop(0.55, "#4270c4");
  g.addColorStop(1, "#2a3c74");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 144);
  const r = ctx.createRadialGradient(128, 66, 6, 128, 66, 62);
  r.addColorStop(0, "rgba(235, 246, 255, 0.85)");
  r.addColorStop(1, "rgba(66, 112, 196, 0)");
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, 256, 144);
  return toTex(c, aniso);
};

/* ----------------------------------------------------------- custom geometries --------------------------------------------------------- */

/** Curved wide LED screen surface + matte-black curved back casing facing +z. */
const buildCurvedLedGeometries = (width: number, height: number, curveDepth: number, thickness: number, segs = 28) => {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = t * 2 - 1;
    const x = u * (width / 2);
    const z = u * u * curveDepth;
    pos.push(x, 0, z, x, height, z);
    uvs.push(t, 0, t, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }
  const front = new THREE.BufferGeometry();
  front.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  front.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  front.setIndex(idx);
  front.computeVertexNormals();

  const shape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * 2 - 1;
    const x = u * (width / 2 + 0.08);
    const z = u * u * curveDepth - 0.02;
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  for (let i = segs; i >= 0; i--) {
    const u = (i / segs) * 2 - 1;
    const x = u * (width / 2 + 0.08);
    const z = u * u * curveDepth - thickness;
    shape.lineTo(x, -z);
  }
  shape.closePath();
  const shell = new THREE.ExtrudeGeometry(shape, { depth: height + 0.14, bevelEnabled: false });
  shell.rotateX(-Math.PI / 2);
  shell.translate(0, -0.04, 0);
  return { front, shell };
};

/** Extruded plan polygon from y=y0 to y=y0+h; points in local (x, z). */
const extrudePlan = (pts: [number, number][], h: number, y0 = 0) => {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  if (y0) g.translate(0, y0, 0);
  return g;
};

/** Concave-sided cushion base pad matching Zone 1 (#1) on the official booth plan! */
const buildConcavePadGeo = (w: number, d: number, indent: number, h: number, y0 = 0) => {
  const hw = w / 2;
  const hd = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hd);
  s.quadraticCurveTo(0, -hd + indent, hw, -hd);
  s.quadraticCurveTo(hw - indent, 0, hw, hd);
  s.quadraticCurveTo(0, hd - indent, -hw, hd);
  s.quadraticCurveTo(-hw + indent, 0, -hw, -hd);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 16 });
  g.rotateX(-Math.PI / 2);
  if (y0) g.translate(0, y0, 0);
  return g;
};

/** Barrel-vault curved roof shell along X (length L, span depth D, arch rise H). */
const buildVaultShell = (length: number, depth: number, rise: number, segs = 18) => {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = Math.PI * t;
    const z = Math.cos(a) * (depth / 2);
    const y = Math.sin(a) * rise;
    pos.push(-length / 2, y, z, length / 2, y, z);
    uvs.push(0, t, 1, t);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

/** Semi-elliptical arch rib geometry in the YZ plane, extruded along X by `thick`. */
const buildArchRib = (depth: number, rise: number, rim: number, thick: number, segs = 20) => {
  const s = new THREE.Shape();
  const rx = depth / 2;
  const ry = rise;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = (i / segs) * Math.PI;
    const x = Math.cos(a) * Math.max(0.05, rx - rim);
    const y = Math.sin(a) * Math.max(0.05, ry - rim);
    s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return g;
};

/** Open right-triangle Victorian corbel bracket in the YZ plane (projects +Z by `depth`, drops -Y by `drop`, extruded along X by `thick`). */
const buildCorbelBracketGeo = (depth: number, drop: number, rim: number, thick: number) => {
  const s = new THREE.Shape();
  // In XY before rotateY(-PI/2): +x becomes +z, +y stays +y
  s.moveTo(0, 0);
  s.lineTo(depth, 0);
  s.lineTo(depth, -rim * 0.8);
  s.lineTo(rim * 0.8, -drop);
  s.lineTo(0, -drop);
  s.closePath();

  // Hollow triangular web cutout inside the right-triangle corbel
  const hyp = Math.hypot(depth, drop);
  const off = rim * (hyp / Math.min(depth, drop));
  const ix0 = rim;
  const iy0 = -rim;
  const ix1 = depth - off * 0.72;
  const iy1 = -(drop - off * 0.72);
  if (ix1 > ix0 + 0.04 && iy0 > iy1 + 0.04) {
    const hole = new THREE.Path();
    hole.moveTo(ix0, iy0);
    hole.lineTo(ix1, iy0);
    hole.lineTo(ix0, iy1);
    hole.closePath();
    s.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateY(-Math.PI / 2);
  return g;
};

/** Cubic Bezier sample points in 2D `(x, z)` excluding the start point. */
const sampleCubicXZ = (
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  steps: number,
): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    out.push([
      mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0],
      mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
};

/**
 * Exact Zone 7 (경품 수령처) outer cornice / eave perimeter traced from the official top-down floor plan (img3):
 * West edge -> large NW semicircular drum -> smooth transition -> 36° NE diagonal counter eave -> East convex shoulder & concave waist -> South edge.
 */
const PRIZE_OUTER_PTS: [number, number][] = (() => {
  const pts: [number, number][] = [
    [-14.4, 1.05],
    [-14.4, -4.55],
  ];
  const cx = -12.8;
  const cz = -4.55;
  const r = 1.6;
  for (let i = 1; i <= 15; i++) {
    const a = Math.PI - (i / 15) * (Math.PI * 0.85);
    pts.push([cx + Math.cos(a) * r, cz - Math.sin(a) * r]);
  }
  const drumEnd = pts[pts.length - 1];
  const diagStart: [number, number] = [-11.1, -4.58];
  pts.push(...sampleCubicXZ(drumEnd, [-11.22, -4.95], [-11.2, -4.72], diagStart, 6));
  const diagEnd: [number, number] = [-8.0, -2.3];
  pts.push(diagEnd);
  pts.push(...sampleCubicXZ(diagEnd, [-7.12, -1.7], [-7.12, -0.95], [-7.55, -0.25], 10));
  pts.push(...sampleCubicXZ([-7.55, -0.25], [-7.85, 0.25], [-7.9, 0.72], [-7.85, 1.05], 8));
  return pts;
})();

/** Zone 5 South open segmental archway spandrel wall (x = -1.70..+1.70, y = 0..3.74, open floor-to-arch walkthrough y = 0..2.94!). */
const buildDemoSouthArchGeo = () => {
  const s = new THREE.Shape();
  s.moveTo(-1.72, 0);
  s.lineTo(-1.58, 0);
  s.lineTo(-1.58, 2.38);
  s.quadraticCurveTo(0, 3.36, 1.58, 2.38);
  s.lineTo(1.58, 0);
  s.lineTo(1.72, 0);
  s.lineTo(1.72, 3.74);
  s.lineTo(-1.72, 3.74);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false, curveSegments: 22 });
  g.translate(0, 0, -0.14);
  return g;
};

/** Solid perimeter walls of Zone 7 (West + NW curved turret + South wall + SE staff room), sealing cleanly to the diagonal counter ends without overlapping! */
const buildPrizeWallMassGeo = () => {
  const pts: [number, number][] = [
    [-14.15, 0.96],
    [-14.15, -4.65],
    ...sampleCubicXZ([-14.15, -4.65], [-14.15, -5.85], [-12.5, -5.95], [-12.25, -5.05], 12),
    [-12.39, -4.86],
    [-13.55, -4.65],
    [-13.55, 0.52],
    [-9.18, 0.52],
    [-9.18, -1.0],
    [-8.05, -1.0],
    [-8.04, -1.66],
    [-7.9, -1.85],
    [-7.82, -1.45],
    [-7.82, 0.96],
  ];
  return extrudePlan(pts, 3.66, 0.024);
};

/**
 * Zone 7 diagonal NE counter facade wall (local x: -2.72 East .. +2.72 NW, y: 0..3.66, thickness 0.24):
 * Features a TRUE open segmental-arched counter window cutout (x = -1.50..+1.50, y = 1.06..2.74)
 * and a recessed staff doorway opening on the East side (x = -2.52..-2.02, y = 0..2.46).
 */
const buildPrizeArchWallGeo = () => {
  const s = new THREE.Shape();
  s.moveTo(-2.72, 0);
  s.lineTo(-2.52, 0);
  s.lineTo(-2.52, 2.46);
  s.lineTo(-2.02, 2.46);
  s.lineTo(-2.02, 0);
  s.lineTo(2.72, 0);
  s.lineTo(2.72, 3.66);
  s.lineTo(-2.72, 3.66);
  s.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-1.5, 1.06);
  hole.lineTo(1.5, 1.06);
  hole.lineTo(1.5, 2.34);
  hole.quadraticCurveTo(0, 3.14, -1.5, 2.34);
  hole.closePath();
  s.holes.push(hole);

  const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -0.12);
  return g;
};

/** Pale-lavender segmental arch trim border framing Zone 7's open counter window. */
const buildPrizeArchTrimGeo = () => {
  const s = new THREE.Shape();
  const o = 0.08;
  s.moveTo(-1.5 - o, 1.02);
  s.lineTo(1.5 + o, 1.02);
  s.lineTo(1.5 + o, 2.38);
  s.quadraticCurveTo(0, 3.24, -1.5 - o, 2.38);
  s.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-1.5, 1.06);
  hole.lineTo(1.5, 1.06);
  hole.lineTo(1.5, 2.34);
  hole.quadraticCurveTo(0, 3.14, -1.5, 2.34);
  hole.closePath();
  s.holes.push(hole);

  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -0.025);
  return g;
};

/* ----------------------------------------------------------- instanced helper ---------------------------------------------------------- */

type InstSpec = {
  pos: [number, number, number];
  scale: [number, number, number];
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  quat?: [number, number, number, number];
};

const InstancedBoxes = ({
  items,
  geometry,
  material,
  tag,
}: {
  items: InstSpec[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  tag: ReturnType<typeof debug>;
}) => {
  const mesh = useMemo(() => {
    const im = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
    Object.assign(im.userData, tag.userData);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    items.forEach((it, i) => {
      if (it.quat) {
        q.set(...it.quat);
      } else {
        e.set(it.rotX ?? 0, it.rotY ?? 0, it.rotZ ?? 0);
        q.setFromEuler(e);
      }
      p.set(...it.pos);
      sc.set(...it.scale);
      m4.compose(p, q, sc);
      im.setMatrixAt(i, m4);
    });
    im.count = items.length;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    return im;
  }, [items, geometry, material, tag]);
  useEffect(() => () => mesh.dispose(), [mesh]);
  return <primitive object={mesh} />;
};

/**
 * Balanced Victorian frosted milk-glass diffuser cup (LatheGeometry normalized to diameter 1.0, height 1.0):
 * Smooth gently curved lower wall (y = 0..0.44) rounding cleanly into a full dome crown (y = 0.44..1.0).
 */
const buildSconceCupGeo = () => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const y = t * 0.44;
    const r = 0.48 + 0.02 * Math.sin(t * Math.PI * 0.65);
    pts.push(new THREE.Vector2(r, y));
  }
  const rShoulder = pts[pts.length - 1].x;
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(0.001, rShoulder * Math.cos(a)), 0.44 + 0.56 * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(0, 1.0));
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
};

/**
 * Sleek thin-walled tapered Victorian saucer dish (LatheGeometry normalized to rim diameter 1.0, depth 1.0 from y = 0 down to y = -1.0):
 * Flared tapered outer saucer profile + hollowed concave inner dish so it stays crisp and never looks bulky.
 */
const buildSconceDishGeo = () => {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, -1.0), new THREE.Vector2(0.11, -0.96)];
  // Outer tapered saucer curve flaring cleanly from narrow base up to rim
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const r = 0.11 + 0.39 * Math.pow(t, 0.72);
    const y = -0.96 + 0.94 * Math.pow(t, 1.15);
    pts.push(new THREE.Vector2(r, y));
  }
  // Thin crisp rim lip + concave hollowed inner dish surface
  pts.push(new THREE.Vector2(0.51, 0.0));
  pts.push(new THREE.Vector2(0.49, 0.03));
  pts.push(new THREE.Vector2(0.465, 0.02));
  pts.push(new THREE.Vector2(0.43, -0.14));
  pts.push(new THREE.Vector2(0.31, -0.48));
  pts.push(new THREE.Vector2(0.15, -0.72));
  pts.push(new THREE.Vector2(0, -0.76));
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
};

/**
 * Victorian exterior wall sconce (seen in both sneak-peek renders):
 * Nine-patch two-circle squircle cartouche wall plaque + 3D sconce (wall disc + sleek tapered saucer dish + glowing bulb + frosted diffusing cup).
 */
const WallSconce = ({
  pos,
  rotY = 0,
  size = "narrow",
  geos,
  res,
}: {
  pos: [number, number, number];
  rotY?: number;
  size?: "narrow" | "wide";
  geos: {
    box: THREE.BufferGeometry;
    plane: THREE.BufferGeometry;
    cyl: THREE.BufferGeometry;
    sphere: THREE.BufferGeometry;
    sconceCup: THREE.BufferGeometry;
    sconceDish: THREE.BufferGeometry;
    cone: THREE.BufferGeometry;
  };
  res: {
    darkMetal: THREE.Material;
    warmGlow: THREE.Material;
    frostedDome: THREE.Material;
    sconceInnerGlow: THREE.Material;
    sconceWideMat: THREE.Material;
    sconceNarrowMat: THREE.Material;
  };
}) => {
  const [w, h] = size === "wide" ? [0.8, 1.56] : [0.56, 1.72];
  const plaqueMat = size === "wide" ? res.sconceWideMat : res.sconceNarrowMat;
  // Mounted at upper third of the cartouche (~68% height from bottom -> +0.19*h from center)
  const ly = h * 0.19;
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {/* Nine-patch Victorian cartouche wall plaque (opaque alphaTest cutout so it never depth-sorts in front of the lamp) */}
      <mesh position={[0, 0, 0.012]} geometry={geos.plane} material={plaqueMat} scale={[w, h, 1]} />
      {/* 3D Wall Sconce Lamp */}
      <group position={[0, ly, 0.02]}>
        {/* 1. Wall circular mounting disc */}
        <mesh position={[0, -0.028, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl} material={res.darkMetal} scale={[0.16, 0.028, 0.16]} />
        {/* Short horizontal neck connecting wall disc to the tapered saucer */}
        <mesh position={[0, -0.036, 0.075]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl} material={res.darkMetal} scale={[0.04, 0.125, 0.04]} />
        {/* 2. Sleek tapered saucer dish (0.25 m wide × 0.10 m deep, thin-walled concave) */}
        <mesh position={[0, 0.002, 0.145]} geometry={geos.sconceDish} material={res.darkMetal} scale={[0.25, 0.1, 0.25]} />
        {/* 3. Glowing spherical bulb + gentle inner scattered light envelope (deterministic renderOrder inside FrontSide cup) */}
        <mesh position={[0, 0.072, 0.145]} geometry={geos.sphere} material={res.warmGlow} scale={[0.098, 0.098, 0.098]} />
        <mesh position={[0, 0.095, 0.145]} geometry={geos.sphere} material={res.sconceInnerGlow} scale={[0.16, 0.17, 0.16]} renderOrder={1} />
        {/* 4. Balanced translucent frosted diffusing cup seated on the saucer rim (0.23 m wide × 0.235 m tall, FrontSide only) */}
        <mesh position={[0, 0.0, 0.145]} geometry={geos.sconceCup} material={res.frostedDome} scale={[0.23, 0.235, 0.23]} renderOrder={2} />
      </group>
    </group>
  );
};

/**
 * Real sculpted CC-BY Pegasus 3D model ("Pegasus 2025" by MZ4250, Printables #1809300, decimated to GLB)
 * finished in Silver Palace's gleaming Liquid Silver metallic shader. Suspends independently so it never blanks A02.
 */
const PegasusStatueModel = ({ material }: { material: THREE.Material }) => {
  const { scene } = useGLTF(PEGASUS_GLB_SRC);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    const tag = TAG(
      "A02 LS 페가수스 조형물",
      "1. LS 페가수스 포토존",
      "Pegasus 2025 by MZ4250 (CC-BY 4.0, printables.com/model/1809300) + Liquid Silver 메탈릭 재질 적용",
    ).userData;
    clone.traverse((obj) => {
      Object.assign(obj.userData, tag);
      if (obj instanceof THREE.Mesh) {
        obj.material = material;
      }
    });
    return clone;
  }, [scene, material]);
  return <primitive object={model} position={[0, 0.27, 0]} rotation={[0, 0.52, 0]} scale={2.25} />;
};

/* ------------------------------------------------------------- main component ---------------------------------------------------------- */

interface Props {
  booth: Booth;
  m: number;
  fontReady: boolean;
  onSelect: (code: string | null) => void;
}

/**
 * 3D model of AGF 2026 booth A02 (Silver Palace / 실버 팰리스) for road view.
 * Visible zones follow @SilverPalace_KO's two sneak-peek 3D renders + floor plan closely;
 * Zone 1 (LS Pegasus Photo Zone, mostly off-frame except a white-silver wingtip) is deduced from
 * the floor plan's concave pad + circular plinth and Silver Palace's Liquid Silver (LS) Pegasus mount lore.
 */
export const A02Booth = ({ booth, m, fontReady, onSelect }: Props) => {
  const gl = useThree((s) => s.gl);
  const aniso = gl.capabilities.getMaxAnisotropy();
  const assets = useOfficialAssets();
  const cx = (booth.x + booth.w / 2) * m;
  const cz = (booth.y + booth.h / 2) * m;
  const W = booth.w * m;
  const D = booth.h * m;

  const geos = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const plane = new THREE.PlaneGeometry(1, 1);
    const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
    const cyl8 = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    const sphere = new THREE.SphereGeometry(0.5, 18, 14);
    const sconceCup = buildSconceCupGeo();
    const sconceDish = buildSconceDishGeo();
    const cone = new THREE.ConeGeometry(0.5, 1, 14);

    // Zone 1: Concave-sided floor pad matching #1 on the official floorplan
    const pegasusPad = buildConcavePadGeo(4.8, 4.9, 0.38, 0.025, 0.024);

    // Zone 2: Trapezoidal Main Stage + 3-step angled wing stairs matching #2 on plan & left render
    const step1 = extrudePlan(
      [
        [-6.3, -0.5],
        [5.7, -0.5],
        [7.7, 2.2],
        [7.7, 3.6],
        [5.1, 6.2],
        [-5.7, 6.2],
        [-8.3, 3.6],
        [-8.3, 2.2],
      ],
      0.2,
      0.024,
    );
    const step2 = extrudePlan(
      [
        [-6.2, -0.5],
        [5.6, -0.5],
        [7.4, 2.1],
        [7.4, 3.4],
        [4.9, 5.9],
        [-5.5, 5.9],
        [-8.0, 3.4],
        [-8.0, 2.1],
      ],
      0.2,
      0.224,
    );
    const deck = extrudePlan(
      [
        [-6.1, -0.5],
        [5.5, -0.5],
        [7.1, 2.0],
        [7.1, 3.2],
        [4.7, 5.6],
        [-5.3, 5.6],
        [-7.7, 3.2],
        [-7.7, 2.0],
      ],
      0.22,
      0.424,
    );

    const led = buildCurvedLedGeometries(11.4, 4.45, 1.15, 0.3);

    // Zone 3: Silvernia Station front XY arch + thick closed-spandrel back XY arch + orthogonal YZ wing arches + right-triangle corbel brackets + 0.86m glass roof
    const stMainArch = buildArchRib(1.72, 0.84, 0.14, 0.1, 20);
    stMainArch.rotateY(-Math.PI / 2);
    const stBackArch = buildArchRib(1.72, 0.84, 0.44, 0.12, 20); // Thick dark-green tympanum arch leaving small central lunette cutout (z3_standees_8x!)
    stBackArch.rotateY(-Math.PI / 2);
    const stSideArch = buildArchRib(0.84, 0.34, 0.055, 0.042, 16); // YZ plane (90° orthogonal to stMainArch!)
    const stBracket = buildCorbelBracketGeo(0.82, 0.62, 0.075, 0.07); // Right-triangle cantilevered awning support bracket
    const stRoof = buildVaultShell(0.86, 1.72, 0.8, 16);
    stRoof.rotateY(Math.PI / 2);

    // Zone 5: Open wide segmental archway entrance on South wall (Queue Zone 4 -> Demo Hall)
    const demoSouthArch = buildDemoSouthArchGeo();

    // Zone 7: Exact top-down plan Prize Redemption Pavilion (NW curved drum + 36° NE diagonal open counter + East convex-concave curve + South arched wall)
    const prizeWallMass = buildPrizeWallMassGeo();
    const prizeRoofSlab = extrudePlan(PRIZE_OUTER_PTS, 0.14, 3.62);
    const prizeCornice = extrudePlan(PRIZE_OUTER_PTS, 0.14, 3.74);
    const prizeArchWall = buildPrizeArchWallGeo();
    const prizeArchTrim = buildPrizeArchTrimGeo();

    // Zone 8: Open-ended heightened half-cylinder (curved side shell only, no end caps; end arches are open-web trusses)
    const canopyOuter = buildVaultShell(25.6, 4.72, 2.72, 24);
    const canopyInner = buildVaultShell(25.6, 4.56, 2.6, 24);

    return {
      box,
      plane,
      cyl,
      cyl8,
      sphere,
      sconceCup,
      sconceDish,
      cone,
      pegasusPad,
      step1,
      step2,
      deck,
      ledFront: led.front,
      ledShell: led.shell,
      stMainArch,
      stBackArch,
      stSideArch,
      stBracket,
      stRoof,
      demoSouthArch,
      prizeWallMass,
      prizeRoofSlab,
      prizeCornice,
      prizeArchWall,
      prizeArchTrim,
      canopyOuter,
      canopyInner,
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );

  const res = useMemo(() => {
    const texs: THREE.Texture[] = [];
    const track = <T extends THREE.Texture>(t: T) => {
      texs.push(t);
      return t;
    };

    const floorTex = track(makeFloorTexture(aniso));
    const ledTex = track(makeLedScreenTexture(aniso, assets.ko));
    const stageLogoTex = track(makeStageLogoTexture(aniso, assets.en));
    const extWhiteTex = track(makeExtWhiteTexture(aniso));
    const extBlueTex = track(makeExtBlueTexture(aniso));
    const signKoTex = track(makeChannelSignTexture("silver-palace", aniso, assets.ko));
    const signEnTex = track(makeChannelSignTexture("elementa", aniso, assets.elementa));
    const canopyInnerTex = track(makeCanopyInteriorTexture(aniso));
    const galleryTex = track(makeGalleryWallTexture(aniso));
    const stationSideTex = track(makeStationSideBoardTexture(aniso));
    const stationPosterTex = track(makeStationCenterPosterTexture(aniso));
    const gableTex = track(makeGableSignTexture(aniso, assets.ko));
    const prizeCounterTex = track(makePrizeCounterTexture(aniso));
    const pennantTex = track(makePennantTexture(aniso));
    const prizeSouthArchTex = track(makePrizeSouthArchTexture(aniso));
    const sconceWideTex = track(makeCartoucheTexture(0.8, 1.56, aniso));
    const sconceNarrowTex = track(makeCartoucheTexture(0.56, 1.72, aniso));
    const frostedCupTex = track(makeFrostedCupTexture(aniso));
    const demoMonTex = track(makeDemoMonitorTexture(aniso));
    const backTapestryTexs = BACK_TAPESTRIES.map((t) => track(makeTapestryTexture(t.topTint, assets.chars[t.id] ?? null, aniso)));
    const frontTapestryTexs = FRONT_TAPESTRIES.map((t) => track(makeTapestryTexture(t.topTint, assets.chars[t.id] ?? null, aniso)));
    const standeeTexs = {
      detectiveM: track(makeStandeeTexture(assets.chars[1] ?? null, aniso)),
      detectiveF: track(makeStandeeTexture(assets.chars[0] ?? null, aniso)),
      redRose: track(makeStandeeTexture(assets.chars[8] ?? null, aniso)),
      cynthia: track(makeStandeeTexture(assets.chars[5] ?? null, aniso)),
    };

    const mats: THREE.Material[] = [];
    const M = <T extends THREE.Material>(mat: T) => {
      mats.push(mat);
      return mat;
    };

    const floorMat = M(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65, metalness: 0.08 }));
    const ivoryWall = M(new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.72, metalness: 0.04 }));
    const creamTrim = M(new THREE.MeshStandardMaterial({ color: "#e5e1d8", roughness: 0.65, metalness: 0.06 }));
    const palePad = M(new THREE.MeshStandardMaterial({ color: "#d7dae3", roughness: 0.6, metalness: 0.08 }));
    const indigo = M(new THREE.MeshStandardMaterial({ color: "#323082", roughness: 0.55, metalness: 0.1 }));
    const warmWood = M(new THREE.MeshStandardMaterial({ color: "#d2b895", roughness: 0.65, metalness: 0.05 }));
    const darkWood = M(new THREE.MeshStandardMaterial({ color: "#543b2a", roughness: 0.68, metalness: 0.08 }));
    const gold = M(new THREE.MeshStandardMaterial({ color: "#c9b27e", roughness: 0.38, metalness: 0.55 }));
    const liquidSilver = M(new THREE.MeshStandardMaterial({ color: "#d6d9e0", roughness: 0.84, metalness: 0.04 }));
    const chromeDark = M(new THREE.MeshStandardMaterial({ color: "#5e6778", roughness: 0.3, metalness: 0.75 }));
    const trussSteel = M(new THREE.MeshStandardMaterial({ color: "#2c323e", roughness: 0.34, metalness: 0.72 }));
    const darkMetal = M(new THREE.MeshStandardMaterial({ color: "#1d2028", roughness: 0.48, metalness: 0.5 }));
    const stageDeck = M(new THREE.MeshStandardMaterial({ color: "#1c1f28", roughness: 0.55, metalness: 0.22 }));
    const iceGlow = M(new THREE.MeshBasicMaterial({ color: "#d6eeff", toneMapped: false }));
    const warmGlow = M(new THREE.MeshBasicMaterial({ color: "#fff3d6", toneMapped: false }));
    const frostedDome = M(
      new THREE.MeshStandardMaterial({
        color: "#f4f2ec",
        map: frostedCupTex,
        emissive: new THREE.Color("#fff4dc"),
        emissiveMap: frostedCupTex,
        emissiveIntensity: 0.58,
        roughness: 0.52,
        metalness: 0.0,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      }),
    );
    const sconceInnerGlow = M(
      new THREE.MeshBasicMaterial({
        color: "#fff8e8",
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.FrontSide,
      }),
    );
    const verdigris = M(new THREE.MeshStandardMaterial({ color: "#1d3d33", roughness: 0.44, metalness: 0.52 }));
    const burgundy = M(new THREE.MeshStandardMaterial({ color: "#8c202d", roughness: 0.86, metalness: 0.02 }));
    const glassPane = M(new THREE.MeshStandardMaterial({ color: "#d6e8f8", transparent: true, opacity: 0.3, roughness: 0.12, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide }));
    // Continuous opaque white exterior covering the heightened half-cylinder
    const canopyOuterMat = M(new THREE.MeshStandardMaterial({ color: "#f3f4f6", roughness: 0.6, metalness: 0.05, side: THREE.FrontSide }));
    // Luminous sky-blue axis-parallel subdivided interior of the half-cylinder
    const canopyInnerMat = M(new THREE.MeshStandardMaterial({ map: canopyInnerTex, emissive: new THREE.Color("#a8d4f4"), emissiveIntensity: 0.42, roughness: 0.3, side: THREE.BackSide }));
    const extWhiteMat = M(new THREE.MeshStandardMaterial({ map: extWhiteTex, roughness: 0.55, side: THREE.DoubleSide }));
    const extBlueMat = M(new THREE.MeshStandardMaterial({ map: extBlueTex, emissive: new THREE.Color("#a4d4f6"), emissiveIntensity: 0.36, transparent: true, opacity: 0.88, roughness: 0.25, side: THREE.DoubleSide }));
    const signKoMat = M(new THREE.MeshBasicMaterial({ map: signKoTex, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, toneMapped: false }));
    const signEnMat = M(new THREE.MeshBasicMaterial({ map: signEnTex, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, toneMapped: false }));
    const ledMat = M(new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false }));
    const stageLogoMat = M(new THREE.MeshBasicMaterial({ map: stageLogoTex, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, toneMapped: false }));
    const galleryFace = M(new THREE.MeshStandardMaterial({ map: galleryTex, roughness: 0.58 }));
    const galleryMat: THREE.Material[] = [creamTrim, creamTrim, creamTrim, creamTrim, galleryFace, creamTrim];
    const stationSideFace = M(new THREE.MeshStandardMaterial({ map: stationSideTex, roughness: 0.55 }));
    const stationSideMat: THREE.Material[] = [verdigris, verdigris, verdigris, verdigris, stationSideFace, verdigris];
    const stationPosterMat = M(new THREE.MeshStandardMaterial({ map: stationPosterTex, roughness: 0.48 }));
    const gableMat = M(new THREE.MeshBasicMaterial({ map: gableTex, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, toneMapped: false }));
    const prizeCounterFace = M(new THREE.MeshStandardMaterial({ map: prizeCounterTex, roughness: 0.62 }));
    const prizeCounterMat: THREE.Material[] = [ivoryWall, ivoryWall, ivoryWall, ivoryWall, prizeCounterFace, ivoryWall];
    const lavenderTrim = M(new THREE.MeshStandardMaterial({ color: "#b7b5d2", roughness: 0.58, metalness: 0.06 }));
    const pennantMat = M(new THREE.MeshStandardMaterial({ map: pennantTex, alphaTest: 0.5, roughness: 0.52, side: THREE.DoubleSide }));
    const prizeSouthArchMat = M(new THREE.MeshStandardMaterial({ map: prizeSouthArchTex, roughness: 0.68 }));
    const sconceWideMat = M(new THREE.MeshStandardMaterial({ map: sconceWideTex, alphaTest: 0.5, roughness: 0.55 }));
    const sconceNarrowMat = M(new THREE.MeshStandardMaterial({ map: sconceNarrowTex, alphaTest: 0.5, roughness: 0.55 }));
    const demoMonMat = M(new THREE.MeshBasicMaterial({ map: demoMonTex, toneMapped: false }));
    const tapestryMat = (t: THREE.Texture) =>
      M(new THREE.MeshStandardMaterial({ map: t, emissive: new THREE.Color("#ffffff"), emissiveMap: t, emissiveIntensity: 0.2, roughness: 0.42, side: THREE.DoubleSide }));
    const backTapestryMats = backTapestryTexs.map(tapestryMat);
    const frontTapestryMats = frontTapestryTexs.map(tapestryMat);
    const standeeMats = {
      detectiveM: M(new THREE.MeshStandardMaterial({ map: standeeTexs.detectiveM, alphaTest: 0.35, roughness: 0.4, side: THREE.DoubleSide })),
      detectiveF: M(new THREE.MeshStandardMaterial({ map: standeeTexs.detectiveF, alphaTest: 0.35, roughness: 0.4, side: THREE.DoubleSide })),
      redRose: M(new THREE.MeshStandardMaterial({ map: standeeTexs.redRose, alphaTest: 0.35, roughness: 0.4, side: THREE.DoubleSide })),
      cynthia: M(new THREE.MeshStandardMaterial({ map: standeeTexs.cynthia, alphaTest: 0.35, roughness: 0.4, side: THREE.DoubleSide })),
    };

    return {
      texs,
      mats,
      floorMat,
      ivoryWall,
      creamTrim,
      palePad,
      indigo,
      warmWood,
      darkWood,
      gold,
      liquidSilver,
      chromeDark,
      trussSteel,
      darkMetal,
      stageDeck,
      iceGlow,
      warmGlow,
      frostedDome,
      sconceInnerGlow,
      verdigris,
      burgundy,
      glassPane,
      canopyOuterMat,
      canopyInnerMat,
      extWhiteMat,
      extBlueMat,
      signKoMat,
      signEnMat,
      ledMat,
      stageLogoMat,
      galleryMat,
      stationSideMat,
      stationPosterMat,
      gableMat,
      prizeCounterMat,
      lavenderTrim,
      pennantMat,
      prizeSouthArchMat,
      sconceWideMat,
      sconceNarrowMat,
      demoMonMat,
      backTapestryMats,
      frontTapestryMats,
      standeeMats,
    };
  }, [aniso, fontReady, assets]);

  useEffect(
    () => () => {
      res.texs.forEach((t) => t.dispose());
      res.mats.forEach((m2) => m2.dispose());
    },
    [res],
  );

  const instances = useMemo(() => {
    // 1. Zone 5 Demo Zone: 5 double-sided rows × 5 slots × 2 sides = 50 PC setups (matches plan #5!)
    const monitorBodies: InstSpec[] = [];
    const monitorScreens: InstSpec[] = [];
    const monitorStands: InstSpec[] = [];
    const keyboards: InstSpec[] = [];
    const chairSeats: InstSpec[] = [];
    const chairBacks: InstSpec[] = [];
    const chairBases: InstSpec[] = [];

    A02_DEMO_ROW_XS.forEach((rx) => {
      for (let slot = 0; slot < 5; slot++) {
        const sz = -5.6 + slot * 0.75;
        for (const side of [-1, 1] as const) {
          const rotY = side === 1 ? Math.PI / 2 : -Math.PI / 2;
          monitorBodies.push({ pos: [rx + side * 0.24, 1.02, sz], scale: [0.56, 0.34, 0.04], rotY });
          monitorStands.push({ pos: [rx + side * 0.2, 0.82, sz], scale: [0.05, 0.14, 0.05] });
          monitorScreens.push({ pos: [rx + side * 0.262, 1.02, sz], scale: [0.52, 0.3, 0.008], rotY });
          keyboards.push({ pos: [rx + side * 0.37, 0.792, sz], scale: [0.38, 0.02, 0.13], rotY });
          const cxSeat = rx + side * 0.76;
          chairSeats.push({ pos: [cxSeat, 0.45, sz], scale: [0.38, 0.05, 0.38] });
          chairBacks.push({ pos: [cxSeat + side * 0.17, 0.75, sz], scale: [0.05, 0.54, 0.36] });
          chairBases.push({ pos: [cxSeat, 0.23, sz], scale: [0.05, 0.42, 0.05] });
        }
      }
    });

    // 2. Zone 4 Demo Queue: 2 columns × 3 rows of ornate dark Victorian wrought-iron queue fences (exact metric coords from img3 #4 & z3_z4_zoom!)
    const queueFences: InstSpec[] = [];
    for (const lz of [1.65, 2.75, 3.85]) {
      for (const [ax, bx] of [
        [9.85, 11.3],
        [11.75, 13.2],
      ] as const) {
        const len = bx - ax;
        const mx = (ax + bx) / 2;
        // End posts
        queueFences.push({ pos: [ax, 0.54, lz], scale: [0.065, 1.08, 0.065] });
        queueFences.push({ pos: [bx, 0.54, lz], scale: [0.065, 1.08, 0.065] });
        // Top, upper-frieze, and bottom horizontal ironwork rails
        queueFences.push({ pos: [mx, 1.04, lz], scale: [len + 0.04, 0.06, 0.06] });
        queueFences.push({ pos: [mx, 0.88, lz], scale: [len, 0.03, 0.035] });
        queueFences.push({ pos: [mx, 0.12, lz], scale: [len, 0.04, 0.04] });
        // Dense vertical wrought-iron balusters
        for (let x = ax + 0.14; x <= bx - 0.13; x += 0.145) {
          queueFences.push({ pos: [x, 0.58, lz], scale: [0.026, 0.92, 0.026] });
        }
      }
    }

    // 3. Zone 7 Rooftop white Victorian balustrade (vertical balusters + top & bottom rails following PRIZE_OUTER_PTS!)
    const roofBalusters: InstSpec[] = [];
    let balAcc = 0;
    const balStep = 0.28;
    for (let i = 0; i < PRIZE_OUTER_PTS.length - 1; i++) {
      const [ax, az] = PRIZE_OUTER_PTS[i];
      const [bx, bz] = PRIZE_OUTER_PTS[i + 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 1e-4) continue;
      const rotY = -Math.atan2(bz - az, bx - ax);
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      // Top & bottom continuous horizontal balustrade rails
      roofBalusters.push({ pos: [mx, 4.44, mz], scale: [segLen + 0.04, 0.065, 0.065], rotY });
      roofBalusters.push({ pos: [mx, 3.92, mz], scale: [segLen + 0.04, 0.055, 0.06], rotY });
      // Evenly spaced vertical balusters along the exact perimeter curve
      let d = balAcc;
      while (d <= segLen) {
        const t = d / segLen;
        roofBalusters.push({
          pos: [ax + (bx - ax) * t, 4.18, az + (bz - az) * t],
          scale: [0.042, 0.52, 0.042],
          rotY,
        });
        d += balStep;
      }
      balAcc = d - segLen;
    }

    // 4. Zone 8 Full 4-face open-web steel box-truss frame (diagonal zig-zag lacing visible from ALL 4 faces!)
    //    Covers: 4 long X trusses, 4 horizontal end-arm Z trusses, and 2 curved semicircular arch trusses.
    const trussStruts: InstSpec[] = [];
    const UP = new THREE.Vector3(0, 1, 0);
    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vDir = new THREE.Vector3();
    const qTmp = new THREE.Quaternion();
    type V3 = [number, number, number];
    const addBeam = (a: V3, b: V3, thick: number) => {
      vA.set(a[0], a[1], a[2]);
      vB.set(b[0], b[1], b[2]);
      vDir.subVectors(vB, vA);
      const len = vDir.length();
      if (len < 1e-4) return;
      vDir.divideScalar(len);
      if (vDir.y < -0.9999) qTmp.set(1, 0, 0, 0);
      else qTmp.setFromUnitVectors(UP, vDir);
      trussStruts.push({
        pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        scale: [thick, len, thick],
        quat: [qTmp.x, qTmp.y, qTmp.z, qTmp.w],
      });
    };
    /** Connects an ordered sequence of 4-corner cross-section frames into a true 4-face box truss with diagonals on EVERY face. */
    const addBoxTrussChain = (frames: [V3, V3, V3, V3][], chordT = 0.036, webT = 0.019, continuousChords = false) => {
      if (continuousChords && frames.length >= 2) {
        const first = frames[0];
        const last = frames[frames.length - 1];
        for (let c = 0; c < 4; c++) addBeam(first[c], last[c], chordT);
      }
      for (let i = 0; i < frames.length; i++) {
        const cur = frames[i];
        // Square ring of 4 transverse rungs at station i
        for (let c = 0; c < 4; c++) addBeam(cur[c], cur[(c + 1) % 4], webT);
        if (i + 1 >= frames.length) continue;
        const nxt = frames[i + 1];
        if (!continuousChords) {
          for (let c = 0; c < 4; c++) addBeam(cur[c], nxt[c], chordT);
        }
        // Alternating 45-degree diagonal lacing on ALL 4 faces (bottom, outer, top, inner)
        for (let c = 0; c < 4; c++) {
          const c2 = (c + 1) % 4;
          const flip = (i + c) % 2 === 0;
          addBeam(flip ? cur[c] : cur[c2], flip ? nxt[c2] : nxt[c], webT);
        }
      }
    };

    const addStraightTrussX = (y: number, z: number, len: number, size = 0.26, bay = 0.36) => {
      const hs = size / 2;
      const n = Math.max(1, Math.round(len / bay));
      const frames: [V3, V3, V3, V3][] = [];
      for (let i = 0; i <= n; i++) {
        const x = -0.2 - len / 2 + (i / n) * len;
        frames.push([
          [x, y - hs, z - hs - 0.3],
          [x, y - hs, z + hs - 0.3],
          [x, y + hs, z + hs - 0.3],
          [x, y + hs, z - hs - 0.3],
        ]);
      }
      addBoxTrussChain(frames, 0.036, 0.019, true);
    };

    const addStraightTrussZ = (x: number, y: number, z0: number, z1: number, size = 0.24, bay = 0.32) => {
      const hs = size / 2;
      const n = Math.max(1, Math.round(Math.abs(z1 - z0) / bay));
      const frames: [V3, V3, V3, V3][] = [];
      for (let i = 0; i <= n; i++) {
        const z = z0 + (i / n) * (z1 - z0) - 0.3;
        frames.push([
          [-0.2 + x - hs, y - hs, z],
          [-0.2 + x + hs, y - hs, z],
          [-0.2 + x + hs, y + hs, z],
          [-0.2 + x - hs, y + hs, z],
        ]);
      }
      addBoxTrussChain(frames, 0.034, 0.019, true);
    };

    // 4 Longitudinal X trusses (inner half-cylinder base z = ±2.3, outer extension edge z = ±4.25, flat at y = 6.95)
    addStraightTrussX(6.95, 2.3, 25.8);
    addStraightTrussX(6.95, -2.3, 25.8);
    addStraightTrussX(6.95, 4.25, 25.8);
    addStraightTrussX(6.95, -4.25, 25.8);

    // 4 Horizontal Z end-arms + 2 Curved semicircular arch trusses at both open ends (x = ±12.8)
    for (const ex of [-12.8, 12.8]) {
      addStraightTrussZ(ex, 6.95, 2.3, 4.25);
      addStraightTrussZ(ex, 6.95, -2.3, -4.25);

      // Curved 4-face box-truss arch (28 segments -> diagonals clearly visible on side, inner underside, AND outer top!)
      const archSegs = 28;
      const rzIn = 2.28;
      const ryIn = 2.6;
      const rzOut = 2.54;
      const ryOut = 2.86;
      const hs = 0.12;
      const frames: [V3, V3, V3, V3][] = [];
      for (let k = 0; k <= archSegs; k++) {
        const a = (k / archSegs) * Math.PI;
        const yi = 6.95 + Math.sin(a) * ryIn;
        const zi = Math.cos(a) * rzIn - 0.3;
        const yo = 6.95 + Math.sin(a) * ryOut;
        const zo = Math.cos(a) * rzOut - 0.3;
        frames.push([
          [-0.2 + ex - hs, yi, zi],
          [-0.2 + ex + hs, yi, zi],
          [-0.2 + ex + hs, yo, zo],
          [-0.2 + ex - hs, yo, zo],
        ]);
      }
      addBoxTrussChain(frames, 0.036, 0.019, false);
    }

    // Spotlights on BOTH outer extension trusses (4 per side) AND inner half-cylinder trusses (4 per side, between tapestries)!
    const spotlights: InstSpec[] = [];
    const spotLenses: InstSpec[] = [];
    // Outer extension truss lights (4 large fixtures per side, hanging under the flat outer truss at y = 6.95)
    for (const sgn of [-1, 1] as const) {
      for (const lx of [-6.0, -2.0, 2.0, 6.0]) {
        const sz = sgn * 4.18 - 0.3;
        const tilt = sgn * 0.28;
        spotlights.push({ pos: [-0.2 + lx, 6.69, sz], scale: [0.28, 0.36, 0.26], rotX: tilt });
        spotLenses.push({ pos: [-0.2 + lx, 6.51, sz - sgn * 0.05], scale: [0.18, 0.035, 0.18], rotX: tilt });
      }
    }
    // Inner half-cylinder truss lights alternating with the tapestries in an exact 9-slot checkerboard:
    //   Back (-z): tapestries at [-8, -4, 0, +4, +8]  -> lights at [-6, -2, +2, +6] (4)
    //   Front (+z): tapestries at [-6, -2, +2, +6]    -> lights at [-8, -4, 0, +4, +8] (5)
    for (const [sgn, xs] of [
      [-1, [-6.0, -2.0, 2.0, 6.0]],
      [1, [-8.0, -4.0, 0.0, 4.0, 8.0]],
    ] as const) {
      for (const lx of xs) {
        const sz = sgn * 2.3 - 0.3;
        const tilt = sgn * 0.22;
        spotlights.push({ pos: [-0.2 + lx, 6.68, sz], scale: [0.22, 0.3, 0.22], rotX: tilt });
        spotLenses.push({ pos: [-0.2 + lx, 6.53, sz - sgn * 0.04], scale: [0.14, 0.03, 0.14], rotX: tilt });
      }
    }

    // 6. Stage rear top light fixtures visible over Zone 6 in the right sneak-peek render
    const stageTopLights: InstSpec[] = [-4.2, -2.5, -0.3, 1.9, 3.6].map((lx) => ({
      pos: [lx, 5.34, 0.1],
      scale: [0.26, 0.28, 0.22],
      rotX: 0.3,
    }));

    return {
      monitorBodies,
      monitorScreens,
      monitorStands,
      keyboards,
      chairSeats,
      chairBacks,
      chairBases,
      queueFences,
      roofBalusters,
      trussStruts,
      spotlights,
      spotLenses,
      stageTopLights,
    };
  }, []);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 4) return;
    onSelect(booth.code);
  };

  const cablePts = useMemo(
    () => [
      [-12.6, 4.25],
      [-4.2, 4.25],
      [4.2, 4.25],
      [12.6, 4.25],
      [-12.6, -4.25],
      [-4.2, -4.25],
      [4.2, -4.25],
      [12.6, -4.25],
    ],
    [],
  );

  return (
    <group position={[cx, 0, cz]} onClick={handleClick}>
      {/* ================================================= 0. BOOTH FLOORING ================================================= */}
      <mesh position={[0, 0.014, 0]} geometry={geos.box} material={res.floorMat} scale={[W - 0.04, 0.02, D - 0.04]} {...TAG("A02 실버팰리스 바닥")} />

      {/* ============================================ 1. LS 페가수스 포토존 (SW) ============================================ */}
      {/* Plan #1 shows concave-sided cushion pad + circular plinth; left render's far-left edge hints white-silver swept wings. */}
      {/* Uses CC-BY sculpted Pegasus 3D mesh ("Pegasus 2025" by MZ4250) with Liquid Silver metallic finish. */}
      <group
        position={[-11.7, 0, 4.25]}
        {...TAG("A02 LS 페가수스 포토존", "1. LS 페가수스 포토존", "평면도(#1) 오목 패드·원형 단상 + CC-BY 페가수스 3D 조형물 (MZ4250)")}
      >
        {/* Concave-sided floor pad matching #1 on plan */}
        <mesh geometry={geos.pegasusPad} material={res.palePad} />
        {/* Clean circular display plinth matching the inner circle of #1 */}
        <mesh position={[0, 0.14, 0]} geometry={geos.cyl} material={res.ivoryWall} scale={[3.2, 0.22, 3.2]} />
        <mesh position={[0, 0.255, 0]} geometry={geos.cyl} material={res.creamTrim} scale={[3.04, 0.02, 3.04]} />
        {/* Slim dark-chrome exhibition stand rod supporting the soaring Pegasus cleanly from the plinth */}
        <mesh position={[0, 0.62, 0]} geometry={geos.cyl} material={res.chromeDark} scale={[0.06, 0.72, 0.06]} />

        {/* Real sculpted Liquid-Silver Pegasus statue (suspends independently so the booth renders immediately) */}
        <Suspense fallback={null}>
          <PegasusStatueModel material={res.liquidSilver} />
        </Suspense>
      </group>

      {/* ============================================= 2. 메인 스테이지 (S-Center) ============================================ */}
      <group {...TAG("A02 메인 스테이지", "2. 메인 스테이지")}>
        {/* Trapezoidal 3-tier stage deck & angled wing steps */}
        <mesh geometry={geos.step1} material={res.stageDeck} />
        <mesh geometry={geos.step2} material={res.stageDeck} />
        <mesh geometry={geos.deck} material={res.stageDeck} />

        {/* Freestanding glowing official English "SILVER PALACE" logo resting cleanly on top of the 0.644m stage deck (exact 6.56:1 ratio!) */}
        <mesh position={[-0.3, 1.01, 5.56]} geometry={geos.plane} material={res.stageLogoMat} scale={[4.8, 0.73, 1]} />
        <mesh position={[-0.3, 1.01, 5.49]} geometry={geos.plane} material={res.stageLogoMat} scale={[4.8, 0.73, 1]} />

        {/* Small dark MC lectern on front-right stage corner (visible in left render) */}
        <group position={[3.65, 0.65, 4.95]}>
          <mesh position={[0, 0.52, 0]} geometry={geos.box} material={res.darkMetal} scale={[0.56, 1.04, 0.38]} />
          <mesh position={[0, 1.06, 0]} rotation={[0.18, 0, 0]} geometry={geos.box} material={res.darkMetal} scale={[0.66, 0.05, 0.46]} />
        </group>

        {/* Massive Curved Wide LED Screen Wall (curving forward at left & right wings; matte-black rear shell visible from Zone 6) */}
        <group position={[-0.3, 0.65, 0.25]} {...TAG("A02 메인 스테이지 곡면 LED", "2. 곡면 LED 스크린")}>
          <mesh geometry={geos.ledFront} material={res.ledMat} />
          <mesh geometry={geos.ledShell} material={res.darkMetal} />
        </group>
      </group>

      {/* ========================================= 3. 실버니아 정류장 포토존 (SE) ========================================== */}
      {/* Exact metric coordinates measured from img3 #3 (x=[7.9..13.4], z=[4.65..7.15]) & z3_z4_zoom:
          Clean 5.5m × 2.5m white-edged burgundy carpet platform, centered 3-bay dark green Victorian bus stop at z=5.32,
          open lower ironwork balustrade behind wooden benches, scalloped roof frieze, and standees at far-left & right-center arch! */}
      <group position={[10.65, 0, 5.9]} {...TAG("A02 실버니아 정류장 포토존", "3. 실버니아 정류장 포토존")}>
        {/* Thin white-edged platform (5.50 × 2.50 m) + burgundy red carpet (exact match to img3 #3 & left render!) */}
        <mesh position={[0, 0.048, 0]} geometry={geos.box} material={res.ivoryWall} scale={[5.5, 0.065, 2.5]} />
        <mesh position={[0, 0.088, 0]} geometry={geos.box} material={res.burgundy} scale={[5.26, 0.016, 2.26]} />

        {/* Symmetrical 3-bay dark forest-green Victorian ironwork bus-stop pavilion (full 0.80m front-to-back shelter depth across all 3 bays!) */}
        <group position={[0, 0.09, -0.58]}>
          {/* Left & Right Timetable Bays: front & back cornice beams + 5 continuous YZ-plane arches (90° orthogonal to center XY arch!) + open lower balustrade + wooden bench */}
          {([-1, 1] as const).map((s) => (
            <group key={s} position={[s * 1.48, 0, 0]}>
              {/* Upper dark timetable board on rear plane (y = 0.86 .. 2.58, z = -0.22) */}
              <mesh position={[0, 1.72, -0.22]} geometry={geos.box} material={res.stationSideMat} scale={[1.18, 1.72, 0.11]} />
              {/* Lower waist rail & open vertical ironwork pickets behind the wooden bench */}
              <mesh position={[0, 0.84, -0.22]} geometry={geos.box} material={res.verdigris} scale={[1.24, 0.06, 0.1]} />
              <mesh position={[0, 0.1, -0.22]} geometry={geos.box} material={res.verdigris} scale={[1.24, 0.05, 0.08]} />
              {[-0.48, -0.32, -0.16, 0, 0.16, 0.32, 0.48].map((bx) => (
                <mesh key={bx} position={[bx, 0.47, -0.22]} geometry={geos.box} material={res.verdigris} scale={[0.028, 0.72, 0.028]} />
              ))}
              {/* Rear AND front horizontal cornice beams (spanning full 0.80 m shelter depth, z = -0.24 & z = +0.56) */}
              <mesh position={[0, 2.66, -0.24]} geometry={geos.box} material={res.verdigris} scale={[1.32, 0.16, 0.14]} />
              <mesh position={[0, 2.66, 0.56]} geometry={geos.box} material={res.verdigris} scale={[1.32, 0.16, 0.14]} />
              {/* Decorative white station sign scroll mounted under the front cornice beam (visible in z3_standees_8x!) */}
              <mesh position={[0, 2.5, 0.57]} geometry={geos.box} material={res.creamTrim} scale={[0.46, 0.15, 0.04]} />
              {/* 5 Continuous YZ-plane semicircular ironwork arches (90° orthogonal to center XY arch!) spanning front (+0.56) <-> back (-0.24) */}
              {[-0.56, -0.28, 0, 0.28, 0.56].map((ax) => (
                <mesh key={ax} position={[ax, 2.72, 0.16]} geometry={geos.stSideArch} material={res.verdigris} />
              ))}
              {/* Longitudinal ridge & shoulder purlins linking the orthogonal YZ arches along X */}
              <mesh position={[0, 3.05, 0.16]} geometry={geos.box} material={res.verdigris} scale={[1.26, 0.04, 0.04]} />
              <mesh position={[0, 2.94, -0.12]} geometry={geos.box} material={res.verdigris} scale={[1.26, 0.03, 0.03]} />
              <mesh position={[0, 2.94, 0.44]} geometry={geos.box} material={res.verdigris} scale={[1.26, 0.03, 0.03]} />
              {/* Low wooden slat bench sitting cleanly inside each side bay */}
              <mesh position={[0, 0.44, 0.16]} geometry={geos.box} material={res.darkWood} scale={[1.06, 0.06, 0.36]} />
              <mesh position={[-0.44, 0.22, 0.16]} geometry={geos.box} material={res.verdigris} scale={[0.06, 0.42, 0.34]} />
              <mesh position={[0.44, 0.22, 0.16]} geometry={geos.box} material={res.verdigris} scale={[0.06, 0.42, 0.34]} />
            </group>
          ))}

          {/* Center tall vaulted arch bay (open front XY arch + thick dark-green back arch tympanum leaving small central lunette!) */}
          <mesh position={[0, 1.38, -0.22]} geometry={geos.box} material={res.stationPosterMat} scale={[1.56, 2.56, 0.08]} />
          <mesh position={[0, 2.74, -0.24]} geometry={geos.box} material={res.verdigris} scale={[1.76, 0.12, 0.14]} />
          <mesh position={[0, 2.78, 0.56]} geometry={geos.stMainArch} material={res.verdigris} />
          <mesh position={[0, 2.78, -0.24]} geometry={geos.stBackArch} material={res.verdigris} />
          {/* Longitudinal purlins connecting the front and back center arches */}
          <mesh position={[0, 3.59, 0.16]} geometry={geos.box} material={res.verdigris} scale={[0.05, 0.05, 0.86]} />
          <mesh position={[-0.58, 3.36, 0.16]} geometry={geos.box} material={res.verdigris} scale={[0.04, 0.04, 0.86]} />
          <mesh position={[0.58, 3.36, 0.16]} geometry={geos.box} material={res.verdigris} scale={[0.04, 0.04, 0.86]} />
          <mesh position={[0, 2.78, 0.16]} geometry={geos.stRoof} material={res.glassPane} />

          {/* 4 Rear structural columns (z = -0.24) + cantilevered right-triangle corbel brackets supporting the 0.80 m projecting front awning! */}
          {([-2.12, -0.86, 0.86, 2.12] as const).map((cxCol) => (
            <group key={cxCol} position={[cxCol, 0, 0]}>
              <mesh position={[0, 1.4, -0.24]} geometry={geos.box} material={res.verdigris} scale={[0.12, 2.8, 0.12]} />
              <mesh position={[0, 2.66, -0.24]} geometry={geos.stBracket} material={res.verdigris} />
              <mesh position={[0, 2.68, 0.16]} geometry={geos.box} material={res.verdigris} scale={[0.1, 0.14, 0.92]} />
            </group>
          ))}
        </group>

        {/* 2 Official life-size character standees de-projected from z3_standees_8x (accounting for SW->NE camera parallax & true height difference!):
            left=#1 남탐정 (2.00 m tall w/ top-hat) near front-left (-1.95, +0.72), right=#0 여탐정 (1.68 m) at front edge before right bay (+1.18, +0.88)! */}
        <group position={[-1.95, 0.1, 0.72]} rotation={[0, 0.16, 0]}>
          <mesh position={[0, 1.0, 0]} geometry={geos.plane} material={res.standeeMats.detectiveM} scale={[1.24, 2.0, 1]} />
          <mesh position={[0, 0.01, 0]} geometry={geos.cyl} material={res.creamTrim} scale={[0.44, 0.02, 0.24]} />
        </group>
        <group position={[1.18, 0.1, 0.88]} rotation={[0, -0.14, 0]}>
          <mesh position={[0, 0.84, 0]} geometry={geos.plane} material={res.standeeMats.detectiveF} scale={[1.05, 1.68, 1]} />
          <mesh position={[0, 0.01, 0]} geometry={geos.cyl} material={res.creamTrim} scale={[0.42, 0.02, 0.24]} />
        </group>
      </group>

      {/* ========================================= 4. 시연 대기존 (Open Queue Area) ========================================= */}
      {/* Completely open-air queue area between Zone 3 (Silvernia Station) and Zone 5 (Demo Hall South Wall at z = -1.1):
          ZERO surrounding walls; ornate dark Victorian wrought-iron queue fences (instanced below) + Victorian double-lantern streetlamp (visible in z3_z4_zoom!) */}
      <group position={[11.52, 0, 2.75]} {...TAG("A02 시연 대기존 가로등", "4. 시연 대기존")}>
        {/* Fluted dark forest-green Victorian lamp post + decorative base plinth */}
        <mesh position={[0, 0.28, 0]} geometry={geos.cyl} material={res.verdigris} scale={[0.22, 0.56, 0.22]} />
        <mesh position={[0, 1.65, 0]} geometry={geos.cyl8} material={res.verdigris} scale={[0.075, 2.75, 0.075]} />
        {/* Top finial & curved horizontal double-lantern crossbar */}
        <mesh position={[0, 3.12, 0]} geometry={geos.cone} material={res.verdigris} scale={[0.14, 0.26, 0.14]} />
        <mesh position={[0, 2.78, 0]} geometry={geos.box} material={res.verdigris} scale={[0.92, 0.055, 0.055]} />
        {/* Two hanging Victorian lanterns with warm glowing glass cores */}
        {([-0.42, 0.42] as const).map((lx) => (
          <group key={lx} position={[lx, 2.52, 0]}>
            <mesh position={[0, 0.16, 0]} geometry={geos.cone} material={res.verdigris} scale={[0.24, 0.14, 0.24]} />
            <mesh position={[0, 0.0, 0]} geometry={geos.cyl8} material={res.warmGlow} scale={[0.16, 0.22, 0.16]} />
            <mesh position={[0, -0.13, 0]} geometry={geos.cone} material={res.verdigris} rotation={[Math.PI, 0, 0]} scale={[0.18, 0.1, 0.18]} />
          </group>
        ))}
      </group>

      {/* =========================================== 5. 시연존 (NE Demo Hall) =========================================== */}
      <group {...TAG("A02 시연존", "5. 시연존 (50석)")}>
        {/* East exterior wall of Demo Hall ONLY (z = -6.9 .. -1.1, closed exterior wall with 2 dark-framed Victorian windows — Zone 4 south of z=-1.1 is open!) */}
        <mesh position={[14.2, 3.35, -4.0]} geometry={geos.box} material={res.ivoryWall} scale={[0.26, 0.8, 5.85]} />
        <mesh position={[14.2, 3.8, -4.0]} geometry={geos.box} material={res.creamTrim} scale={[0.42, 0.16, 6.02]} />
        <mesh position={[14.2, 1.88, -6.4]} geometry={geos.box} material={res.ivoryWall} scale={[0.28, 3.74, 1.02]} />
        <mesh position={[14.2, 1.88, -4.0]} geometry={geos.box} material={res.ivoryWall} scale={[0.28, 3.74, 1.2]} />
        <mesh position={[14.2, 1.88, -1.6]} geometry={geos.box} material={res.ivoryWall} scale={[0.28, 3.74, 1.02]} />
        {/* Closed dark-framed Victorian windows on the east exterior wall (not exterior doors; exit is on North!) */}
        {([-5.25, -2.75] as const).map((ez) => (
          <group key={ez} position={[14.2, 0, ez]}>
            <mesh position={[0, 0.6, 0]} geometry={geos.box} material={res.ivoryWall} scale={[0.26, 1.18, 1.32]} />
            <mesh position={[0, 1.22, 0]} geometry={geos.box} material={res.creamTrim} scale={[0.32, 0.08, 1.36]} />
            <mesh position={[0, 2.08, 0]} geometry={geos.box} material={res.glassPane} scale={[0.04, 1.72, 1.28]} />
            <mesh position={[0, 2.08, -0.64]} geometry={geos.box} material={res.darkMetal} scale={[0.28, 1.76, 0.07]} />
            <mesh position={[0, 2.08, 0.64]} geometry={geos.box} material={res.darkMetal} scale={[0.28, 1.76, 0.07]} />
            <mesh position={[0, 2.94, 0]} geometry={geos.box} material={res.darkMetal} scale={[0.28, 0.08, 1.35]} />
          </group>
        ))}
        <WallSconce pos={[14.35, 2.15, -4.0]} rotY={Math.PI / 2} size="narrow" geos={geos} res={res} />

        {/* West divider wall between Demo Zone (5) and Event Zone (6) + inner wall sconce seen next to red standee */}
        <mesh position={[1.75, 1.88, -4.0]} geometry={geos.box} material={res.ivoryWall} scale={[0.26, 3.74, 5.85]} />
        <WallSconce pos={[1.6, 2.15, -3.2]} rotY={-Math.PI / 2} geos={geos} res={res} />
        {/* Slim vertical royal-indigo pennant accent on the corner beside Zone 6 (seen in right render!) */}
        <mesh position={[2.08, 2.2, -7.06]} geometry={geos.box} material={res.indigo} scale={[0.14, 1.75, 0.04]} />
        {/* Warm glowing interior ceiling inside Demo Hall so the glass arcades read brightly lit (right render!) */}
        <mesh position={[8.0, 3.56, -4.0]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.warmGlow} scale={[12.1, 5.5, 1]} />

        {/* South Victorian Facade of Demo Hall (z = -1.1, facing open Queue Zone 4 & Zone 3! Exact match to z5_south_6x & z5_north_6x!):
            Left solid wall behind Main Stage (x = 1.75..8.85) + WIDE OPEN ARCHWAY ENTRANCE from Queue Zone 4 (x = 8.85..12.25, floor-to-arch!)
            + Right pier with wide sconce (x = 12.25..14.2) */}
        <mesh position={[5.3, 1.88, -1.1]} geometry={geos.box} material={res.ivoryWall} scale={[7.1, 3.74, 0.28]} />
        <mesh position={[8.0, 3.8, -1.1]} geometry={geos.box} material={res.creamTrim} scale={[12.75, 0.16, 0.44]} />
        {/* Wide OPEN segmental archway entrance (x = 8.85 .. 12.25, completely open to floor so visitors walk straight from Zone 4 into Zone 5!) */}
        <group position={[10.55, 0, -1.1]}>
          <mesh geometry={geos.demoSouthArch} material={res.ivoryWall} />
          {/* Crisp recessed outer frame molding around the archway (visible in z5_south_6x!) */}
          <mesh position={[-1.68, 1.62, 0.15]} geometry={geos.box} material={res.creamTrim} scale={[0.08, 3.24, 0.05]} />
          <mesh position={[1.68, 1.62, 0.15]} geometry={geos.box} material={res.creamTrim} scale={[0.08, 3.24, 0.05]} />
          <mesh position={[0, 3.22, 0.15]} geometry={geos.box} material={res.creamTrim} scale={[3.44, 0.08, 0.05]} />
        </group>
        {/* Right pier carrying the iconic wide cartouche wall sconce (sconce_left_panel in left render!) */}
        <mesh position={[13.24, 1.88, -1.1]} geometry={geos.box} material={res.ivoryWall} scale={[1.98, 3.74, 0.28]} />
        <WallSconce pos={[13.24, 2.22, -0.95]} rotY={0} size="wide" geos={geos} res={res} />

        {/* North Victorian Facade (exact match to z5_north_6x!):
            Two flanking white-mullioned French-door window bays (x=[5.1..7.4] & x=[9.0..11.3]) + OPEN CENTER EXIT (x=[7.4..9.0]) directly under "실버 팰리스" gable crest! */}
        <mesh position={[8.0, 3.35, -6.9]} geometry={geos.box} material={res.ivoryWall} scale={[12.55, 0.8, 0.28]} />
        <mesh position={[8.0, 3.8, -6.9]} geometry={geos.box} material={res.creamTrim} scale={[12.75, 0.16, 0.44]} />

        {/* Solid side piers flanking the wide center arcade & right brass-gate niche (no blocking center pier at x=8.2!) */}
        <mesh position={[2.12, 1.88, -6.9]} geometry={geos.box} material={res.ivoryWall} scale={[0.76, 3.74, 0.32]} />
        <mesh position={[4.42, 1.88, -6.9]} geometry={geos.box} material={res.ivoryWall} scale={[1.38, 3.74, 0.32]} />
        <mesh position={[12.75, 1.88, -6.9]} geometry={geos.box} material={res.ivoryWall} scale={[2.9, 3.74, 0.32]} />

        {/* Ornate nine-patch wall sconces flanking the demo arcade (exact positions in z5_north_6x!) */}
        <WallSconce pos={[4.42, 2.15, -7.06]} rotY={Math.PI} size="narrow" geos={geos} res={res} />
        <WallSconce pos={[12.6, 2.15, -7.06]} rotY={Math.PI} size="narrow" geos={geos} res={res} />

        {/* Center wide arcade header + OPEN CENTER EXIT threshold (x=[7.4..9.0] directly under gable crest, matching z5_north_6x!) */}
        <mesh position={[8.2, 2.94, -6.9]} geometry={geos.box} material={res.darkWood} scale={[6.24, 0.09, 0.22]} />
        <mesh position={[8.2, 0.03, -6.9]} geometry={geos.box} material={res.darkWood} scale={[1.64, 0.03, 0.34]} />

        {/* Left & Right white-panel French-door window bays flanking the open center exit (x=[5.1..7.4] and x=[9.0..11.3]) */}
        {[6.25, 10.15].map((ax) => (
          <group key={ax} position={[ax, 0, -6.9]}>
            {/* White lower French-door kick-plate panels (clearly white in z5_north_6x!) */}
            <mesh position={[0, 0.52, 0]} geometry={geos.box} material={res.ivoryWall} scale={[2.28, 1.02, 0.14]} />
            {/* Upper multi-pane white glass grid */}
            <mesh position={[0, 2.0, 0]} geometry={geos.box} material={res.glassPane} scale={[2.28, 1.9, 0.04]} />
            <mesh position={[-1.12, 1.5, 0]} geometry={geos.box} material={res.ivoryWall} scale={[0.09, 2.94, 0.16]} />
            <mesh position={[-0.38, 1.5, 0]} geometry={geos.box} material={res.ivoryWall} scale={[0.07, 2.94, 0.14]} />
            <mesh position={[0.38, 1.5, 0]} geometry={geos.box} material={res.ivoryWall} scale={[0.07, 2.94, 0.14]} />
            <mesh position={[1.12, 1.5, 0]} geometry={geos.box} material={res.ivoryWall} scale={[0.09, 2.94, 0.16]} />
            <mesh position={[0, 2.26, 0]} geometry={geos.box} material={res.ivoryWall} scale={[2.3, 0.08, 0.16]} />
            <mesh position={[0, 1.04, 0]} geometry={geos.box} material={res.ivoryWall} scale={[2.3, 0.08, 0.16]} />
          </group>
        ))}

        {/* Closed ornate brass-filigree arched decorative gate on the right side of Demo Facade (x=[2.5..3.7], matching z5_north_6x!) */}
        <group position={[3.12, 0, -6.9]}>
          <mesh position={[-0.58, 1.48, 0]} geometry={geos.box} material={res.gold} scale={[0.07, 2.88, 0.12]} />
          <mesh position={[0.58, 1.48, 0]} geometry={geos.box} material={res.gold} scale={[0.07, 2.88, 0.12]} />
          <mesh position={[0, 2.92, 0]} geometry={geos.box} material={res.gold} scale={[1.24, 0.08, 0.12]} />
          <mesh position={[0, 1.44, 0]} geometry={geos.box} material={res.gold} scale={[1.14, 0.05, 0.06]} />
          {[-0.36, -0.18, 0, 0.18, 0.36].map((gx) => (
            <mesh key={gx} position={[gx, 1.44, 0]} geometry={geos.box} material={res.gold} scale={[0.032, 2.82, 0.04]} />
          ))}
        </group>

        {/* Pale silver-lavender semi-circular gable crest "실버 팰리스" atop the Demo Arcade (exact 3:1 aspect matching 768×256 canvas) */}
        <mesh position={[8.2, 4.42, -6.92]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.gableMat} scale={[4.1, 1.367, 1]} />

        {/* 5 Double-sided Demo PC Desk Rows (exact layout in plan #5!) */}
        {A02_DEMO_ROW_XS.map((rx) => (
          <group key={rx}>
            <mesh position={[rx, 0.38, -4.1]} geometry={geos.box} material={res.ivoryWall} scale={[0.94, 0.74, 3.92]} />
            <mesh position={[rx, 0.76, -4.1]} geometry={geos.box} material={res.creamTrim} scale={[1.0, 0.04, 3.98]} />
            <mesh position={[rx, 1.0, -4.1]} geometry={geos.box} material={res.creamTrim} scale={[0.06, 0.44, 3.92]} />
          </group>
        ))}
      </group>

      {/* ======================================= 6. 이벤트 체험존 (N-Center Bay) ======================================== */}
      {/* Exact match to center of right render: shorter recessed white wall, completely open empty floor, framed artwork collage, 2 flanking standees */}
      <group {...TAG("A02 이벤트 체험존", "6. 이벤트 체험존")}>
        <mesh position={[-2.5, 1.56, -1.1]} geometry={geos.box} material={res.ivoryWall} scale={[8.6, 3.08, 0.28]} />
        <mesh position={[-2.5, 3.14, -1.1]} geometry={geos.box} material={res.creamTrim} scale={[8.72, 0.12, 0.38]} />
        {/* Crisp framed artwork & poster collage exhibition wall (center of right render!) */}
        <mesh position={[-2.5, 1.68, -1.26]} rotation={[0, Math.PI, 0]} geometry={geos.box} material={res.galleryMat} scale={[6.3, 2.08, 0.06]} />

        {/* 2 Official life-size Character Standees flanking the gallery wall (left=#8 붉은 장미, right=#5 신시아 2세!) */}
        <group position={[1.05, 0.03, -1.55]} rotation={[0, Math.PI + 0.14, 0]}>
          <mesh position={[0, 0.88, 0]} geometry={geos.plane} material={res.standeeMats.redRose} scale={[1.1, 1.76, 1]} />
          <mesh position={[0, 0.015, 0]} geometry={geos.cyl} material={res.darkMetal} scale={[0.56, 0.03, 0.34]} />
        </group>
        <group position={[-6.05, 0.03, -1.55]} rotation={[0, Math.PI - 0.14, 0]}>
          <mesh position={[0, 0.72, 0]} geometry={geos.plane} material={res.standeeMats.cynthia} scale={[0.92, 1.44, 1]} />
          <mesh position={[0, 0.015, 0]} geometry={geos.cyl} material={res.darkMetal} scale={[0.52, 0.03, 0.32]} />
        </group>
      </group>

      {/* ========================================= 7. 경품 수령처 (NW Curved-Diagonal Pavilion) ========================================= */}
      {/* Exact match to official top-down plan (img3 #7), right sneak-peek render (NE diagonal open counter), and left render (South Zone 1 arch):
          NW semicircular drum + 36° NE diagonal open segmental-arched counter window + diagonal inner prize shelves + East curved shoulder + South arched wall */}
      <group {...TAG("A02 경품 수령처", "7. 경품 수령처")}>
        {/* Solid hollow-center perimeter walls (West, NW turret, South wall, SE staff block), overhanging roof slab & eaves cornice */}
        <mesh geometry={geos.prizeWallMass} material={res.ivoryWall} />
        <mesh geometry={geos.prizeRoofSlab} material={res.ivoryWall} />
        <mesh geometry={geos.prizeCornice} material={res.creamTrim} />

        {/* Taller white rear parapet box rising behind the East/SE half of the white balustrade (exact match to upper-left of z7_right!) */}
        <mesh position={[-9.75, 4.08, -0.05]} geometry={geos.box} material={res.ivoryWall} scale={[3.65, 0.78, 1.95]} />

        {/* Diagonal NE Counter Facade & Open Interior Room:
            Runs from East (-7.90, -1.85) to NW (-12.25, -5.05), center (-10.075, -3.45), outward NE normal (+0.593, -0.806) -> rotY = 2.507 rad */}
        <group position={[-10.075, 0, -3.45]} rotation={[0, 2.507, 0]}>
          {/* Front white facade wall with TRUE open segmental-arched counter window & East staff doorway */}
          <mesh geometry={geos.prizeArchWall} material={res.ivoryWall} />
          {/* Pale-lavender segmental arch molding framing the open window */}
          <mesh position={[0, 0, 0.125]} geometry={geos.prizeArchTrim} material={res.lavenderTrim} />
          {/* Dark shadowed backing behind the recessed East staff doorway (right render!) */}
          <mesh position={[-2.27, 1.24, -0.14]} geometry={geos.box} material={res.darkMetal} scale={[0.58, 2.48, 0.06]} />

          {/* Lower pale-lavender molded Victorian front counter desk + crisp white countertop slab */}
          <mesh position={[0, 0.53, 0.04]} geometry={geos.box} material={res.prizeCounterMat} scale={[3.0, 1.04, 0.34]} />
          <mesh position={[0, 1.07, 0.06]} geometry={geos.box} material={res.ivoryWall} scale={[3.1, 0.06, 0.54]} />

          {/* Top lavender cornice frieze strip above pilasters (visible in z7_right!) */}
          <mesh position={[0, 3.55, 0.13]} geometry={geos.box} material={res.lavenderTrim} scale={[5.42, 0.16, 0.05]} />

          {/* Left & Right classical fluted pilasters flanking the arched counter bay */}
          {([-1.76, 1.76] as const).map((px) => (
            <group key={px} position={[px, 0, 0.14]}>
              <mesh position={[0, 1.83, 0]} geometry={geos.box} material={res.ivoryWall} scale={[0.44, 3.66, 0.14]} />
              <mesh position={[0, 3.44, 0.04]} geometry={geos.box} material={res.creamTrim} scale={[0.54, 0.24, 0.16]} />
              <mesh position={[0, 0.16, 0.03]} geometry={geos.box} material={res.creamTrim} scale={[0.52, 0.32, 0.16]} />
              <mesh position={[0, 1.83, 0.065]} geometry={geos.box} material={res.lavenderTrim} scale={[0.06, 2.7, 0.03]} />
            </group>
          ))}

          {/* Two royal-indigo swallowtail hanging pennants (East above staff doorway + NW curved bay) */}
          <mesh position={[-2.27, 2.46, 0.18]} geometry={geos.plane} material={res.pennantMat} scale={[0.42, 1.18, 1]} />
          <mesh position={[2.38, 2.46, 0.18]} geometry={geos.plane} material={res.pennantMat} scale={[0.42, 1.18, 1]} />

          {/* OPEN INTERIOR visible through the segmental-arched counter window (exact match to z7_right & z7_grid!) */}
          {/* Warm-lit white interior ceiling */}
          <mesh position={[0.2, 3.48, -1.05]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.warmGlow} scale={[4.4, 1.85, 1]} />
          {/* Diagonal inner back shelf wall (exact match to the thick dark diagonal bar in img3 #7!) */}
          <mesh position={[1.08, 1.83, -1.66]} geometry={geos.box} material={res.ivoryWall} scale={[4.35, 3.64, 0.22]} />
          {/* Central white vertical dividing post inside the open counter window (visible in z7_right!) */}
          <mesh position={[0, 1.83, -1.02]} geometry={geos.box} material={res.ivoryWall} scale={[0.24, 3.62, 0.26]} />
          {/* 4 Tiers of horizontal white prize shelves inside the counter room (clearly visible through the open arch!) */}
          {[1.34, 1.7, 2.06, 2.42].map((sy) => (
            <mesh key={sy} position={[0, sy, -1.36]} geometry={geos.box} material={res.creamTrim} scale={[2.94, 0.055, 0.48]} />
          ))}
        </group>

        {/* South Wall facing Zone 1 (+z, visible behind the left edge of the LED screen in z7_left!) */}
        <mesh position={[-11.15, 1.85, 1.0]} geometry={geos.plane} material={res.prizeSouthArchMat} scale={[5.6, 3.62, 1]} />
        {/* Two rounded SW/SE projecting corner pilaster bases (matching the two rounded feet at bottom of img3 #7!) */}
        <mesh position={[-13.85, 1.85, 1.06]} geometry={geos.cyl} material={res.ivoryWall} scale={[0.74, 3.66, 0.56]} />
        <mesh position={[-8.48, 1.85, 1.06]} geometry={geos.cyl} material={res.ivoryWall} scale={[0.74, 3.66, 0.56]} />
      </group>

      {/* ==================================== 8. OVERHEAD HEIGHTENED HALF-CYLINDER & 2-PART EAVES ==================================== */}
      <group position={[-0.2, 0, -0.3]} {...TAG("A02 상부 아치 구조물", "8. 높인 반원기둥·트러스·평면 2분할 연장면")}>
        {/* Open-ended heightened half-cylinder (curved side shell only, no end caps; open-web arch trusses wrap both ends):
            continuous opaque white exterior + evenly axis-parallel subdivided sky-blue interior */}
        <mesh position={[0, 6.95, 0]} geometry={geos.canopyOuter} material={res.canopyOuterMat} />
        <mesh position={[0, 6.95, 0]} geometry={geos.canopyInner} material={res.canopyInnerMat} />

        {/* 2-Part FLAT horizontal extension wings held level at y = 6.95 on BOTH front (+z) and back (-z) sides:
            (1) Inner part: sky-blue translucent gridded glass strip (z = ±2.30 -> ±3.06)
            (2) Outer part: opaque white finely ribbed panel (z = ±3.06 -> ±4.25) */}
        {([1, -1] as const).map((sgn) => (
          <group key={sgn}>
            <mesh position={[0, 6.95, sgn * 2.68]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.extBlueMat} scale={[25.6, 0.76, 1]} />
            <mesh position={[0, 6.95, sgn * 3.655]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.extWhiteMat} scale={[25.6, 1.19, 1]} />
          </group>
        ))}

        {/* Freestanding glowing white official channel-letter signs mounted onto the outer steel truss face (y = 6.82..7.08):
            Measured directly off the 464px canopy width in img2 -> 25.8m:
            - ElementA: 4.50 m × 0.896 m (exact 5.021:1 native ratio), top flush with upper truss chord
            - 실버 팰리스: 3.80 m × 1.235 m (exact 3.077:1 native ratio), top flourishes flush with upper truss chord
            From outside either long side: viewer's LEFT end = ElementA, viewer's RIGHT end = 실버 팰리스 */}
        {/* Front (+z, facing south): left (-x) = ElementA, right (+x) = 실버 팰리스 */}
        <mesh position={[-10.55, 6.72, 4.41]} geometry={geos.plane} material={res.signEnMat} scale={[4.5, 0.896, 1]} />
        <mesh position={[-10.55, 6.72, 4.37]} geometry={geos.plane} material={res.signEnMat} scale={[4.5, 0.896, 1]} />
        <mesh position={[10.85, 6.62, 4.41]} geometry={geos.plane} material={res.signKoMat} scale={[3.8, 1.235, 1]} />
        <mesh position={[10.85, 6.62, 4.37]} geometry={geos.plane} material={res.signKoMat} scale={[3.8, 1.235, 1]} />
        {/* Back (-z, facing north): viewer's left (+x) = ElementA, viewer's right (-x) = 실버 팰리스 */}
        <mesh position={[10.55, 6.72, -4.41]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.signEnMat} scale={[4.5, 0.896, 1]} />
        <mesh position={[10.55, 6.72, -4.37]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.signEnMat} scale={[4.5, 0.896, 1]} />
        <mesh position={[-10.85, 6.62, -4.41]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.signKoMat} scale={[3.8, 1.235, 1]} />
        <mesh position={[-10.85, 6.62, -4.37]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.signKoMat} scale={[3.8, 1.235, 1]} />

        {/* 8 Thin dark-steel suspension rigging cables up to KINTEX 15 m ceiling */}
        {cablePts.map(([kx, kz], i) => (
          <mesh key={i} position={[kx, 10.975, kz]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.035, 8.05, 0.035]} />
        ))}

        {/* Official Character Hanging Tapestries matched against both sneak-peek renders:
            Back (-z) truss (5): +8 벤담, +4 붉은 장미, 0 신데렐라, -4 퍼소, -8 렉스
            Front (+z) truss (4 staggered): +6 그라티아, +2 탐정(남), -2 탐정(여), -6 알프 */}
        {BACK_TAPESTRIES.map((t, i) => (
          <group key={`b-${t.id}`} position={[t.x, 5.95, -2.28]}>
            <mesh position={[0, 0.88, 0]} geometry={geos.box} material={res.darkMetal} scale={[1.04, 0.035, 0.035]} />
            <mesh
              rotation={[0, Math.PI, 0]}
              geometry={geos.plane}
              material={res.backTapestryMats[i]}
              scale={[0.98, 1.72, 1]}
              {...TAG("A02 천장 캐릭터 태피스트리", `후면 ${t.label}`)}
            />
          </group>
        ))}
        {FRONT_TAPESTRIES.map((t, i) => (
          <group key={`f-${t.id}`} position={[t.x, 5.95, 2.28]}>
            <mesh position={[0, 0.88, 0]} geometry={geos.box} material={res.darkMetal} scale={[1.04, 0.035, 0.035]} />
            <mesh
              geometry={geos.plane}
              material={res.frontTapestryMats[i]}
              scale={[0.98, 1.72, 1]}
              {...TAG("A02 천장 캐릭터 태피스트리", `전면 ${t.label}`)}
            />
          </group>
        ))}
      </group>

      {/* ================================================= INSTANCED DETAILS ================================================= */}
      <InstancedBoxes items={instances.monitorBodies} geometry={geos.box} material={res.darkMetal} tag={TAG("A02 시연 PC 모니터", "5. 시연존")} />
      <InstancedBoxes items={instances.monitorStands} geometry={geos.box} material={res.darkMetal} tag={TAG("A02 시연 PC 스탠드", "5. 시연존")} />
      <InstancedBoxes items={instances.monitorScreens} geometry={geos.box} material={res.demoMonMat} tag={TAG("A02 시연 화면", "5. 시연존")} />
      <InstancedBoxes items={instances.keyboards} geometry={geos.box} material={res.darkMetal} tag={TAG("A02 시연 키보드", "5. 시연존")} />
      <InstancedBoxes items={instances.chairSeats} geometry={geos.box} material={res.darkMetal} tag={TAG("A02 시연 의자", "5. 시연존")} />
      <InstancedBoxes items={instances.chairBacks} geometry={geos.box} material={res.darkMetal} tag={TAG("A02 시연 의자", "5. 시연존")} />
      <InstancedBoxes items={instances.chairBases} geometry={geos.cyl8} material={res.darkMetal} tag={TAG("A02 시연 의자", "5. 시연존")} />
      <InstancedBoxes items={instances.queueFences} geometry={geos.box} material={res.verdigris} tag={TAG("A02 시연 대기 철제 울타리", "4. 시연 대기존")} />
      <InstancedBoxes items={instances.roofBalusters} geometry={geos.box} material={res.ivoryWall} tag={TAG("A02 옥상 난간", "7. 경품 수령처")} />
      <InstancedBoxes items={instances.trussStruts} geometry={geos.box} material={res.trussSteel} tag={TAG("A02 상부 철제 트러스 프레임", "8. 공중 구조물 트러스")} />
      <InstancedBoxes items={instances.spotlights} geometry={geos.cyl8} material={res.darkMetal} tag={TAG("A02 캐노피 조명", "8. 상부 캐노피")} />
      <InstancedBoxes items={instances.spotLenses} geometry={geos.cyl8} material={res.warmGlow} tag={TAG("A02 캐노피 조명", "8. 상부 캐노피")} />
      <InstancedBoxes items={instances.stageTopLights} geometry={geos.cyl8} material={res.darkMetal} tag={TAG("A02 무대 상부 조명", "2. 메인 스테이지")} />
    </group>
  );
};
