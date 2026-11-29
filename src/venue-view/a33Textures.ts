import { useEffect, useState } from "react";
import * as THREE from "three";

export const A33_CHAR_IDS = [
  "erin",
  "anna",
  "riria",
  "souka",
  "yuki",
  "lea",
  "ren",
  "mayoi",
  "luna",
  "akina",
  "haru",
  "mai",
  "hoshi-chan",
] as const;
export type A33CharId = (typeof A33_CHAR_IDS)[number];

export const A33_ART_IDS = [
  "skyline-tokyo",
  "ticket-kv",
  "minato-tv",
  "demo-group",
  "agf-kv",
  "cinema-1",
  "cinema-2",
  "cinema-3",
] as const;
export type A33ArtId = (typeof A33_ART_IDS)[number];

export type A33Assets = {
  logo: HTMLImageElement | null;
  logoKo: HTMLImageElement | null;
  nc: HTMLImageElement | null;
  d1Wordmark: HTMLImageElement | null;
  d1Mark: HTMLImageElement | null;
  chars: Partial<Record<A33CharId, HTMLImageElement>>;
  art: Partial<Record<A33ArtId, HTMLImageElement>>;
};

export const useA33Assets = (): A33Assets => {
  const [assets, setAssets] = useState<A33Assets>({
    logo: null,
    logoKo: null,
    nc: null,
    d1Wordmark: null,
    d1Mark: null,
    chars: {},
    art: {},
  });

  useEffect(() => {
    let live = true;
    const load = (url: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
    const base = "/maps/agf-2026/booths/a33";
    Promise.all([
      load(`${base}/logo.svg`),
      load(`${base}/logo-ko.webp`),
      load(`${base}/nc.webp`),
      load(`${base}/d1-wordmark.webp`),
      load(`${base}/d1-mark.webp`),
      ...A33_CHAR_IDS.map((id) => load(`${base}/chars/${id}.webp`)),
      ...A33_ART_IDS.map((id) => load(`${base}/art/${id}.webp`)),
    ]).then(([logo, logoKo, nc, d1Wordmark, d1Mark, ...rest]) => {
      if (!live) return;
      const chars: Partial<Record<A33CharId, HTMLImageElement>> = {};
      A33_CHAR_IDS.forEach((id, i) => {
        const im = rest[i];
        if (im) chars[id] = im;
      });
      const art: Partial<Record<A33ArtId, HTMLImageElement>> = {};
      A33_ART_IDS.forEach((id, i) => {
        const im = rest[A33_CHAR_IDS.length + i];
        if (im) art[id] = im;
      });
      setAssets({ logo, logoKo, nc, d1Wordmark, d1Mark, chars, art });
    });
    return () => {
      live = false;
    };
  }, []);

  return assets;
};

const FONT = `"boken-labels", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;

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

const drawContained = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
};

const drawCover = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, alignY = 0.5) => {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) * alignY;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
};

const tintImage = (img: HTMLImageElement, color: string, w: number, h: number, padX = 0, padY = 0) => {
  const { c, ctx } = makeCanvas(w, h);
  drawContained(ctx, img, padX, padY, w - padX * 2, h - padY * 2);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
};

const drawFourPointStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, rOuter: number, rInner: number, color: string) => {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const drawFivePointStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, rOuter: number, rInner: number, fill: string, stroke?: string) => {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2, rOuter * 0.08);
    ctx.stroke();
  }
  ctx.restore();
};

/* ------------------------------------------------------ 1. Overhead Sky Ribbon ------------------------------------------------------ */

/** Panoramic daytime Tokyo skyline matched 1:1 to its 3D plane aspect (south 59×2.3 vs side 15.45×2.3, zero stretch). */
export const makeSkylineBannerTexture = (aniso: number, _skylineImg: HTMLImageElement | null, aspect = 25.65, showTower = true) => {
  const H = 256;
  const W = Math.min(4096, Math.max(1024, Math.round(H * aspect)));
  const { c, ctx } = makeCanvas(W, H);
  // Horizontal scale compensation when W is capped at 4096 for ultra-wide 25.65:1 south ribbon
  const xComp = (H * aspect) / W;

  // Crisp daytime Tokyo blue sky gradient (matching view-1.webp)
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#4f8ed8");
  sky.addColorStop(0.38, "#7ab0ea");
  sky.addColorStop(0.72, "#bdd8f4");
  sky.addColorStop(1, "#4e6485");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Soft sunlit daytime cirrus clouds across the upper sky
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  const cloudCount = Math.max(10, Math.round(W / 128));
  for (let i = 0; i < cloudCount; i++) {
    const cx = (i * 157 + 60) % W;
    const cy = 28 + (i % 5) * 18;
    ctx.beginPath();
    ctx.ellipse(cx, cy, (95 + (i % 4) * 35) / xComp, 14 + (i % 3) * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle shooting-star light streaks across the sky (Astrae Oratio motif)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
  ctx.lineWidth = 1.5;
  const streakCount = Math.max(6, Math.round(W / 260));
  for (let i = 0; i < streakCount; i++) {
    const sx = (i * 271 + 110) % W;
    const sy = 14 + (i % 3) * 22;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 56 / xComp, sy + 38);
    ctx.stroke();
    drawFourPointStar(ctx, sx - 56 / xComp, sy + 38, 4.2, 1.2, "rgba(255,255,255,0.85)");
  }

  // Distant atmospheric skyline haze (widths scaled by 1/xComp so buildings stay crisp and undistorted!)
  const drawLayer = (seed: number, baseH: number, maxH: number, color: string, litColor: string, step: number) => {
    let x = 0;
    let n = seed;
    const s = Math.max(6, Math.round(step / xComp));
    while (x < W) {
      n = (n * 1664525 + 1013904223) >>> 0;
      const bw = s + (n % (s * 2));
      const bh = baseH + ((n >>> 8) % maxH);
      ctx.fillStyle = color;
      ctx.fillRect(x, H - bh, Math.max(3, bw - 2), bh);
      ctx.fillStyle = litColor;
      ctx.fillRect(x, H - bh, Math.max(3, bw - 2), 2);
      if (bw > 10 && bh > 34) {
        for (let wy = H - bh + 7; wy < H - 8; wy += 8) {
          for (let wx = x + 2; wx < x + bw - 4; wx += Math.max(4, Math.round(5 / xComp))) {
            if (((wx + wy + n) & 7) > 2) ctx.fillRect(wx, wy, 2, 4);
          }
        }
      }
      x += bw;
    }
  };
  drawLayer(17, 52, 66, "rgba(128, 158, 200, 0.65)", "rgba(235, 245, 255, 0.35)", 28);
  drawLayer(73, 38, 82, "rgba(74, 102, 146, 0.82)", "rgba(220, 238, 255, 0.38)", 22);
  drawLayer(191, 22, 62, "rgba(42, 60, 94, 0.92)", "rgba(240, 246, 255, 0.36)", 18);

  // Park greenery / cherry-blossom hints along the bottom skyline base
  for (let i = 0; i < Math.round(W / 95); i++) {
    const px = (i * 103 + 20) % W;
    ctx.fillStyle = i % 3 === 0 ? "rgba(228, 192, 210, 0.35)" : "rgba(56, 84, 92, 0.45)";
    ctx.beginPath();
    ctx.ellipse(px, H - 10, (24 + (i % 4) * 10) / xComp, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Single iconic luminous Tokyo Tower right-of-center on South ribbon only (matching view-1.webp!)
  if (showTower) {
    const tx = W * 0.675;
    ctx.save();
    const glow = ctx.createRadialGradient(tx, 145, 8, tx, 145, 95);
    glow.addColorStop(0, "rgba(255, 235, 245, 0.72)");
    glow.addColorStop(0.5, "rgba(185, 215, 255, 0.25)");
    glow.addColorStop(1, "rgba(185, 215, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(tx - 95, 20, 190, 236);

    ctx.strokeStyle = "#f8e2ee";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(tx - 24 / xComp, H);
    ctx.quadraticCurveTo(tx - 8 / xComp, 165, tx - 2 / xComp, 50);
    ctx.moveTo(tx + 24 / xComp, H);
    ctx.quadraticCurveTo(tx + 8 / xComp, 165, tx + 2 / xComp, 50);
    ctx.moveTo(tx, 50);
    ctx.lineTo(tx, 22);
    ctx.stroke();
    ctx.fillStyle = "#fff0f6";
    ctx.fillRect(tx - 15 / xComp, 166, 30 / xComp, 10);
    ctx.fillRect(tx - 8 / xComp, 104, 16 / xComp, 8);
    drawFourPointStar(ctx, tx, 22, 8, 2.0, "#ffffff");
    ctx.restore();
  }

  // Subtle depth gradient at bottom edge
  const wash = ctx.createLinearGradient(0, H - 28, 0, H);
  wash.addColorStop(0, "rgba(20, 32, 58, 0)");
  wash.addColorStop(1, "rgba(20, 32, 58, 0.35)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, H - 28, W, 28);

  return toTex(c, aniso);
};

/** Overhead dark floating brand lightbox matched 1:1 to its 3D plane aspect ratio (zero horizontal stretch). */
export const makeBrandBoxTexture = (
  aniso: number,
  kind: "nc" | "asora" | "d1",
  assets: A33Assets,
  boxW: number,
  boxH: number,
) => {
  const W = 1024;
  const H = Math.round((W * boxH) / boxW);
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#191c22";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  if (kind === "nc") {
    if (assets.nc) {
      const whiteNc = tintImage(assets.nc, "#ffffff", 440, 210, 8, 8);
      ctx.drawImage(whiteNc, (W - 440) / 2, (H - 210) / 2);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 170px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("NC", W / 2, H / 2 + 4);
    }
  } else if (kind === "asora") {
    const src = assets.logoKo ?? assets.logo;
    if (src) {
      // Exact AGF 2026 official Korean lockup ("Astrae / Oratio 아스트라에 ✦ 오라티오") filling ~88% width with tight balanced margins
      const padX = Math.round(W * 0.055);
      const padY = Math.round(H * 0.085);
      const whiteLogo = tintImage(src, "#ffffff", W - padX * 2, H - padY * 2, 0, 0);
      ctx.drawImage(whiteLogo, padX, padY);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 112px serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Astrae / Oratio", W / 2, H / 2);
    }
  } else {
    if (assets.d1Wordmark) {
      const whiteD1 = tintImage(assets.d1Wordmark, "#ffffff", 820, 190, 8, 8);
      ctx.drawImage(whiteD1, (W - 820) / 2, (H - 190) / 2 + 8);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 92px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Dynamis One", W / 2, H / 2 + 6);
    }
    drawFourPointStar(ctx, W * 0.655, H * 0.34, 15, 4.2, "#ffffff");
  }
  return toTex(c, aniso);
};

/** Hanging clan zone sign matching clan1..4.jpg (black frame + warm cream plaque + shield emblem + title). */
export const makeZoneSignTexture = (aniso: number, title: string, accent: string) => {
  const { c, ctx } = makeCanvas(1024, 240);
  // Dark outer housing
  ctx.fillStyle = "#191c22";
  ctx.fillRect(0, 0, 1024, 240);
  // Warm cream main plaque
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(14, 14, 996, 174);
  // Thin inner border
  ctx.strokeStyle = "#cfc8ba";
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 980, 158);
  // Bottom dark banner strip with small diamond star
  ctx.fillStyle = "#1d2028";
  ctx.fillRect(14, 188, 996, 38);
  drawFourPointStar(ctx, 512, 207, 10, 3, "#d8c49a");

  // Left clan shield emblem
  ctx.save();
  ctx.fillStyle = "#1c222d";
  ctx.beginPath();
  ctx.moveTo(64, 42);
  ctx.lineTo(156, 42);
  ctx.lineTo(156, 118);
  ctx.quadraticCurveTo(156, 154, 110, 168);
  ctx.quadraticCurveTo(64, 154, 64, 118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();
  drawFourPointStar(ctx, 110, 102, 26, 8, "#f7f4ec");
  ctx.restore();

  // Korean title
  ctx.fillStyle = "#191c22";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = title.length > 10 ? 58 : 72;
  ctx.font = `800 ${fontSize}px ${FONT}`;
  ctx.fillText(title, 565, 104);

  return toTex(c, aniso);
};

/* ------------------------------------------------------ 2. Main Stage & Demo Zone ------------------------------------------------------ */

/** Main Stage giant LED screen matching view-4.webp ("TOKYO 1889" over bright daytime Tokyo cityscape). */
export const makeTokyoStageTexture = (aniso: number, _skylineImg: HTMLImageElement | null) => {
  const W = 1536;
  const H = 800;
  const { c, ctx } = makeCanvas(W, H);

  // Soft pastel blue daytime sky matching view-4.webp
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#6d9ed8");
  bg.addColorStop(0.38, "#adcceb");
  bg.addColorStop(0.65, "#dbe9f6");
  bg.addColorStop(1, "#5d7ba2");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft pastel clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  [
    [240, 160, 210, 46],
    [620, 130, 260, 52],
    [1120, 175, 240, 48],
    [1380, 115, 190, 42],
  ].forEach(([cx, cy, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Layered daytime Tokyo skyline (pale distant towers + crisp mid-ground buildings + cherry blossom parks)
  const drawCity = (seed: number, yBase: number, maxH: number, fill: string, win: string, step: number) => {
    let x = 0;
    let n = seed;
    while (x < W) {
      n = (n * 1664525 + 1013904223) >>> 0;
      const bw = step + (n % (step * 2));
      const bh = 55 + ((n >>> 8) % maxH);
      ctx.fillStyle = fill;
      ctx.fillRect(x, yBase - bh, bw - 3, bh + (H - yBase));
      ctx.fillStyle = win;
      for (let wy = yBase - bh + 12; wy < H - 10; wy += 16) {
        for (let wx = x + 4; wx < x + bw - 8; wx += 10) {
          if (((wx + wy + n) & 7) > 2) ctx.fillRect(wx, wy, 5, 7);
        }
      }
      x += bw;
    }
  };
  drawCity(23, 560, 140, "rgba(148, 178, 214, 0.72)", "rgba(240, 248, 255, 0.35)", 32);
  drawCity(89, 640, 160, "rgba(104, 136, 178, 0.85)", "rgba(225, 240, 255, 0.42)", 26);
  drawCity(211, 740, 130, "rgba(70, 96, 136, 0.92)", "rgba(235, 245, 255, 0.38)", 22);

  // Pink-white cherry blossom clusters tucked among downtown Tokyo blocks
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = "rgba(244, 210, 224, 0.48)";
    ctx.beginPath();
    ctx.ellipse((i * 83 + 40) % W, 675 + (i % 4) * 26, 48 + (i % 3) * 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous Tokyo Tower center-left behind the "T O"
  const tx = W * 0.43;
  ctx.save();
  ctx.strokeStyle = "rgba(255, 232, 240, 0.92)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(tx - 54, H);
  ctx.quadraticCurveTo(tx - 18, 440, tx - 4, 215);
  ctx.moveTo(tx + 54, H);
  ctx.quadraticCurveTo(tx + 18, 440, tx + 4, 215);
  ctx.moveTo(tx, 215);
  ctx.lineTo(tx, 160);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 238, 245, 0.92)";
  ctx.fillRect(tx - 32, 468, 64, 16);
  ctx.fillRect(tx - 18, 326, 36, 12);
  ctx.restore();

  // Monumental glowing white serif "TOKYO" / "1889"
  ctx.save();
  ctx.shadowColor = "rgba(28, 52, 92, 0.42)";
  ctx.shadowBlur = 22;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 184px "Times New Roman", Georgia, serif`;
  const letters = ["T", "O", "K", "Y", "O"];
  letters.forEach((ch, i) => {
    ctx.fillText(ch, W * 0.24 + i * (W * 0.13), H * 0.50);
  });
  ctx.font = `400 60px "Times New Roman", Georgia, serif`;
  ctx.fillText("1 8 8 9", W * 0.5, H * 0.66);
  ctx.restore();

  return toTex(c, aniso);
};

/** Clean warm-white panel with centered dark Astrae Oratio logo matched 1:1 to 2.10×1.25 mesh (aspect=1.68). */
export const makeWhiteLogoPanelTexture = (aniso: number, logo: HTMLImageElement | null) => {
  const W = 860;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#f1efe8";
  ctx.fillRect(0, 0, W, H);
  if (logo) {
    const darkLogo = tintImage(logo, "#2b2e35", 580, 220, 12, 12);
    ctx.drawImage(darkLogo, (W - 580) / 2, (H - 220) / 2);
  }
  return toTex(c, aniso);
};

/** Demo Zone North wall "領域宣言" (Declaration of Dominion) banners matched 1:1 to 5.20×2.08 mesh (aspect=2.50, zero stretch). */
export const makeDominionBannerTexture = (
  aniso: number,
  variant: "blue" | "pink",
  charImg: HTMLImageElement | null,
) => {
  const W = 1280;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);

  ctx.fillStyle = "#161922";
  ctx.fillRect(0, 0, W, H);

  // Inner vivid sky/accent band
  const grad = ctx.createLinearGradient(0, 68, W, 444);
  if (variant === "blue") {
    grad.addColorStop(0, "#2c4c8f");
    grad.addColorStop(0.5, "#4a7bd4");
    grad.addColorStop(1, "#223a70");
  } else {
    grad.addColorStop(0, "#a84460");
    grad.addColorStop(0.5, "#e0748e");
    grad.addColorStop(1, "#7c324a");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(28, 66, W - 56, H - 132);

  // Diagonal dramatic speed stripes
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.beginPath();
  ctx.moveTo(280, 66);
  ctx.lineTo(500, 66);
  ctx.lineTo(380, H - 66);
  ctx.lineTo(160, H - 66);
  ctx.closePath();
  ctx.fill();

  // Official character upper-body portrait centered in banner (100% aspect-preserved!)
  if (charImg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(28, 66, W - 56, H - 132);
    ctx.clip();
    const scale = (H * 1.45) / (charImg.naturalHeight || 640);
    const dw = (charImg.naturalWidth || 400) * scale;
    const dh = (charImg.naturalHeight || 640) * scale;
    ctx.drawImage(charImg, (W - dw) / 2 + 24, 42, dw, dh);
    ctx.restore();
  }

  // Bold kanji typography "領域宣言"
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 182px ${FONT}`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = "rgba(18, 22, 34, 0.88)";
  ctx.strokeText("領域宣言", W / 2, H / 2 + 6);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("領域宣言", W / 2, H / 2 + 6);

  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText("DECLARATION OF DOMINION", W / 2, H - 34);
  drawFourPointStar(ctx, 260, H - 34, 12, 3.5, "#ffffff");
  drawFourPointStar(ctx, W - 260, H - 34, 12, 3.5, "#ffffff");
  ctx.restore();

  return toTex(c, aniso);
};

/** Demo Zone East wall diagonal white/charcoal Astrae Oratio graphic panel matched 1:1 to 4.20×2.20 mesh (aspect=1.91). */
export const makeDemoDiagonalTexture = (aniso: number, logo: HTMLImageElement | null) => {
  const W = 1024;
  const H = 536;
  const { c, ctx } = makeCanvas(W, H);

  ctx.fillStyle = "#f2f1ed";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#1c1f24";
  ctx.beginPath();
  ctx.moveTo(W * 0.14, H);
  ctx.lineTo(W, H * 0.04);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H * 0.04);
    ctx.lineTo(W * 0.14, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.clip();
    const darkLogo = tintImage(logo, "#1c1f24", 680, 230, 10, 10);
    ctx.drawImage(darkLogo, (W - 680) / 2, (H - 230) / 2);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W * 0.14, H);
    ctx.lineTo(W, H * 0.04);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.clip();
    const lightLogo = tintImage(logo, "#ffffff", 680, 230, 10, 10);
    ctx.drawImage(lightLogo, (W - 680) / 2, (H - 230) / 2);
    ctx.restore();
  }
  return toTex(c, aniso);
};

/** Demo Zone East wall center dark poster matched 1:1 to 4.20×2.20 mesh (aspect=1.91) with 0% character distortion! */
export const makeDemoCenterPosterTexture = (aniso: number, groupImg: HTMLImageElement | null, logo: HTMLImageElement | null) => {
  const W = 1024;
  const H = 536;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#1c1f24";
  ctx.fillRect(0, 0, W, H);
  if (groupImg) {
    // Crop the right character group (x = 40%..96%) and preserve EXACT source aspect ratio!
    const iw = groupImg.naturalWidth || 1024;
    const ih = groupImg.naturalHeight || 576;
    const sx = iw * 0.4;
    const sw = iw * 0.56;
    const dh = H - 36;
    const dw = dh * (sw / ih);
    ctx.drawImage(groupImg, sx, 0, sw, ih, (W - dw) / 2, 12, dw, dh);
  }
  if (logo) {
    const whiteLogo = tintImage(logo, "#ffffff", 360, 96, 6, 6);
    ctx.drawImage(whiteLogo, (W - 360) / 2, H - 102);
  }
  return toTex(c, aniso);
};

/* ------------------------------------------------------ 3. THE HOSHI Official Store ------------------------------------------------------ */

/** Full theatrical backdrop for THE HOSHI OFFICIAL STORE matched 1:1 to 14.70×4.18 mesh (aspect=3.517 -> 2048×582, 0% Hoshi stretch!). */
export const makeHoshiBackdropTexture = (aniso: number, hoshiImg: HTMLImageElement | null) => {
  const W = 2048;
  const H = 582;
  const { c, ctx } = makeCanvas(W, H);
  const Y = (v: number) => (v * H) / 768;

  // Bright soft periwinkle-sky interior gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#d4e2f6");
  bg.addColorStop(0.55, "#c0d2ed");
  bg.addColorStop(1, "#9bb2d8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural back wall molding bays
  ctx.fillStyle = "rgba(86, 108, 152, 0.16)";
  ctx.fillRect(0, 0, W, Y(195));
  ctx.fillStyle = "#889dc4";
  ctx.fillRect(0, Y(192), W, 6);

  // ---- LEFT SECTION (cream shipping boxes, floating stars, white pedestal + 4 blue star mugs) ----
  ctx.fillStyle = "#e6d8ad";
  ctx.fillRect(150, Y(445), 95, Y(175));
  ctx.fillRect(252, Y(425), 106, Y(195));
  ctx.strokeStyle = "#b5a47a";
  ctx.lineWidth = 3;
  ctx.strokeRect(150, Y(445), 95, Y(175));
  ctx.strokeRect(252, Y(425), 106, Y(195));

  drawFivePointStar(ctx, 278, Y(225), 32, 15, "#f7d55c", "#c99b2a");
  drawFivePointStar(ctx, 195, Y(295), 26, 12, "#f7d55c", "#c99b2a");

  // White molded display pedestal + 4 iconic royal-blue star ceramic mugs (1:1 aspect!)
  ctx.fillStyle = "#e7edf7";
  ctx.fillRect(320, Y(560), 300, Y(195));
  ctx.fillStyle = "#96aad2";
  ctx.fillRect(310, Y(548), 320, 14);
  ctx.fillRect(328, Y(578), 284, 10);
  for (let m = 0; m < 4; m++) {
    const mx = 365 + m * 66;
    const my = Y(482);
    ctx.strokeStyle = "#4868ab";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(mx - 16, my + 24, 12, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = "#5273b8";
    ctx.fillRect(mx - 14, my, 36, 48);
    ctx.fillStyle = "#f6d55e";
    ctx.fillRect(mx + 12, my, 6, 48);
    drawFourPointStar(ctx, mx + 2, my + 24, 11, 3, "#f7d86a");
  }

  // ---- CENTER-LEFT SECTION (arched wood display shelf, plushies, "超人気!", wall HOSHI sign & 2 pennants) ----
  const sx = 640;
  const sy = Y(275);
  const sw = 275;
  const sh = H - sy - 16;
  ctx.fillStyle = "#5e4c42";
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, [110, 110, 0, 0]);
  ctx.fill();
  ctx.fillStyle = "#3c312c";
  ctx.beginPath();
  ctx.roundRect(sx + 12, sy + 12, sw - 24, sh - 24, [100, 100, 0, 0]);
  ctx.fill();
  for (let row = 0; row < 3; row++) {
    const ry = sy + 44 + row * 94;
    ctx.fillStyle = "#7a6456";
    ctx.fillRect(sx + 14, ry + 66, sw - 28, 8);
    for (let k = 0; k < 4; k++) {
      const ix = sx + 54 + k * 56;
      if (row <= 1) {
        ctx.fillStyle = "#5678bd";
        ctx.fillRect(ix - 12, ry + 22, 24, 44);
        drawFivePointStar(ctx, ix, ry + 14, 12, 5.5, "#f7d65e");
      } else {
        drawFivePointStar(ctx, ix, ry + 36, 22, 10, "#f7d65e", "#b88a22");
      }
    }
  }
  ctx.fillStyle = "#4869b0";
  ctx.strokeStyle = "#f7d660";
  ctx.lineWidth = 3;
  ctx.fillRect(sx + 74, H - 72, 128, 32);
  ctx.strokeRect(sx + 74, H - 72, 128, 32);
  ctx.fillStyle = "#fff5b8";
  ctx.font = `900 20px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("超人気!", sx + 138, H - 56);

  ctx.fillStyle = "#535866";
  ctx.fillRect(928, Y(520), 74, Y(210));
  ctx.fillRect(952, Y(465), 58, Y(60));

  ctx.save();
  ctx.fillStyle = "#5172b8";
  ctx.fillRect(675, Y(190), 215, 84);
  ctx.font = `900 54px ${FONT}`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#345190";
  ctx.strokeText("HOSHI", 782, Y(190) + 38);
  ctx.fillStyle = "#f7d662";
  ctx.fillText("HOSHI", 782, Y(190) + 38);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = "#e6efff";
  ctx.fillText("OFFICIAL STORE", 782, Y(190) + 70);
  ctx.restore();

  const drawPennant = (bx: number, by: number, bw: number, bh: number, bgCol: string) => {
    ctx.save();
    ctx.fillStyle = bgCol;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + bw, by);
    ctx.lineTo(bx + bw, by + bh - 36);
    ctx.lineTo(bx + bw / 2, by + bh);
    ctx.lineTo(bx, by + bh - 36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f4f6fa";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#5b7cc0";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (hoshiImg) {
      drawContained(ctx, hoshiImg, bx + 8, by + 76, bw - 16, bh - 108);
    } else {
      drawFivePointStar(ctx, bx + bw / 2, by + bh * 0.56, bw * 0.34, bw * 0.16, "#f7d660", "#b88a22");
    }
    ctx.restore();
  };
  drawPennant(535, Y(112), 116, Y(385), "#5172b8");
  drawPennant(985, Y(112), 112, Y(385), "#e6ecf7");

  // ---- CENTER STAFF CURTAIN DOORWAY ----
  ctx.fillStyle = "#121722";
  ctx.fillRect(1080, Y(395), 148, H - Y(395));
  for (let px = 1138; px < 1228; px += 18) {
    ctx.fillStyle = px % 36 === 0 ? "#5a79bd" : "#4460a0";
    ctx.fillRect(px, Y(395), 14, H - Y(395));
  }
  ctx.fillStyle = "#6c8bce";
  ctx.fillRect(1148, Y(610), 76, 14);

  // ---- RIGHT SECTION (bright pale-blue shelves + GIANT HOSHI-CHAN STATUE, 0% stretch!) ----
  for (const [rx, rw] of [
    [1255, 200],
    [1665, 225],
  ] as const) {
    ctx.fillStyle = "#95acd4";
    ctx.fillRect(rx, Y(320), rw, H - Y(320) - 18);
    ctx.fillStyle = "#c8d7f0";
    ctx.fillRect(rx + 10, Y(330), rw - 20, H - Y(330) - 24);
    for (let row = 0; row < 3; row++) {
      const ry = Y(355) + row * 92;
      ctx.fillStyle = "#e6eef9";
      ctx.fillRect(rx + 8, ry + 66, rw - 16, 10);
      for (let k = 0; k < 3; k++) {
        const ix = rx + 42 + k * 58;
        if (row === 0) {
          drawFivePointStar(ctx, ix, ry + 38, 22, 10, "#f6f8fc", "#a8bad8");
        } else {
          ctx.fillStyle = "#5678bd";
          ctx.fillRect(ix - 15, ry + 24, 30, 42);
          drawFourPointStar(ctx, ix, ry + 45, 8, 2.5, "#f7d660");
        }
      }
    }
  }
  ctx.fillStyle = "#a3b8dc";
  ctx.beginPath();
  ctx.roundRect(1468, Y(255), 190, H - Y(255) - 18, [95, 95, 0, 0]);
  ctx.fill();

  ctx.strokeStyle = "#4866a8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1235, Y(280));
  ctx.quadraticCurveTo(1560, Y(215), 1890, Y(275));
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    drawFivePointStar(ctx, 1275 + i * 82, Y(260) - Math.sin((i / 7) * Math.PI) * 24, 15, 7, "#f7d660", "#b88a22");
  }

  ctx.fillStyle = "#4868ae";
  ctx.beginPath();
  ctx.moveTo(1435, H);
  ctx.lineTo(1475, Y(550));
  ctx.lineTo(1680, Y(550));
  ctx.lineTo(1715, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e6ecf7";
  ctx.fillRect(1570, Y(565), 118, H - Y(565));
  ctx.fillStyle = "#95acd4";
  ctx.fillRect(1562, Y(552), 134, 12);
  for (let s = 0; s < 10; s++) {
    drawFourPointStar(ctx, 1465 + ((s * 43) % 140), Y(580) + ((s * 43) % 120), 9, 2.5, "#f7d660");
  }
  if (hoshiImg) {
    // Undistorted 1:1 Hoshi-chan statue!
    drawContained(ctx, hoshiImg, 1440, Y(175), 250, Y(425));
  }

  return toTex(c, aniso);
};

/** Crowning marquee sign "THE HOSHI OFFICIAL STORE / 굿즈샵" (crested royal-blue silhouette + double-bordered octagonal badge, zoom-hoshi-right.png). */
export const makeHoshiMarqueeTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(768, 540);
  ctx.clearRect(0, 0, 768, 540);

  // Upper royal-blue crested marquee silhouette (pointed star finial at top + wide HOSHI banner)
  ctx.save();
  ctx.fillStyle = "#3f63b0";
  ctx.strokeStyle = "#f2f5fa";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(64, 124);
  ctx.quadraticCurveTo(64, 96, 94, 96);
  ctx.lineTo(255, 96);
  ctx.lineTo(286, 62);
  ctx.lineTo(342, 62);
  ctx.lineTo(384, 16);
  ctx.lineTo(426, 62);
  ctx.lineTo(482, 62);
  ctx.lineTo(513, 96);
  ctx.lineTo(674, 96);
  ctx.quadraticCurveTo(704, 96, 704, 124);
  ctx.lineTo(704, 286);
  ctx.quadraticCurveTo(704, 308, 678, 308);
  ctx.lineTo(90, 308);
  ctx.quadraticCurveTo(64, 308, 64, 286);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner subtle blue highlight border
  ctx.strokeStyle = "#7a9cde";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Tiny gold sparkle inside top spire
  drawFourPointStar(ctx, 384, 52, 16, 4.5, "#f8db6e");

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 44px ${FONT}`;
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#294585";
  ctx.strokeText("THE", 384, 102);
  ctx.fillStyle = "#f9db6e";
  ctx.fillText("THE", 384, 102);

  // Huge metallic gold-gradient "HOSHI" lettering
  const gText = ctx.createLinearGradient(0, 128, 0, 248);
  gText.addColorStop(0, "#fff2ad");
  gText.addColorStop(0.5, "#f4cf58");
  gText.addColorStop(1, "#cfa030");
  ctx.font = `900 124px ${FONT}`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#253e78";
  ctx.strokeText("HOSHI", 384, 194);
  ctx.fillStyle = gText;
  ctx.fillText("HOSHI", 384, 194);

  ctx.font = `700 28px ${FONT}`;
  ctx.fillStyle = "#e6efff";
  ctx.fillText("OFFICIAL STORE", 384, 274);

  // Two short dark brackets suspending the lower octagonal "굿즈샵" badge
  ctx.fillStyle = "#2d4375";
  ctx.fillRect(284, 308, 12, 34);
  ctx.fillRect(472, 308, 12, 34);

  // Chamfered octagonal royal-blue "굿즈샵" badge with white double border & corner sparkles
  const octPath = (x: number, y: number, w: number, h: number, ch: number) => {
    ctx.beginPath();
    ctx.moveTo(x + ch, y);
    ctx.lineTo(x + w - ch, y);
    ctx.lineTo(x + w, y + ch);
    ctx.lineTo(x + w, y + h - ch);
    ctx.lineTo(x + w - ch, y + h);
    ctx.lineTo(x + ch, y + h);
    ctx.lineTo(x, y + h - ch);
    ctx.lineTo(x, y + ch);
    ctx.closePath();
  };
  octPath(192, 336, 384, 162, 30);
  ctx.fillStyle = "#486cb5";
  ctx.fill();
  ctx.strokeStyle = "#f5f7fc";
  ctx.lineWidth = 9;
  ctx.stroke();

  octPath(206, 350, 356, 134, 24);
  ctx.strokeStyle = "#dce6f8";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = `900 72px ${FONT}`;
  ctx.fillStyle = "#f7dc7a";
  ctx.fillText("굿즈샵", 384, 420);
  drawFourPointStar(ctx, 242, 418, 11, 3, "#ffffff");
  drawFourPointStar(ctx, 526, 418, 11, 3, "#ffffff");
  drawFourPointStar(ctx, 502, 376, 8, 2.5, "#f7dc7a");
  ctx.restore();

  return toTex(c, aniso);
};

/** White & gold-star sales counter face matched 1:1 to exact 3D meshAspect so every star & octagonal frame has 0% stretch! */
export const makeHoshiCounterTexture = (aniso: number, panels = 4, meshAspect?: number) => {
  const H = 256;
  const pw = meshAspect ? Math.max(220, Math.round((H * meshAspect) / panels)) : 384;
  const W = pw * panels;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#eef1f6";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#cfd6e3";
  ctx.fillRect(0, 0, W, 18);
  ctx.fillStyle = "#f7f9fc";
  ctx.fillRect(0, 0, W, 12);
  ctx.fillStyle = "#627db3";
  ctx.fillRect(0, H - 34, W, 34);
  ctx.fillStyle = "#4c6596";
  ctx.fillRect(0, H - 34, W, 4);

  const octPath = (x: number, y: number, w: number, h: number, ch: number) => {
    ctx.beginPath();
    ctx.moveTo(x + ch, y);
    ctx.lineTo(x + w - ch, y);
    ctx.lineTo(x + w, y + ch);
    ctx.lineTo(x + w, y + h - ch);
    ctx.lineTo(x + w - ch, y + h);
    ctx.lineTo(x + ch, y + h);
    ctx.lineTo(x, y + h - ch);
    ctx.lineTo(x, y + ch);
    ctx.closePath();
  };

  for (let i = 0; i < panels; i++) {
    const x = i * pw;
    if (i > 0) {
      ctx.fillStyle = "#b8c2d4";
      ctx.fillRect(x - 2, 16, 4, H - 50);
    }
    const centerW = Math.min(156, Math.round(pw * 0.38));
    const sideW = Math.max(44, Math.round((pw - centerW - 56) / 2));
    // Left & Right chamfered octagonal gray-molded side panels
    for (const sx of [x + 14, x + pw - 14 - sideW]) {
      octPath(sx, 36, sideW, 166, 16);
      ctx.fillStyle = "#e6eaf2";
      ctx.fill();
      ctx.strokeStyle = "#b8c1d1";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    // Center chamfered octagonal gold-framed star panel
    const cx = x + pw / 2;
    const cy = 119;
    octPath(cx - centerW / 2, 32, centerW, 174, 22);
    ctx.fillStyle = "#eef2f8";
    ctx.fill();
    ctx.strokeStyle = "#c4b072";
    ctx.lineWidth = 7;
    ctx.stroke();
    octPath(cx - centerW / 2 + 8, 40, centerW - 16, 158, 17);
    ctx.strokeStyle = "#e2c458";
    ctx.lineWidth = 4;
    ctx.stroke();
    // 1:1 circular golden 5-point star (zero horizontal stretch!)
    drawFivePointStar(ctx, cx, cy, 46, 20, "#f0cb4f", "#b89026");
  }
  return toTex(c, aniso);
};

/* ------------------------------------------------------ 4. Clan Theme Spaces ------------------------------------------------------ */

/** Minato-ward rooftop pool mural (clan1.jpg: bright sky, clouds, European clocktower on right, rooftop railing). */
export const makeMinatoBackdropTexture = (aniso: number) => {
  const W = 1536;
  const H = 768;
  const { c, ctx } = makeCanvas(W, H);

  // Bright summer sky blue
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#97cef2");
  sky.addColorStop(0.55, "#c9e7fa");
  sky.addColorStop(0.82, "#dff1fc");
  sky.addColorStop(1, "#b4d2e8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Fluffy white clouds
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  [
    [220, 150, 160, 48],
    [410, 210, 190, 56],
    [760, 160, 180, 52],
    [1380, 180, 140, 46],
  ].forEach(([cx, cy, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Distant blue sail awning on the left (clan1.jpg)
  ctx.fillStyle = "#5c92dc";
  ctx.beginPath();
  ctx.moveTo(80, 410);
  ctx.lineTo(310, 310);
  ctx.lineTo(285, 435);
  ctx.closePath();
  ctx.fill();

  // Iconic Minato Clocktower on the right (x = 980..1280, matching clan1.jpg!)
  const tx = 1130;
  ctx.fillStyle = "#d9e4f0";
  ctx.fillRect(tx - 115, 22, 230, 560);
  // Blue vertical pilasters & cornice bands
  ctx.fillStyle = "#76a2d4";
  ctx.fillRect(tx - 115, 22, 22, 560);
  ctx.fillRect(tx + 93, 22, 22, 560);
  ctx.fillStyle = "#edf3fa";
  ctx.fillRect(tx - 132, 260, 264, 28);
  ctx.fillRect(tx - 128, 370, 256, 22);
  // Lower arched windows
  ctx.fillStyle = "#6c8db8";
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(tx + i * 40 - 11, 304, 22, 54);
    ctx.fillRect(tx + i * 40 - 11, 412, 22, 64);
  }
  // Giant ornate clockface
  ctx.save();
  ctx.beginPath();
  ctx.arc(tx, 142, 86, 0, Math.PI * 2);
  ctx.fillStyle = "#eef4fb";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#5b7fb0";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tx, 142, 68, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#8aa7ce";
  ctx.stroke();
  // Clock ticks & hands
  ctx.strokeStyle = "#3b5680";
  for (let h = 0; h < 12; h++) {
    const a = (h * Math.PI) / 6;
    ctx.lineWidth = h % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(tx + Math.cos(a) * 56, 142 + Math.sin(a) * 56);
    ctx.lineTo(tx + Math.cos(a) * 74, 142 + Math.sin(a) * 74);
    ctx.stroke();
  }
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(tx, 142);
  ctx.lineTo(tx - 24, 108);
  ctx.moveTo(tx, 142);
  ctx.lineTo(tx + 44, 152);
  ctx.stroke();
  ctx.restore();

  // Blue parasols & pool deck horizon line
  for (const px of [820, 990, 1085]) {
    ctx.fillStyle = "#69b0eb";
    ctx.beginPath();
    ctx.arc(px, 540, 44, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px, 540, 18, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#5d6b7c";
    ctx.fillRect(px - 2, 540, 4, 70);
  }

  // Painted rooftop concrete floor & blue shimmering pool water at bottom
  ctx.fillStyle = "#dce6f0";
  ctx.fillRect(0, 585, W, 183);
  ctx.fillStyle = "#67b7ec";
  ctx.fillRect(140, 625, 860, 120);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  for (let y = 640; y < 740; y += 22) {
    ctx.beginPath();
    ctx.moveTo(160, y);
    ctx.lineTo(980, y);
    ctx.stroke();
  }

  // Painted rooftop chain-link railing line along y = 520..595
  ctx.strokeStyle = "rgba(105, 130, 160, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(W, 520);
  ctx.moveTo(0, 585);
  ctx.lineTo(W, 585);
  ctx.stroke();

  return toTex(c, aniso);
};

/** Sky-and-clouds continuation for Minato-ward north return wall (no duplicate clocktower, clan1.jpg right). */
export const makeMinatoReturnTexture = (aniso: number) => {
  const W = 768;
  const H = 768;
  const { c, ctx } = makeCanvas(W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#97cef2");
  sky.addColorStop(0.55, "#c9e7fa");
  sky.addColorStop(0.82, "#dff1fc");
  sky.addColorStop(1, "#b4d2e8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  [
    [180, 160, 150, 44],
    [520, 210, 175, 50],
  ].forEach(([cx, cy, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "#dce6f0";
  ctx.fillRect(0, 585, W, 183);
  ctx.strokeStyle = "rgba(105, 130, 160, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(W, 520);
  ctx.moveTo(0, 585);
  ctx.lineTo(W, 585);
  ctx.stroke();
  return toTex(c, aniso);
};

/** Minato-ward white pedestal face with dark shield emblem (clan1.jpg). */
export const makePedestalEmblemTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(256, 384);
  ctx.fillStyle = "#f2f4f7";
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = "#d9dfe8";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 368);
  // Shield emblem
  ctx.fillStyle = "#1d222c";
  ctx.beginPath();
  ctx.moveTo(84, 120);
  ctx.lineTo(172, 120);
  ctx.lineTo(172, 198);
  ctx.quadraticCurveTo(172, 232, 128, 248);
  ctx.quadraticCurveTo(84, 232, 84, 198);
  ctx.closePath();
  ctx.fill();
  drawFourPointStar(ctx, 128, 178, 26, 8, "#f4f6fa");
  return toTex(c, aniso);
};

/** Seiran Association QR notice boards on the brick garden wall (zoom-seiran-left.png). */
export const makeQrBoardTexture = (aniso: number, title: string, btnLabel: string, icon: "x" | "yt" = "x") => {
  const { c, ctx } = makeCanvas(280, 390);
  // Crisp outer charcoal frame
  ctx.fillStyle = "#1c1f26";
  ctx.fillRect(0, 0, 280, 390);
  // Main off-white notice card
  ctx.fillStyle = "#f2f1ee";
  ctx.fillRect(6, 6, 268, 342);
  // Top-left tiny dark crest badge
  ctx.fillStyle = "#1f232c";
  ctx.beginPath();
  ctx.moveTo(16, 12);
  ctx.lineTo(32, 12);
  ctx.lineTo(32, 26);
  ctx.lineTo(24, 32);
  ctx.lineTo(16, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(22, 17, 4, 8);
  ctx.fillRect(20, 19, 8, 4);

  ctx.fillStyle = "#626772";
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("공지사항", 140, 34);

  ctx.fillStyle = "#181b22";
  ctx.font = `800 22px ${FONT}`;
  const lines = title.split("\n");
  lines.forEach((l, i) => ctx.fillText(l, 140, 72 + i * 28));

  // Procedural crisp QR pattern
  const qx = 72;
  const qy = 142;
  const cell = 9;
  ctx.fillStyle = "#111318";
  for (let r = 0; r < 15; r++) {
    for (let col = 0; col < 15; col++) {
      const finder =
        (r < 5 && col < 5) ||
        (r < 5 && col >= 10) ||
        (r >= 10 && col < 5);
      const border =
        finder &&
        (r === 0 || r === 4 || r === 10 || r === 14 || col === 0 || col === 4 || col === 10 || col === 14 || (r === 2 && (col === 2 || col === 12)) || (r === 12 && col === 2));
      const noise = !finder && ((r * 31 + col * 17 + title.length * 7) % 3 === 0);
      if (border || noise) ctx.fillRect(qx + col * cell, qy + r * cell, cell - 1, cell - 1);
    }
  }

  // Dark pill button inside bottom white area (matching zoom-seiran-left.png)
  ctx.fillStyle = "#1b1e25";
  ctx.beginPath();
  ctx.roundRect(42, 294, 196, 36, 18);
  ctx.fill();
  if (icon === "yt") {
    ctx.fillStyle = "#e0342f";
    ctx.beginPath();
    ctx.roundRect(56, 303, 24, 18, 4);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(65, 307);
    ctx.lineTo(74, 312);
    ctx.lineTo(65, 317);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 18px ${FONT}`;
    ctx.fillText("X", 68, 313);
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(btnLabel, 152, 313);

  // Tapered charcoal footer band
  ctx.fillStyle = "#1c1f26";
  ctx.fillRect(6, 352, 268, 32);

  return toTex(c, aniso);
};

/** Seiran Association interior Tokyo chalkboard map with subtle chalk grid & pinned notes (zoom-seiran-mid.png). */
export const makeChalkboardMapTexture = (aniso: number) => {
  const W = 768;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  // Warm walnut/taupe molded wood frame
  ctx.fillStyle = "#6c5d56";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#4d413b";
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  // Dusty charcoal slate chalkboard
  const slate = ctx.createLinearGradient(0, 26, W, H - 26);
  slate.addColorStop(0, "#464e5a");
  slate.addColorStop(0.5, "#3f4752");
  slate.addColorStop(1, "#373f49");
  ctx.fillStyle = slate;
  ctx.fillRect(26, 26, W - 52, H - 52);

  // Subtle chalk smudge & Tokyo silhouette map on center-right (matching zoom-seiran-mid.png!)
  ctx.fillStyle = "rgba(232, 238, 245, 0.24)";
  ctx.strokeStyle = "rgba(235, 240, 248, 0.72)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(285, 215);
  ctx.lineTo(375, 130);
  ctx.lineTo(495, 105);
  ctx.lineTo(620, 155);
  ctx.lineTo(670, 260);
  ctx.lineTo(590, 365);
  ctx.lineTo(445, 395);
  ctx.lineTo(315, 345);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ward subdivision lines & handwriting scribbles ("Tokyo")
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(225, 232, 242, 0.55)";
  ctx.beginPath();
  ctx.moveTo(375, 130);
  ctx.lineTo(445, 395);
  ctx.moveTo(495, 105);
  ctx.lineTo(530, 375);
  ctx.moveTo(300, 245);
  ctx.lineTo(655, 225);
  ctx.moveTo(340, 315);
  ctx.lineTo(615, 305);
  ctx.stroke();

  ctx.fillStyle = "rgba(235, 240, 248, 0.55)";
  ctx.font = `italic 26px Georgia, serif`;
  ctx.fillText("Tokyo", 215, 105);
  ctx.fillText("Minato", 575, 395);

  // Pinned cream investigation sheets on left side of chalkboard (matching zoom-seiran-mid.png)
  const notes: [number, number, number, number][] = [
    [95, 128, 76, 94],
    [66, 255, 58, 72],
    [136, 290, 44, 48],
    [64, 345, 52, 62],
    [172, 342, 46, 54],
  ];
  notes.forEach(([nx, ny, nw, nh]) => {
    ctx.fillStyle = "#e8e6e0";
    ctx.fillRect(nx, ny, nw, nh);
    ctx.fillStyle = "#9aa0aa";
    for (let ly = 14; ly < nh - 10; ly += 12) ctx.fillRect(nx + 8, ny + ly, nw - 16, 3);
    ctx.fillStyle = "#b84545";
    ctx.beginPath();
    ctx.arc(nx + nw / 2, ny + 6, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  // Connecting white/gray string lines
  ctx.strokeStyle = "rgba(235, 240, 248, 0.65)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(133, 134);
  ctx.lineTo(395, 200);
  ctx.lineTo(540, 185);
  ctx.moveTo(95, 261);
  ctx.lineTo(345, 295);
  ctx.stroke();

  return toTex(c, aniso);
};

/** Light-gray staggered subway/brick-bond tile floor inside Seiran Garage (zoom-seiran-mid.png). */
export const makeGarageTileFloorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#cfd3d8";
  ctx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const rh = 512 / rows;
  const cols = 4;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let col = -1; col <= cols; col++) {
      const shade = 212 + ((r * 13 + col * 29) % 14) - 7;
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(col * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  return toTex(c, aniso, [3, 3]);
};

/** Seiran dusty-blue wall investigation pinboard right of the chalkboard (zoom-seiran-mid/right.png). */
export const makeSeiranPinboardTexture = (aniso: number) => {
  const W = 512;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(95, 86, 80, 0.65)";
  ctx.lineWidth = 2;
  const pts: [number, number][] = [
    [160, 120],
    [60, 195],
    [125, 295],
    [220, 290],
    [340, 210],
    [320, 325],
    [360, 410],
  ];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[3][0], pts[3][1]);
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[4][0], pts[4][1]);
  ctx.moveTo(pts[4][0], pts[4][1]);
  ctx.lineTo(pts[5][0], pts[5][1]);
  ctx.moveTo(pts[5][0], pts[5][1]);
  ctx.lineTo(pts[6][0], pts[6][1]);
  ctx.stroke();

  ctx.fillStyle = "#5c4d46";
  ctx.fillRect(118, 72, 92, 96);
  ctx.fillStyle = "#8a7d76";
  ctx.fillRect(126, 80, 76, 80);
  const cards: [number, number, number, number, string][] = [
    [34, 175, 58, 50, "#eae8e2"],
    [68, 255, 86, 88, "#edece6"],
    [176, 268, 72, 68, "#7e787c"],
    [295, 170, 88, 92, "#edece6"],
    [282, 290, 74, 72, "#787379"],
    [318, 382, 80, 62, "#58565d"],
  ];
  cards.forEach(([x, y, w, h, col]) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col === "#edece6" || col === "#eae8e2" ? "#9aa0a8" : "#c6c4cc";
    for (let ly = 14; ly < h - 10; ly += 12) ctx.fillRect(x + 10, y + ly, w - 20, 3);
  });
  return toTex(c, aniso);
};

/** Chrome-rimmed dark honeycomb oval grille + corner amber turn signals for Seiran vintage coupe (zoom-seiran-right.png). */
export const makeCarGrilleTexture = (aniso: number) => {
  const W = 512;
  const H = 192;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#d8dde4";
  ctx.beginPath();
  ctx.roundRect(10, 14, W - 20, H - 28, 82);
  ctx.fill();
  ctx.fillStyle = "#181c22";
  ctx.beginPath();
  ctx.roundRect(24, 28, W - 48, H - 56, 68);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(24, 28, W - 48, H - 56, 68);
  ctx.clip();
  ctx.strokeStyle = "rgba(218, 224, 232, 0.72)";
  ctx.lineWidth = 4;
  for (let i = -200; i < W + 200; i += 22) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.moveTo(i + H, 0);
    ctx.lineTo(i, H);
    ctx.stroke();
  }
  ctx.restore();
  for (const ax of [58, W - 58]) {
    ctx.fillStyle = "#e08e28";
    ctx.beginPath();
    ctx.arc(ax, H / 2, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d8dde4";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  return toTex(c, aniso);
};

/** Cinema Ticket Box "상영 시간표" portrait digital display matching zoom-ticket-birdseye.png & official AGF 2026 schedule. */
export const makeScheduleBoardTexture = (aniso: number) => {
  const W = 576;
  const H = 960;
  const { c, ctx } = makeCanvas(W, H);

  // 1. Illustrated sunlit clubroom / study room background (top window + right bookshelves + bottom wooden desk)
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#d8e3ee");
  bg.addColorStop(0.35, "#b7c4d4");
  bg.addColorStop(0.78, "#8c7a66");
  bg.addColorStop(1, "#6c5844");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Sunlit window panes (top-left)
  ctx.fillStyle = "rgba(255, 252, 240, 0.85)";
  ctx.fillRect(22, 18, 210, 210);
  ctx.strokeStyle = "#8a96a6";
  ctx.lineWidth = 8;
  ctx.strokeRect(22, 18, 210, 210);
  ctx.beginPath();
  ctx.moveTo(127, 18);
  ctx.lineTo(127, 228);
  ctx.moveTo(22, 123);
  ctx.lineTo(232, 123);
  ctx.stroke();

  // Bookshelf with colorful spines (top-right)
  ctx.fillStyle = "#483b32";
  ctx.fillRect(310, 12, 248, 230);
  const bookColors = ["#5874a8", "#9e5454", "#6b8e68", "#c29b58", "#d4cfc2", "#4e5c78"];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = 26 + shelf * 72;
    ctx.fillStyle = "#2f2620";
    ctx.fillRect(322, sy, 224, 58);
    let bx = 328;
    for (let k = 0; k < 11; k++) {
      const bw = 14 + ((k * 7 + shelf * 3) % 9);
      const bh = 42 + ((k * 5 + shelf * 7) % 14);
      ctx.fillStyle = bookColors[(k + shelf * 2) % bookColors.length];
      ctx.fillRect(bx, sy + 58 - bh, bw - 2, bh);
      bx += bw;
    }
  }

  // Bottom study desk surface with open books, papers & green glass bottle (matching birdseye crop)
  ctx.fillStyle = "#7c654d";
  ctx.fillRect(0, 770, W, 190);
  ctx.fillStyle = "#91785e";
  ctx.fillRect(0, 770, W, 16);
  // Open notebook / papers on desk
  ctx.save();
  ctx.translate(165, 868);
  ctx.rotate(-0.08);
  ctx.fillStyle = "#f2eee2";
  ctx.fillRect(-95, -42, 190, 96);
  ctx.strokeStyle = "#b8b0a0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.lineTo(0, 54);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(365, 875);
  ctx.rotate(0.06);
  ctx.fillStyle = "#eae5d6";
  ctx.fillRect(-85, -36, 170, 82);
  ctx.restore();
  // Stack of books bottom-left
  ctx.fillStyle = "#3f5878";
  ctx.fillRect(18, 845, 118, 28);
  ctx.fillStyle = "#c9bfa8";
  ctx.fillRect(24, 820, 108, 25);
  // Little green bottle/vase bottom-right
  ctx.fillStyle = "#7ea878";
  ctx.fillRect(496, 815, 36, 72);
  ctx.fillRect(506, 790, 16, 26);

  // 2. Centered ornate wooden-framed dark slate chalkboard (y = 148..768)
  const bx0 = 32;
  const by0 = 152;
  const bw = W - 64;
  const bh = 612;
  ctx.save();
  ctx.shadowColor = "rgba(18, 22, 30, 0.45)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#5d4938";
  ctx.beginPath();
  ctx.roundRect(bx0, by0, bw, bh, 14);
  ctx.fill();
  ctx.restore();

  // Inner slate chalkboard surface
  ctx.fillStyle = "#2b323e";
  ctx.fillRect(bx0 + 14, by0 + 14, bw - 28, bh - 28);
  ctx.strokeStyle = "#8a755c";
  ctx.lineWidth = 3;
  ctx.strokeRect(bx0 + 20, by0 + 20, bw - 40, bh - 40);

  // 3. Top cream parchment header ribbon ("상영 시간표") + crest medallion
  ctx.fillStyle = "#f4efe2";
  ctx.beginPath();
  ctx.roundRect(bx0 + 48, by0 + 22, bw - 96, 82, 8);
  ctx.fill();
  ctx.strokeStyle = "#b8a384";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top crest emblem bridging frame
  ctx.fillStyle = "#262c38";
  ctx.beginPath();
  ctx.arc(W / 2, by0 + 14, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e3cca0";
  ctx.lineWidth = 4;
  ctx.stroke();
  drawFourPointStar(ctx, W / 2, by0 + 14, 14, 4, "#f7f1e0");

  ctx.fillStyle = "#232833";
  ctx.font = `800 38px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("상영 시간표", W / 2, by0 + 68);
  drawFourPointStar(ctx, bx0 + 84, by0 + 68, 8, 2.5, "#a68b60");
  drawFourPointStar(ctx, W - bx0 - 84, by0 + 68, 8, 2.5, "#a68b60");

  // Decorative pinned Polaroids at top corners of board
  const drawPolaroid = (px: number, py: number, rot: number, tint: string) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = "#f7f5ee";
    ctx.fillRect(-28, -32, 56, 66);
    ctx.fillStyle = tint;
    ctx.fillRect(-23, -27, 46, 44);
    ctx.restore();
  };
  drawPolaroid(bx0 + 36, by0 + 52, -0.18, "#6f8db8");
  drawPolaroid(W - bx0 - 34, by0 + 54, 0.16, "#b88a68");

  // 4. 4-Column Timetable Grid (회차 | 1관 | 2관 | 3관) matching birdseye crop + official AGF 2026 times
  const tx = bx0 + 28;
  const ty = by0 + 124;
  const colW = [78, 126, 126, 126];
  const colX = [tx, tx + colW[0], tx + colW[0] + colW[1], tx + colW[0] + colW[1] + colW[2]];

  // Column headers: warm tan-gold pills for 1관, 2관, 3관
  ctx.fillStyle = "#3a4252";
  ctx.fillRect(colX[0], ty, colW[0] - 4, 38);
  ctx.fillStyle = "#d9d2c2";
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText("회차", colX[0] + colW[0] / 2 - 2, ty + 20);

  ["1관", "2관", "3관"].forEach((label, i) => {
    const cxCol = colX[i + 1];
    ctx.fillStyle = "#a88d68";
    ctx.beginPath();
    ctx.roundRect(cxCol + 2, ty, colW[i + 1] - 6, 38, 6);
    ctx.fill();
    ctx.fillStyle = "#fffdf6";
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(label, cxCol + colW[i + 1] / 2 - 1, ty + 20);
  });

  // Official AGF 2026 screening schedule (from astraeoratio.plaync.com/ko-kr/conts/agf2026)
  const rows: [string, string, string, string][] = [
    ["1회차", "10:00~10:35", "-", "10:10~10:45"],
    ["2회차", "-", "10:40~11:15", "11:00~11:35"],
    ["3회차", "11:25~12:00", "12:05~12:40", "11:50~12:25"],
    ["4회차", "12:50~13:25", "-", "12:40~13:15"],
    ["5회차", "-", "13:30~14:05", "13:30~14:05"],
    ["6회차", "14:15~14:50", "-", "14:20~14:55"],
    ["7회차", "-", "14:55~15:30", "15:10~15:45"],
    ["8회차", "15:40~16:15", "16:20~16:55", "16:00~16:35"],
    ["9회차", "17:05~17:40", "-", "16:50~17:25"],
  ];

  const rowH = 42;
  rows.forEach((r, ri) => {
    const ry = ty + 46 + ri * rowH;
    // Alternating subtle slate row stripe
    ctx.fillStyle = ri % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.12)";
    ctx.fillRect(tx, ry, colW[0] + colW[1] + colW[2] + colW[3] - 4, rowH - 4);

    // Leftmost cream pill badge ("1회차".."9회차")
    ctx.fillStyle = "#ece5d5";
    ctx.beginPath();
    ctx.roundRect(colX[0] + 2, ry + 4, colW[0] - 8, rowH - 12, 6);
    ctx.fill();
    ctx.fillStyle = "#262b35";
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(r[0], colX[0] + colW[0] / 2 - 2, ry + rowH / 2 - 1);

    // 3 theater time columns
    for (let ci = 1; ci <= 3; ci++) {
      const val = r[ci];
      ctx.fillStyle = val === "-" ? "rgba(215, 222, 234, 0.35)" : "#f3f6fb";
      ctx.font = val === "-" ? `600 18px ${FONT}` : `700 16px ${FONT}`;
      ctx.fillText(val, colX[ci] + colW[ci] / 2 - 1, ry + rowH / 2 - 1);
    }
  });

  // Bottom sticky notes & Polaroid tucked onto the chalkboard frame
  drawPolaroid(bx0 + 62, by0 + bh - 30, -0.12, "#8aa4c2");
  ctx.save();
  ctx.translate(bx0 + 148, by0 + bh - 26);
  ctx.rotate(0.05);
  ctx.fillStyle = "#f2e5a8";
  ctx.fillRect(-34, -22, 68, 44);
  ctx.restore();

  return toTex(c, aniso);
};

/** Small cream-white tabletop "TICKET BOX" placard sitting on top of each ticket counter (birdseye crop). */
export const makeTicketPlacardTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 160);
  ctx.fillStyle = "#5c4636";
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = "#f4efe3";
  ctx.fillRect(14, 14, 484, 132);
  ctx.strokeStyle = "#b8a384";
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 468, 116);
  ctx.fillStyle = "#3a2e25";
  ctx.font = `800 54px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TICKET BOX", 256, 82);
  return toTex(c, aniso);
};

/** Ticket Box large backlit key visual with centered white Astrae Oratio logo (birdseye crop). */
export const makeTicketKvTexture = (aniso: number, kvImg: HTMLImageElement | null, logo: HTMLImageElement | null) => {
  const W = 1024;
  const H = 720;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#2c4678";
  ctx.fillRect(0, 0, W, H);
  if (kvImg) drawCover(ctx, kvImg, 0, 0, W, H);
  if (logo) {
    ctx.save();
    ctx.shadowColor = "rgba(18, 32, 68, 0.55)";
    ctx.shadowBlur = 16;
    const whiteLogo = tintImage(logo, "#ffffff", 480, 176, 8, 8);
    ctx.drawImage(whiteLogo, W * 0.42, H * 0.34);
    ctx.restore();
  }
  return toTex(c, aniso);
};

/** Cinema "상영작" 3-poster display lightbox matched 1:1 to 2.55×1.08 mesh (aspect=2.361, 0% poster stretch!). */
export const makeCinemaPosterBoxTexture = (aniso: number, bannerImg: HTMLImageElement | null, label: string) => {
  const W = 850;
  const H = 360;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#e5e8ec";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#303640";
  ctx.fillRect(0, 0, W, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`상영작 · ${label}`, W / 2, 23);

  // 3 vertical mini-posters side by side with exact aspect-preserving cover crop!
  for (let i = 0; i < 3; i++) {
    const px = 22 + i * 274;
    const py = 58;
    const pw = 258;
    const ph = 286;
    ctx.fillStyle = "#222936";
    ctx.fillRect(px, py, pw, ph);
    if (bannerImg) {
      const iw = bannerImg.naturalWidth || 1024;
      const ih = bannerImg.naturalHeight || 683;
      // Cover-crop a pw:ph slice centered at each third of the banner so characters are 0% stretched!
      const sliceAspect = pw / ph;
      const sh = ih;
      const sw = Math.min(iw, sh * sliceAspect);
      const center = (iw * (i + 0.5)) / 3;
      const sx = Math.max(0, Math.min(iw - sw, center - sw / 2));
      ctx.drawImage(bannerImg, sx, 0, sw, sh, px, py, pw, ph);
    }
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.strokeRect(px, py, pw, ph);
  }
  return toTex(c, aniso);
};

/** Official character die-cut standee matched 1:1 to standee mesh aspect (~0.590 -> 512×868, 0% distortion). */
export const makeStandeeTexture = (
  aniso: number,
  charImg: HTMLImageElement | null,
  nameKo: string,
  accent = "#202530",
) => {
  const W = 512;
  const H = 868;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  if (charImg) {
    // Crisp white die-cut foamboard backing outline (matching the real standees in clan1..4.jpg!)
    const { c: mask, ctx: mctx } = makeCanvas(W, H);
    drawContained(mctx, charImg, 28, 18, W - 56, H - 56);
    mctx.globalCompositeOperation = "source-in";
    mctx.fillStyle = "#f7f8fa";
    mctx.fillRect(0, 0, W, H);

    const offsets = [
      [-12, 0], [12, 0], [0, -12], [0, 12],
      [-9, -9], [9, -9], [-9, 9], [9, 9],
    ];
    for (const [ox, oy] of offsets) ctx.drawImage(mask, ox, oy);
    ctx.drawImage(mask, 0, 0);
  }

  // Signature A-frame dark triangular base panel at the standee's feet (matching clan1..4.jpg!)
  ctx.save();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(64, H - 18);
  ctx.lineTo(W - 64, H - 18);
  ctx.lineTo(W - 118, H - 230);
  ctx.lineTo(118, H - 230);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f7f8fa";
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();

  // Draw character art on top
  if (charImg) {
    drawContained(ctx, charImg, 28, 18, W - 56, H - 56);
  }

  // Name badge at bottom-right matching clan1..4.jpg
  ctx.save();
  ctx.fillStyle = "#f7f8fa";
  ctx.fillRect(W * 0.44, H - 96, W * 0.42, 66);
  ctx.fillStyle = "#181c24";
  ctx.font = `800 32px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(nameKo, W * 0.65, H - 62);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = `italic 22px Georgia, serif`;
  ctx.textAlign = "left";
  ctx.fillText("Astrae Oratio", 88, H - 64);
  ctx.restore();

  return toTex(c, aniso);
};

/* ------------------------------------------------------ 5. Architectural Materials ------------------------------------------------------ */

/** Carved dark-wood counter front with silver 4-point star emblem (Ticket Box & Demo Reception Desks). */
export const makeStarDeskTexture = (aniso: number, baseColor = "#6b5442", panelCount = 3, allStars = false) => {
  const pw = 256;
  const W = pw * panelCount;
  const H = 256;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, W, H);
  // Subtle wood grain
  ctx.fillStyle = "rgba(25, 16, 10, 0.14)";
  for (let x = 0; x < W; x += 14) ctx.fillRect(x, 0, 3, H);

  for (let i = 0; i < panelCount; i++) {
    const x = i * pw;
    ctx.strokeStyle = "rgba(38, 26, 18, 0.65)";
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 18, 24, pw - 36, H - 44);
    ctx.strokeStyle = "rgba(218, 198, 170, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 24, 30, pw - 48, H - 56);
    if (allStars || panelCount === 1 || i === Math.floor(panelCount / 2)) {
      drawFourPointStar(ctx, x + pw / 2, H / 2 + 2, 46, 12, "#e8dfd2");
    }
  }
  return toTex(c, aniso);
};

/** Warm tan garden brick wall texture (Seiran Association left wall, clan2.jpg). */
export const makeBrickTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#c9bfb0";
  ctx.fillRect(0, 0, 512, 512);
  const tones = ["#b89f89", "#c2aa94", "#a9927e", "#cbb6a2", "#b39a84"];
  const bh = 32;
  const bw = 96;
  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col < 7; col++) {
      ctx.fillStyle = tones[(row * 7 + col * 3 + 11) % tones.length];
      ctx.fillRect(col * bw + off + 3, row * bh + 3, bw - 6, bh - 6);
    }
  }
  return toTex(c, aniso, [1.6, 1.4]);
};

/** White vertical timber siding for Seiran Association gable garage (clan2.jpg). */
export const makeWhiteSidingTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#ebeae6";
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? "rgba(0,0,0,0.03)" : "rgba(255,255,255,0.08)";
    ctx.fillRect(x, 0, 30, 512);
    ctx.fillStyle = "rgba(110,115,122,0.28)";
    ctx.fillRect(x, 0, 2, 512);
  }
  return toTex(c, aniso, [3, 1.5]);
};

/** Blue & white checkerboard tile floor for THE HOSHI Official Store (view-2.webp). */
export const makeCheckerFloorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  const s = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#f3f5fa" : "#6a88c4";
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
  return toTex(c, aniso, [2, 4.5]);
};

/**
 * Unified high-resolution (2048×1536) Japanese Tokyo asphalt road & crosswalk intersection texture
 * synthesized from birdseye.jpg, clan1.jpg, clan2.jpg, and view-1.webp.
 *
 * World mapping in A33 local coords:
 *   X ∈ [-16.88 .. -3.20] (width = 13.68 m) -> u ∈ [0 .. 1] (px 0..2048)
 *   Z ∈ [-3.55  .. +5.38] (depth =  8.93 m) -> v ∈ [0 .. 1] (py 0..1536, top=North z=-3.55, bottom=South z=+5.38)
 *
 * Transparent outside the L/T-shaped road footprint so adjacent carpet/tile floors remain untouched.
 */
export const makeStreetFloorTexture = (aniso: number) => {
  const W = 2048;
  const H = 1336;
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  // Local A33 (x, z) -> canvas (px, py)
  const X0 = -16.88;
  const X1 = -3.2;
  const Z0 = -3.55;
  const Z1 = 5.38;
  const px = (x: number) => ((x - X0) / (X1 - X0)) * W;
  const py = (z: number) => ((z - Z0) / (Z1 - Z0)) * H;
  const pw = (dx: number) => (dx / (X1 - X0)) * W;
  const ph = (dz: number) => (dz / (Z1 - Z0)) * H;

  // Clip to unified T/L road polygon:
  //   1) South-North entrance leg: x ∈ [-16.88 .. -13.62], z ∈ [-3.55 .. +5.38]
  //   2) West-East back street behind Seiran & Special Ward Office: x ∈ [-16.88 .. -3.20], z ∈ [-3.55 .. +0.58]
  //   3) Special Ward Office doorway apron: x ∈ [-8.15 .. -6.55], z ∈ [+0.55 .. +2.05]
  ctx.save();
  ctx.beginPath();
  ctx.rect(px(-16.88), py(-3.55), pw(3.26), ph(8.93));
  ctx.rect(px(-16.88), py(-3.55), pw(13.68), ph(4.13));
  ctx.rect(px(-8.15), py(0.55), pw(1.6), ph(1.5));
  ctx.clip();

  // Matte weathered Tokyo asphalt base gradient + fine stone aggregate grain
  const asphalt = ctx.createLinearGradient(0, 0, W, H);
  asphalt.addColorStop(0, "#50555c");
  asphalt.addColorStop(0.5, "#595e66");
  asphalt.addColorStop(1, "#4c5158");
  ctx.fillStyle = asphalt;
  ctx.fillRect(0, 0, W, H);

  // Subtle asphalt mineral speckle & tire-wear tonal variation
  for (let i = 0; i < 4800; i++) {
    const sx = (i * 419 + (i % 17) * 97) % W;
    const sy = (i * 271 + (i % 23) * 53) % H;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.045)" : "rgba(18,20,24,0.075)";
    ctx.fillRect(sx, sy, 3, 3);
  }

  const paintWhite = "rgba(236, 240, 244, 0.88)";
  const paintSoft = "rgba(228, 233, 238, 0.72)";

  // Helper: draw crisp Japanese road double-line curb (outer + inner parallel white lines)
  const strokeDoublePath = (draw: () => void, lwOuter = 11, lwInner = 6) => {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = paintWhite;
    ctx.lineWidth = lwOuter;
    ctx.beginPath();
    draw();
    ctx.stroke();
    ctx.strokeStyle = "#545960";
    ctx.lineWidth = lwInner;
    ctx.beginPath();
    draw();
    ctx.stroke();
    ctx.restore();
  };

  // Helper: draw crisp Japanese road arrow (centered at local x,z, pointing in angle rad: 0 = North -z)
  const drawArrow = (x: number, z: number, kind: "straight" | "left" | "right", rotRad = 0, scale = 1) => {
    ctx.save();
    ctx.translate(px(x), py(z));
    ctx.rotate(rotRad);
    ctx.scale(scale, scale);
    ctx.fillStyle = paintWhite;
    ctx.strokeStyle = paintWhite;
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";

    if (kind === "straight") {
      ctx.fillRect(-10, -28, 20, 74);
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(-28, -22);
      ctx.lineTo(28, -22);
      ctx.closePath();
      ctx.fill();
    } else {
      const dir = kind === "left" ? -1 : 1;
      // Vertical stem + crisp 90° curved turn elbow + arrowhead
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(-dir * 14, 46);
      ctx.lineTo(-dir * 14, -4);
      ctx.quadraticCurveTo(-dir * 14, -26, dir * 10, -26);
      ctx.lineTo(dir * 26, -26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * 58, -26);
      ctx.lineTo(dir * 20, -52);
      ctx.lineTo(dir * 20, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  // Helper: draw zebra crosswalk
  const drawCrosswalk = (x0: number, z0: number, x1: number, z1: number, stripes: number, horizontal: boolean) => {
    ctx.fillStyle = paintWhite;
    if (horizontal) {
      // Crosswalk band spans X=[x0..x1], stripes are vertical bars spaced along X
      const step = (x1 - x0) / stripes;
      const barW = step * 0.52;
      for (let i = 0; i < stripes; i++) {
        const bx = x0 + (i + 0.24) * step;
        ctx.fillRect(px(bx), py(z0), pw(barW), ph(z1 - z0));
      }
    } else {
      // Crosswalk band spans Z=[z0..z1], stripes are horizontal bars spaced along Z
      const step = (z1 - z0) / stripes;
      const barH = step * 0.52;
      for (let i = 0; i < stripes; i++) {
        const bz = z0 + (i + 0.24) * step;
        ctx.fillRect(px(x0), py(bz), pw(x1 - x0), ph(barH));
      }
    }
  };

  // Helper: Japanese crosswalk-ahead diamond warning mark (◇)
  const drawDiamond = (x: number, z: number, rx = 0.24, rz = 0.52) => {
    ctx.save();
    ctx.strokeStyle = paintSoft;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(px(x), py(z - rz));
    ctx.lineTo(px(x + rx), py(z));
    ctx.lineTo(px(x), py(z + rz));
    ctx.lineTo(px(x - rx), py(z));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };

  // ===================== 1. PERIMETER DOUBLE WHITE CURB LINES (clan1.jpg bottom + birdseye.jpg + clan2.jpg + view-1.webp) =====================
  // West edge along Minato-ward (x=-16.72) rounding cleanly at south entrance (z=5.26)
  strokeDoublePath(() => {
    ctx.moveTo(px(-16.72), py(-3.45));
    ctx.lineTo(px(-16.72), py(4.9));
    ctx.quadraticCurveTo(px(-16.72), py(5.26), px(-16.35), py(5.26));
    ctx.lineTo(px(-14.0), py(5.26));
    ctx.quadraticCurveTo(px(-13.74), py(5.26), px(-13.74), py(4.92));
    ctx.lineTo(px(-13.74), py(0.95));
    ctx.quadraticCurveTo(px(-13.74), py(0.45), px(-13.24), py(0.45));
    ctx.lineTo(px(-8.45), py(0.45));
    ctx.quadraticCurveTo(px(-8.05), py(0.45), px(-8.05), py(0.88));
    ctx.lineTo(px(-8.05), py(1.95));
  }, 15, 6);

  // North curb edge running West -> East across top of back street (z=-3.42)
  strokeDoublePath(() => {
    ctx.moveTo(px(-16.72), py(-3.42));
    ctx.lineTo(px(-3.32), py(-3.42));
  }, 13, 5);

  // East curb continuation east of Special Ward Office doorway
  strokeDoublePath(() => {
    ctx.moveTo(px(-6.68), py(1.95));
    ctx.lineTo(px(-6.68), py(0.88));
    ctx.quadraticCurveTo(px(-6.68), py(0.45), px(-6.22), py(0.45));
    ctx.lineTo(px(-3.32), py(0.45));
  }, 15, 6);

  // ===================== 2. SOUTH-NORTH ENTRANCE ROAD (x=[-16.72..-13.74], z=[+0.45..+5.26]) =====================
  // South Zebra Crosswalk #1 (z=3.70..4.65, beside streetlamp & umbrella)
  drawCrosswalk(-16.52, 3.7, -13.94, 4.64, 7, true);
  // Crisp white stop line north of South Crosswalk (Southbound lane only)
  ctx.fillStyle = paintWhite;
  ctx.fillRect(px(-16.52), py(3.38), pw(1.2), ph(0.11));
  // Center dashed lane divider along N-S road (x=-15.23, z=0.55..3.35)
  ctx.save();
  ctx.strokeStyle = paintWhite;
  ctx.lineWidth = 7;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  ctx.moveTo(px(-15.23), py(3.35));
  ctx.lineTo(px(-15.23), py(0.55));
  ctx.stroke();
  ctx.restore();
  // Directional arrows on N-S approach lanes
  drawArrow(-14.56, 2.05, "straight", 0, 0.84);
  drawArrow(-15.9, 2.05, "straight", Math.PI, 0.84);
  // North-leg Zebra Crosswalk #2 (z=-0.55..+0.30, strictly south of intersection box!)
  drawCrosswalk(-16.52, -0.55, -13.94, 0.3, 7, true);

  // Clean NW Intersection Box (x=[-16.52..-13.94], z=[-3.25..-0.75]): NO overlapping crosswalks, only crosswalk-ahead diamond ◇!
  drawDiamond(-14.65, -2.05, 0.28, 0.42);

  // ===================== 3. BACK STREET BEHIND SEIRAN GARAGE (x=[-13.10..-10.55], road-clan2.png 1:1, ZERO OVERLAPS!) =====================
  // 3-Lane Painted Turn Arrows (↰ | ↑ | ↱) directly behind Seiran's open doorway (z=-1.20..-0.35)
  drawArrow(-12.6, -0.82, "left", 0, 0.85);
  drawArrow(-11.82, -0.82, "straight", 0, 0.85);
  drawArrow(-11.04, -0.82, "right", 0, 0.85);
  // Crisp white vertical lane divider bars between the 3 turn arrows
  ctx.fillStyle = paintWhite;
  ctx.fillRect(px(-12.22), py(-1.16), pw(0.055), ph(0.68));
  ctx.fillRect(px(-11.43), py(-1.16), pw(0.055), ph(0.68));
  // Small return left-turn arrow near south curb on right (strictly below z=-0.15)
  drawArrow(-10.85, 0.08, "left", -Math.PI / 2, 0.54);

  // Main Horizontal Zebra Crosswalk visible straight through Seiran's open NW back doorway (x=-13.10..-10.65, z=-2.20..-1.55)
  drawCrosswalk(-13.1, -2.2, -10.65, -1.55, 9, true);
  // Solid white stop bar strictly north of crosswalk (z=-2.42, 0.22 m clean gap!)
  ctx.fillStyle = paintWhite;
  ctx.fillRect(px(-13.1), py(-2.44), pw(2.45), ph(0.08));
  // Curved dashed white turning guide line strictly north of stop bar (z=-3.12..-2.58)
  ctx.save();
  ctx.strokeStyle = paintSoft;
  ctx.lineWidth = 6;
  ctx.setLineDash([20, 18]);
  ctx.beginPath();
  ctx.moveTo(px(-12.45), py(-2.58));
  ctx.quadraticCurveTo(px(-12.45), py(-3.12), px(-11.65), py(-3.12));
  ctx.lineTo(px(-10.55), py(-3.12));
  ctx.stroke();
  ctx.restore();

  // Rounded double-white sidewalk island curving cleanly EAST of the crosswalk (x=-10.22..-8.45, 0.43 m clean gap!)
  strokeDoublePath(() => {
    ctx.moveTo(px(-10.22), py(-3.42));
    ctx.lineTo(px(-10.22), py(-2.22));
    ctx.quadraticCurveTo(px(-10.22), py(-1.62), px(-9.62), py(-1.62));
    ctx.lineTo(px(-8.45), py(-1.62));
  }, 14, 5);

  // ===================== 4. EAST EXTENSION BEHIND SPECIAL WARD OFFICE (x=[-9.35..-3.55], road-v1.png doorway!) =====================
  // Horizontal zebra crosswalk strictly inside Special Ward Office open doorway apron (z=0.72..1.42)
  drawCrosswalk(-7.88, 0.72, -6.82, 1.42, 5, true);
  // Center dashed line running East behind Special Ward Office (z=-1.45, x=-8.2..-4.95)
  ctx.save();
  ctx.strokeStyle = paintSoft;
  ctx.lineWidth = 6;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  ctx.moveTo(px(-8.2), py(-1.45));
  ctx.lineTo(px(-4.95), py(-1.45));
  ctx.stroke();
  ctx.restore();
  // Eastbound & Westbound lane arrows cleanly separated from crosswalks
  drawArrow(-7.35, -0.55, "straight", Math.PI / 2, 0.78);
  drawArrow(-5.85, -2.35, "straight", -Math.PI / 2, 0.78);
  // East-end vertical zebra crosswalk (x=-4.55..-3.85, 0.40 m east of dashed line!)
  drawCrosswalk(-4.55, -3.15, -3.85, 0.18, 8, false);

  ctx.restore();
  return toTex(c, aniso);
};

/** Light warm oak plank flooring for Demo Zone (view-5.webp). */
export const makeOakFloorTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#cbbba8";
  ctx.fillRect(0, 0, 512, 512);
  const tones = ["#c8b7a3", "#d2c3b0", "#bfa993", "#ccbda9"];
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = tones[(y / 32) % tones.length];
    ctx.fillRect(0, y, 512, 30);
    ctx.fillStyle = "rgba(90, 72, 54, 0.22)";
    ctx.fillRect(0, y + 30, 512, 2);
  }
  return toTex(c, aniso, [4, 3]);
};

/** Semi-transparent galvanized chain-link mesh texture for Minato-ward rooftop fence (clan1.jpg). */
export const makeChainLinkTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = "#8a939e";
  ctx.lineWidth = 4;
  for (let i = -256; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  return toTex(c, aniso, [3, 1]);
};

/** Direct official artwork texture with aspect-correct cover crop. */
export const makeArtPanelTexture = (aniso: number, img: HTMLImageElement | null, fallbackColor: string, w = 1024, h = 640) => {
  const { c, ctx } = makeCanvas(w, h);
  ctx.fillStyle = fallbackColor;
  ctx.fillRect(0, 0, w, h);
  if (img) drawCover(ctx, img, 0, 0, w, h);
  return toTex(c, aniso);
};

/** Special Ward Office (특구청) tall wooden key/mail pigeonhole cabinet texture (clan2.jpg right / view-1.webp). */
export const makePigeonholeTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#523d2f";
  ctx.fillRect(0, 0, 512, 512);
  // Top crown molding
  ctx.fillStyle = "#3f2e23";
  ctx.fillRect(0, 0, 512, 28);
  // 6x5 grid of warm backlit wooden cubbies with brass tags / envelopes
  const cols = 6;
  const rows = 5;
  const cw = (512 - 36) / cols;
  const ch = (360 - 20) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = 18 + col * cw + 4;
      const y = 38 + r * ch + 4;
      ctx.fillStyle = "#33251c";
      ctx.fillRect(x, y, cw - 8, ch - 8);
      // Warm little paper / key card inside
      if ((r + col * 3) % 2 === 0) {
        ctx.fillStyle = "#dfd2b8";
        ctx.fillRect(x + 12, y + 14, 18, 24);
      }
      ctx.fillStyle = "#c4a36a";
      ctx.fillRect(x + cw / 2 - 10, y + ch - 14, 20, 5);
    }
  }
  // Lower cabinet doors
  ctx.fillStyle = "#483528";
  ctx.fillRect(16, 404, 480, 96);
  ctx.strokeStyle = "#2d2018";
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) ctx.strokeRect(24 + i * 118, 414, 108, 76);
  return toTex(c, aniso);
};

/** Coffee Shop Ichigo framed wall artwork depicting the 3 maids (Yuki, Souka, Lea) in sunlit kissaten lighting (clan4.jpg). */
export const makeIchigoPaintingTexture = (
  aniso: number,
  souka: HTMLImageElement | null,
  yuki: HTMLImageElement | null,
  lea: HTMLImageElement | null,
) => {
  const W = 768;
  const H = 460;
  const { c, ctx } = makeCanvas(W, H);

  // Sunlit hazy retro kissaten interior matching clan4.jpg painting (warm amber-cream light, NOT murky dark brown)
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#7c6b58");
  bg.addColorStop(0.45, "#a38d72");
  bg.addColorStop(1, "#5c4d3e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Bright warm sunlit café shelves & glowing cups behind the maids
  for (let row = 0; row < 3; row++) {
    const sy = 38 + row * 94;
    ctx.fillStyle = "rgba(255, 240, 208, 0.28)";
    ctx.fillRect(36, sy, W - 72, 70);
    ctx.fillStyle = "#524234";
    ctx.fillRect(36, sy + 66, W - 72, 8);
    ctx.fillStyle = "rgba(252, 248, 240, 0.58)";
    for (let k = 0; k < 10; k++) {
      ctx.beginPath();
      ctx.arc(76 + k * 68, sy + 44, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft golden window-light shaft streaming diagonally from upper-left
  const shaft = ctx.createLinearGradient(80, 0, 560, H);
  shaft.addColorStop(0, "rgba(255, 248, 224, 0.36)");
  shaft.addColorStop(0.55, "rgba(255, 238, 200, 0.14)");
  shaft.addColorStop(1, "rgba(255, 232, 190, 0)");
  ctx.fillStyle = shaft;
  ctx.fillRect(0, 0, W, H);

  // Composite Yuki (left-back), Lea (seated right), and Souka (bright center foreground) matching clan4.jpg painting!
  const drawUpper = (img: HTMLImageElement | null, cx: number, topY: number, targetH: number) => {
    if (!img) return;
    const s = targetH / (img.naturalHeight || 640);
    const dw = (img.naturalWidth || 400) * s;
    ctx.drawImage(img, cx - dw / 2, topY, dw, targetH);
  };
  drawUpper(yuki, 205, 8, 650);
  drawUpper(lea, 628, 125, 500);
  drawUpper(souka, 405, 18, 670);

  // Warm sunlit café haze & delicate steam wisp in foreground
  const glow = ctx.createRadialGradient(W * 0.45, H * 0.48, 80, W * 0.45, H * 0.5, 440);
  glow.addColorStop(0, "rgba(255, 246, 225, 0.22)");
  glow.addColorStop(0.7, "rgba(245, 226, 195, 0.08)");
  glow.addColorStop(1, "rgba(44, 34, 26, 0.28)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  return toTex(c, aniso);
};

/** Distressed dark vertical timber plank texture for Coffee Shop Ichigo bar & frieze (clan4.jpg). */
export const makeKissatenWoodTexture = (aniso: number, repeat: [number, number] = [2, 1]) => {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#4d4137";
  ctx.fillRect(0, 0, 512, 512);
  const tones = ["#4a3e35", "#54473d", "#433830", "#594c41", "#483c33"];
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = tones[(x / 32) % tones.length];
    ctx.fillRect(x, 0, 30, 512);
    ctx.fillStyle = "rgba(24, 18, 14, 0.35)";
    ctx.fillRect(x + 30, 0, 2, 512);
    // Subtle distressed vertical wood grain streaks
    ctx.fillStyle = "rgba(215, 200, 180, 0.06)";
    ctx.fillRect(x + 6 + ((x * 3) % 14), 0, 3, 512);
  }
  return toTex(c, aniso, repeat);
};

/** Coffee Shop Ichigo glass-front dishware cabinet texture (high-res 4-door mullioned cabinets, zoom-ichigo-mid/right.png). */
export const makeDishCabinetTexture = (aniso: number) => {
  const W = 1024;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#4c4036";
  ctx.fillRect(0, 0, W, H);

  const doors = 5;
  const dw = (W - 24) / doors;
  for (let col = 0; col < doors; col++) {
    const x = 12 + col * dw;
    // Inner dark glass-backed cabinet bay (right bays catch subtle blue light reflection like zoom-ichigo-right!)
    const bayGrad = ctx.createLinearGradient(x, 18, x + dw - 12, H - 18);
    if (col >= 3) {
      bayGrad.addColorStop(0, "#3a4c64");
      bayGrad.addColorStop(0.5, "#364458");
      bayGrad.addColorStop(1, "#2a2726");
    } else {
      bayGrad.addColorStop(0, "#2f2a27");
      bayGrad.addColorStop(1, "#231f1d");
    }
    ctx.fillStyle = bayGrad;
    ctx.fillRect(x + 6, 20, dw - 14, H - 40);

    // Chamfered corner wood door frame detail
    ctx.strokeStyle = "#5c4d41";
    ctx.lineWidth = 5;
    ctx.strokeRect(x + 6, 20, dw - 14, H - 40);

    // 4 shelves loaded with teapots, stacked saucers, upright white plates, cups
    for (let row = 0; row < 4; row++) {
      const sy = 32 + row * 114;
      ctx.fillStyle = "rgba(255, 250, 240, 0.06)";
      ctx.fillRect(x + 10, sy, dw - 22, 96);
      // Shelf plank
      ctx.fillStyle = "#625245";
      ctx.fillRect(x + 6, sy + 96, dw - 14, 9);

      if (row === 1 && col >= 3) {
        // Large upright display plates (matching zoom-ichigo-right.png!)
        for (let k = 0; k < 2; k++) {
          const px = x + 48 + k * 78;
          ctx.fillStyle = "#f2f4f7";
          ctx.beginPath();
          ctx.arc(px, sy + 56, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#d2d8e0";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, sy + 56, 20, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (row === 0 || (row === 2 && col === 2)) {
        // White porcelain teapots & stacked plates
        for (let k = 0; k < 3; k++) {
          const px = x + 36 + k * 54;
          ctx.fillStyle = "#eef1f5";
          ctx.beginPath();
          ctx.ellipse(px, sy + 72, 18, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(px - 8, sy + 50, 16, 8);
          ctx.strokeStyle = "#eef1f5";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px + 16, sy + 72, 8, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
        }
      } else {
        // Neat rows of white teacups & stacked saucers
        for (let k = 0; k < 4; k++) {
          const px = x + 28 + k * 40;
          ctx.fillStyle = "#f4f6f9";
          ctx.fillRect(px - 10, sy + 64, 20, 24);
          ctx.fillRect(px - 14, sy + 88, 28, 6);
          if (row === 2) {
            // Double-stacked cup
            ctx.fillRect(px - 9, sy + 42, 18, 20);
          }
        }
      }
    }

    // Crisp diagonal glass pane specular highlight
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.moveTo(x + 12, 24);
    ctx.lineTo(x + 56, 24);
    ctx.lineTo(x + 22, H - 24);
    ctx.lineTo(x + 12, H - 24);
    ctx.closePath();
    ctx.fill();
  }
  return toTex(c, aniso);
};
