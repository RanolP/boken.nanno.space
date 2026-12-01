import { useEffect, useState } from "react";
import * as THREE from "three";

export const A12_CHAR_IDS = [
  "reindeer-black",
  "santa-silver",
  "santa-blonde",
  "crown-white",
] as const;
export const A12_CHIBI_IDS = [
  "chibi-black",
  "chibi-blonde",
  "chibi-white",
] as const;
const A12_ART_IDS = ["backdrop", "led", "ceiling-banner"] as const;
type A12CharId = (typeof A12_CHAR_IDS)[number] | (typeof A12_CHIBI_IDS)[number];
type A12ArtId = (typeof A12_ART_IDS)[number];

export type A12Assets = {
  logo: HTMLImageElement | null;
  chars: Partial<Record<A12CharId, HTMLImageElement>>;
  art: Partial<Record<A12ArtId, HTMLImageElement>>;
};

export const useA12Assets = (): A12Assets => {
  const [assets, setAssets] = useState<A12Assets>({
    logo: null,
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
    const base = "/maps/agf-2026/booths/a12";
    const charIds = [...A12_CHAR_IDS, ...A12_CHIBI_IDS];
    Promise.all([
      load("/maps/agf-2026/logos/A12.webp"),
      ...charIds.map((id) => load(`${base}/chars/${id}.webp`)),
      ...A12_ART_IDS.map((id) => load(`${base}/art/${id}.webp`)),
    ]).then(([logo, ...rest]) => {
      if (!live) return;
      const chars: A12Assets["chars"] = {};
      charIds.forEach((id, i) => rest[i] && (chars[id] = rest[i]!));
      const art: A12Assets["art"] = {};
      A12_ART_IDS.forEach(
        (id, i) =>
          rest[charIds.length + i] && (art[id] = rest[charIds.length + i]!),
      );
      setAssets({ logo, chars, art });
    });
    return () => {
      live = false;
    };
  }, []);
  return assets;
};

const SERIF = `"Noto Serif", "Noto Serif KR", Georgia, serif`;

const makeCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
};

const toTex = (
  c: HTMLCanvasElement,
  aniso: number,
  repeat?: [number, number],
) => {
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

/** Seeded 0..1 generator so the procedural prints look the same on every load. */
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const drawCover = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusY = 0.5,
) => {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) * focusY, sw, sh, x, y, w, h);
};

const drawContained = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) => {
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + h - dh, dw, dh);
};

/** The official black wordmark (logos/A12.webp) recoloured to `ink`, fitted into the box; `outline` strokes it first. */
const drawLogo = (
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  ink: string,
  x: number,
  y: number,
  w: number,
  h: number,
  outline?: string,
) => {
  if (!logo) {
    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.round(h * 0.55)}px ${SERIF}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("BROWN DUST II", x + w / 2, y + h / 2);
    return;
  }
  const s = Math.min(w / logo.naturalWidth, h / logo.naturalHeight);
  const dw = Math.ceil(logo.naturalWidth * s);
  const dh = Math.ceil(logo.naturalHeight * s);
  const tint = (color: string) => {
    const { c, ctx: lc } = makeCanvas(dw, dh);
    lc.drawImage(logo, 0, 0, dw, dh);
    lc.globalCompositeOperation = "source-in";
    lc.fillStyle = color;
    lc.fillRect(0, 0, dw, dh);
    return c;
  };
  const ox = x + (w - dw) / 2;
  const oy = y + (h - dh) / 2;
  if (outline) {
    const o = tint(outline);
    const r = Math.max(2, dh * 0.035);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8)
      ctx.drawImage(o, ox + Math.cos(a) * r, oy + Math.sin(a) * r);
  }
  ctx.drawImage(tint(ink), ox, oy);
};

const snowflake = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.28, -r * 0.82);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.28, -r * 0.82);
    ctx.stroke();
  }
  ctx.restore();
};

/** Wavy snow drift along the bottom of a print, `h` px tall. */
const snowDrift = (
  ctx: CanvasRenderingContext2D,
  w: number,
  bottom: number,
  h: number,
  seed: number,
) => {
  const r = rng(seed);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, bottom);
  for (let x = 0; x <= w; x += w / 24)
    ctx.lineTo(x, bottom - h * (0.55 + 0.45 * r()));
  ctx.lineTo(w, bottom);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < w / 18; i++) {
    ctx.beginPath();
    ctx.arc(
      r() * w,
      bottom - h * (0.5 + 0.5 * r()),
      h * (0.12 + 0.18 * r()),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
};

/** Official art (centre LED, secret-room portraits) drawn to cover the canvas. */
export const makeArtTexture = (
  aniso: number,
  img: HTMLImageElement | null,
  w: number,
  h: number,
  fallback: string,
) => {
  const { c, ctx } = makeCanvas(w, h);
  ctx.fillStyle = fallback;
  ctx.fillRect(0, 0, w, h);
  if (img) drawCover(ctx, img, 0, 0, w, h);
  return toTex(c, aniso);
};

/**
 * The 30 m × 5 m back-wall mural. The official render shows its upper 3.5 m (characters under strings of lights); the
 * lower 1.5 m is hidden by counters there, so it continues as the same night sky over a snow drift.
 */
export const makeMuralTexture = (
  aniso: number,
  art: HTMLImageElement | null,
) => {
  const W = 2048;
  const H = 341;
  const top = Math.round(H * 0.7);
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#1b2036";
  ctx.fillRect(0, 0, W, H);
  if (art) ctx.drawImage(art, 0, 0, W, top + 6);
  const g = ctx.createLinearGradient(0, top - 70, 0, H);
  g.addColorStop(0, "rgba(22, 26, 46, 0)");
  g.addColorStop(0.45, "rgba(22, 26, 46, 0.92)");
  g.addColorStop(1, "#141829");
  ctx.fillStyle = g;
  ctx.fillRect(0, top - 70, W, H - top + 70);
  // Warm string lights continuing the printed ones
  const r = rng(12);
  for (let k = 0; k < 3; k++) {
    const y0 = top - 10 + k * 18;
    ctx.strokeStyle = "rgba(20, 16, 12, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8)
      ctx.lineTo(x, y0 + Math.sin((x / W) * Math.PI * (6 + k * 2)) * 8);
    ctx.stroke();
    for (let x = 30 + k * 23; x < W; x += 62) {
      const y = y0 + Math.sin((x / W) * Math.PI * (6 + k * 2)) * 8 + 5;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 9);
      glow.addColorStop(0, "rgba(255, 214, 140, 1)");
      glow.addColorStop(1, "rgba(255, 170, 80, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 9, y - 9, 18, 18);
    }
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 40; i++)
    snowflake(ctx, r() * W, top + 20 + r() * 50, 3 + r() * 4);
  snowDrift(ctx, W, H, 34, 5);
  return toTex(c, aniso);
};

/**
 * Ceiling print inside the overhead truss, unwarped from the render. The patch the hanging logo box hid
 * (x 805..1175, y 0..262 of the 2048 × 586 image) gets snowflakes so it reads as part of the print.
 */
export const makeCeilingTexture = (
  aniso: number,
  art: HTMLImageElement | null,
) => {
  const { c, ctx } = makeCanvas(2048, 586);
  ctx.fillStyle = "#e0857c";
  ctx.fillRect(0, 0, 2048, 586);
  if (art) ctx.drawImage(art, 0, 0, 2048, 586);
  const r = rng(3);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++)
    snowflake(ctx, 830 + r() * 320, 20 + r() * 220, 10 + r() * 14);
  return toTex(c, aniso);
};

/** Wordmark plate: `ink` logo on `bg` (white counters and podium, the dark lit box on the truss). */
export const makeLogoPlateTexture = (
  aniso: number,
  logo: HTMLImageElement | null,
  bg: string,
  ink: string,
  w = 1024,
  h = 256,
  pad = 0.16,
) => {
  const { c, ctx } = makeCanvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  drawLogo(
    ctx,
    logo,
    ink,
    w * pad,
    h * pad,
    w * (1 - 2 * pad),
    h * (1 - 2 * pad),
  );
  return toTex(c, aniso);
};

/**
 * VIP fence print, one 2.4 m × 1 m module, as on the render's left: orange-red with white snowflakes and a snow drift
 * along the bottom, either the cream wordmark outlined in dark red (`logo`) or the chibi stickers (`chibi`).
 */
export const makeFenceTexture = (
  aniso: number,
  logo: HTMLImageElement | null,
  chars: A12Assets["chars"],
  kind: "logo" | "chibi",
) => {
  const W = 1024;
  const H = 427;
  const { c, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#ec6a38");
  g.addColorStop(0.55, "#d3402a");
  g.addColorStop(1, "#b4231e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Thin cream line under the top cap
  ctx.fillStyle = "#f6d9a4";
  ctx.fillRect(0, 14, W, 4);
  const r = rng(kind === "logo" ? 7 : 9);
  ctx.strokeStyle = "rgba(255, 238, 220, 0.75)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++)
    snowflake(ctx, 60 + i * 150 + r() * 40, 70 + r() * 220, 14 + r() * 16);
  if (kind === "logo") {
    drawLogo(ctx, logo, "#fbe3ad", 150, 110, 724, 190, "#6e1410");
  } else {
    const ids = [
      "chibi-black",
      "chibi-blonde",
      "chibi-white",
      "chibi-black",
    ] as const;
    ids.forEach((id, i) => {
      const img = chars[id];
      if (img) drawContained(ctx, img, 30 + i * 245, 90, 230, 300);
    });
  }
  snowDrift(ctx, W, H, 44, kind === "logo" ? 1 : 2);
  return toTex(c, aniso);
};

/**
 * Free-standing photo frame (the render's front-west square board): navy night border with gold sparkles, frosted
 * white window with a lacy snow edge and the grey wordmark, characters peeking up from both bottom corners.
 */
export const makePhotoFrameTexture = (
  aniso: number,
  logo: HTMLImageElement | null,
  chars: A12Assets["chars"],
) => {
  const S = 1024;
  const { c, ctx } = makeCanvas(S, S);
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, "#1a2445");
  g.addColorStop(1, "#2c2a4a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const r = rng(21);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255, ${190 + r() * 50}, ${110 + r() * 60}, ${0.4 + r() * 0.6})`;
    ctx.beginPath();
    ctx.arc(r() * S, r() * 120, 1 + r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Frosted window
  const inset = 70;
  const win = ctx.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, S * 0.6);
  win.addColorStop(0, "#ffffff");
  win.addColorStop(1, "#eef3fa");
  ctx.fillStyle = win;
  ctx.fillRect(inset, inset, S - 2 * inset, S - 2 * inset);
  // Lacy snow edge: overlapping white puffs and snowflakes around the window
  ctx.fillStyle = "#ffffff";
  const edge = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x, y, 10 + r() * 14, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let t = 0; t <= 1; t += 0.012) {
    const a = inset + t * (S - 2 * inset);
    edge(a, inset);
    edge(a, S - inset);
    edge(inset, a);
    edge(S - inset, a);
  }
  ctx.strokeStyle = "#c9d7ea";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const a = inset + 26 + t * (S - 2 * inset - 52);
    snowflake(ctx, a, inset + 34, 9);
    snowflake(ctx, inset + 34, a, 9);
    snowflake(ctx, S - inset - 34, a, 9);
  }
  drawLogo(ctx, logo, "#a7adb8", 330, 420, 364, 110);
  // Characters peeking up from the bottom corners, faded into the frost at their tops
  const peek = (ids: readonly (keyof A12Assets["chars"])[], x0: number) => {
    const { c: pc, ctx: p } = makeCanvas(400, 330);
    ids.forEach((id, i) => {
      const img = chars[id];
      if (img) drawCover(p, img, i * 170, 40 - i * 30, 230, 290 + i * 30, 0.25);
    });
    const fade = p.createLinearGradient(0, 0, 0, 120);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    p.globalCompositeOperation = "destination-out";
    p.fillStyle = fade;
    p.fillRect(0, 0, 400, 120);
    ctx.drawImage(pc, x0, S - 330);
  };
  peek(["santa-silver", "reindeer-black"], 20);
  peek(["santa-blonde", "crown-white"], S - 420);
  return toTex(c, aniso);
};

/**
 * Air-bounce face decals on a transparent canvas laid over the head's front patch (A12AirBounces `yFace` / `jFace`:
 * canvas x spans 2 rad of azimuth, canvas y the patch's polar range). Every feature is placed from the official render
 * enlarged 16× and converted to that patch's canvas coordinates; the measurements are noted per feature.
 */
export const makeBounceFaceTexture = (
  aniso: number,
  kind: "yudori" | "justia",
) => {
  const S = 512;
  const { c, ctx } = makeCanvas(S, S);
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (kind === "yudori") {
    // Head 3.0 × 2.5 m centred 3.45 m up; patch polar 0.85..2.95 rad.
    // White face: hood edge at 3.83 m (y 100), dipping to a point between the eyes, 1.7 m wide at the eyes, its rounded
    // bottom at 2.6 m (y 360) where the grey hood closes under it.
    ctx.fillStyle = "#f3f3f5";
    ctx.beginPath();
    ctx.moveTo(98, 170);
    ctx.bezierCurveTo(100, 112, 156, 92, 204, 100);
    ctx.quadraticCurveTo(240, 110, 256, 176);
    ctx.quadraticCurveTo(272, 110, 308, 100);
    ctx.bezierCurveTo(356, 92, 412, 112, 414, 170);
    ctx.bezierCurveTo(420, 260, 410, 340, 340, 364);
    ctx.quadraticCurveTo(256, 384, 172, 364);
    ctx.bezierCurveTo(102, 340, 92, 260, 98, 170);
    ctx.fill();
    // Eyes: plain black upright ovals 0.33 × 0.39 m, 0.96 m apart at 3.5 m, tipped in at the top; no highlights
    ctx.fillStyle = "#121214";
    for (const [x, rot] of [
      [174, 0.2],
      [338, -0.2],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(x, 168, 31, 44, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tongue hanging to 2.88 m, then the 1 m wide ":3" mouth (corners 3.3 m, bottoms 3.1 m) over it
    ctx.fillStyle = "#f19aa6";
    ctx.beginPath();
    ctx.moveTo(228, 226);
    ctx.lineTo(284, 226);
    ctx.bezierCurveTo(290, 270, 282, 296, 256, 298);
    ctx.bezierCurveTo(230, 296, 222, 270, 228, 226);
    ctx.fill();
    ctx.strokeStyle = "#121214";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(170, 204);
    ctx.bezierCurveTo(168, 244, 194, 254, 220, 244);
    ctx.quadraticCurveTo(246, 234, 256, 214);
    ctx.quadraticCurveTo(266, 234, 292, 244);
    ctx.bezierCurveTo(318, 254, 344, 244, 342, 204);
    ctx.stroke();
    // Red cheek slashes 0.74 m out at 2.73 m, 0.28 × 0.44 m, leaning in, running off the face's lower corners
    ctx.fillStyle = "#e5403f";
    for (const [x, d] of [
      [126, 1],
      [386, -1],
    ] as const) {
      ctx.save();
      ctx.translate(x, 322);
      ctx.rotate(d * -0.7);
      ctx.transform(1, 0, d * -0.3, 1, 0, 0);
      ctx.fillRect(-48, -22, 96, 44);
      ctx.restore();
    }
  } else {
    // Head 2.75 × 2.2 m centred 3.0 m up; patch polar 1.1..2.55 rad.
    // Eyes: 0.87 m wide × 0.67 m tall, centres 0.67 m either side at 2.77 m (y 240), the lashes just under the bangs.
    for (const [x, d] of [
      [126, -1],
      [386, 1],
    ] as const) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(x, 270, 86, 96, 0, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createLinearGradient(0, 184, 0, 364);
      g.addColorStop(0, "#0f2668");
      g.addColorStop(0.5, "#2a62cc");
      g.addColorStop(1, "#7fb6ff");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x - d * 8, 278, 64, 88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0d1a44";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = "#0d1a44";
      ctx.beginPath();
      ctx.ellipse(x - d * 8, 278, 26, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(x - d * 8 - 24, 238, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - d * 8 + 22, 320, 8, 0, Math.PI * 2);
      ctx.fill();
      // Heavy, nearly flat upper lash band over the top of the iris, two flicks at the outer corner; thin lower lid
      ctx.fillStyle = "#24181a";
      ctx.beginPath();
      ctx.moveTo(x - 92, 214);
      ctx.quadraticCurveTo(x, 164, x + 92, 210);
      ctx.lineTo(x + 92, 228);
      ctx.quadraticCurveTo(x, 182, x - 92, 232);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#24181a";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x + d * 86, 214);
      ctx.lineTo(x + d * 112, 196);
      ctx.moveTo(x + d * 78, 206);
      ctx.lineTo(x + d * 98, 180);
      ctx.stroke();
      ctx.strokeStyle = "rgba(120, 80, 80, 0.55)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 60, 360);
      ctx.quadraticCurveTo(x, 374, x + 60, 360);
      ctx.stroke();
    }
    // Big soft blush 0.85 m out at 2.45 m (y 351), the dot of a mouth at 2.25 m (y 431)
    for (const x of [96, 416]) {
      const g = ctx.createRadialGradient(x, 410, 4, x, 410, 100);
      g.addColorStop(0, "rgba(238, 120, 132, 0.65)");
      g.addColorStop(1, "rgba(238, 120, 132, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, 410, 100, 58, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#6e3f3a";
    ctx.beginPath();
    ctx.arc(256, 440, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, aniso);
};

/** 유스티아's sculpted hair: cream-pink with soft lighter and darker strand streaks running along the canvas height. */
export const makeHairTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(1024, 256);
  ctx.fillStyle = "#f1ddd3";
  ctx.fillRect(0, 0, 1024, 256);
  const r = rng(31);
  for (let i = 0; i < 260; i++) {
    const x = r() * 1024;
    const w = 2 + r() * 7;
    ctx.fillStyle =
      r() < 0.5
        ? `rgba(255, 246, 240, ${0.25 + r() * 0.35})`
        : `rgba(196, 160, 148, ${0.12 + r() * 0.22})`;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 12, 128, x + (r() - 0.5) * 8, 256);
    ctx.lineTo(x + w, 256);
    ctx.quadraticCurveTo(x + w + (r() - 0.5) * 12, 128, x + w, 0);
    ctx.fill();
  }
  return toTex(c, aniso);
};

/** Floor carpet: base colour with a faint woven speckle. */
export const makeCarpetTexture = (
  aniso: number,
  base: string,
  fleck: string,
  repeat: [number, number],
) => {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = fleck;
  const r = rng(7);
  for (let i = 0; i < 1400; i++) ctx.fillRect(r() * 256, r() * 256, 2, 2);
  return toTex(c, aniso, repeat);
};

/** Brick chimney goal for the gift-toss minigame. */
export const makeBrickTexture = (aniso: number) => {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = "#e9e1d6";
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const bh = 256 / rows;
  for (let row = 0; row < rows; row++) {
    for (let k = -1; k < 4; k++) {
      const x = k * 64 + (row % 2) * 32;
      ctx.fillStyle = ["#b3342c", "#a52c25", "#bf4134"][(row + k + 3) % 3];
      ctx.fillRect(x + 3, row * bh + 3, 58, bh - 6);
    }
  }
  return toTex(c, aniso, [2, 2]);
};
