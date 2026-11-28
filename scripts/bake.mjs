// Run: npm run bake (also runs before `npm run dev` and `npm run build`).
// Draws each map's load-time canvases once, offline, into public/maps/<id>/baked/ (gitignored): the road-view wall
// faces, the drone-view floor atlas and the booth logo sheet. The app loads these files instead of drawing them on
// the main thread. The wall and floor are GPU-compressed KTX2 (Basis Universal), so they also take a quarter to an
// eighth of the GPU memory of RGBA. A map whose inputs (its data, images, the font and the bake code) hash the same as last time is skipped.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { encodeToKTX2 } from "ktx2-encoder";
import { BAKED, FONT, LOGO_MAX_PX, bakedDir, drawAtlas, drawWallBakes, floorDecals, floorLayout, fontUrl, packLogos } from "../src/venue-view/bake.ts";

const root = new URL("../", import.meta.url);
const pub = (p) => new URL(`public${p}`, root);
const makeCanvas = (w, h) => createCanvas(w, h);
const force = process.argv.includes("--force");

const CODE = ["src/venue-view/bake.ts", "src/venue-view/contrast.ts", "scripts/bake.mjs", "node_modules/@napi-rs/canvas/package.json", "node_modules/ktx2-encoder/package.json"];
GlobalFonts.register(readFileSync(pub(fontUrl)), FONT);

/**
 * Mipmapped sRGB KTX2 of a canvas, Y-flipped so it maps like the flipped-on-upload image it replaces (compressed
 * textures cannot flip on upload). Level 0 is resampled up to whole 4x4 blocks: desktop BC formats need that.
 * UASTC for noisy surfaces (ETC1S blocks them up), ETC1S for flat plan art.
 */
const ktx2 = async (canvas, uastc) => {
  const [w, h] = [Math.ceil(canvas.width / 4) * 4, Math.ceil(canvas.height / 4) * 4];
  let src = canvas;
  if (w !== canvas.width || h !== canvas.height) {
    src = createCanvas(w, h);
    src.getContext("2d").drawImage(canvas, 0, 0, w, h);
  }
  const data = new Uint8Array(src.getContext("2d").getImageData(0, 0, w, h).data.buffer);
  const options = uastc ? { isUASTC: true, needSupercompression: true, enableRDO: true, rdoQualityLevel: 1 } : { isUASTC: false, qualityLevel: 255 };
  // The encoder logs every slice to stdout.
  const log = console.log;
  console.log = () => {};
  try {
    const out = await encodeToKTX2(new Uint8Array(1), { ...options, isYFlip: true, generateMipmap: true, isKTX2File: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true, imageDecoder: async () => ({ width: w, height: h, data }) });
    return { out, w, h };
  } finally {
    console.log = log;
  }
};

for (const id of readdirSync(new URL("src/maps/", root), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
  const dir = new URL(`src/maps/${id}/`, root);
  if (!existsSync(new URL("map.json", dir))) continue;
  const structureUrl = new URL("structure.json", dir);
  const data = JSON.parse(readFileSync(new URL("map.json", dir), "utf8"));
  if (existsSync(structureUrl)) data.structure = JSON.parse(readFileSync(structureUrl, "utf8"));
  const icons = [...new Set((data.markers ?? []).map((mk) => mk.icon))];
  const logoBooths = data.booths.filter((b) => b.logo);

  const out = pub(bakedDir(id));
  const hash = createHash("sha256");
  for (const f of [...CODE, `src/maps/${id}/map.json`, `src/maps/${id}/structure.json`]) if (existsSync(new URL(f, root))) hash.update(f).update(readFileSync(new URL(f, root)));
  for (const p of [fontUrl, ...icons, ...logoBooths.map((b) => b.logo)]) hash.update(p).update(readFileSync(pub(p)));
  const digest = hash.digest("hex");
  const stamp = new URL(".hash", out);
  if (!force && existsSync(stamp) && readFileSync(stamp, "utf8") === digest) {
    console.log(`bake ${id}: up to date`);
    continue;
  }
  const t0 = performance.now();
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const write = (name, canvas, quality) => {
    const buf = canvas.encodeSync("webp", quality);
    writeFileSync(new URL(name, out), buf);
    return `${name} ${canvas.width}x${canvas.height} ${(buf.length / 1024).toFixed(0)} KB`;
  };
  const writeKtx2 = async (name, canvas, uastc) => {
    const { out: buf, w, h } = await ktx2(canvas, uastc);
    writeFileSync(new URL(name, out), buf);
    return `${name} ${w}x${h} ${uastc ? "UASTC" : "ETC1S"} ${(buf.length / 1024).toFixed(0)} KB`;
  };
  const report = [];

  if (data.structure) {
    const walls = drawWallBakes(makeCanvas, data.structure, data.metersPerPx);
    if (walls) report.push(await writeKtx2(BAKED.wall, walls.wall, false), await writeKtx2(BAKED.wallCorner, walls.wallCorner, false));
  }

  const images = new Map(await Promise.all(icons.map(async (p) => [p, await loadImage(readFileSync(pub(p)))])));
  const floor = floorLayout(data, floorDecals(data, (url) => images.get(url)));
  if (floor.pack) report.push(await writeKtx2(BAKED.floor, drawAtlas(makeCanvas, floor.pack), false));

  if (logoBooths.length) {
    const logos = await Promise.all(
      logoBooths.map(async (b) => {
        const img = await loadImage(readFileSync(pub(b.logo)));
        const k = Math.min(1, LOGO_MAX_PX / Math.max(img.width, img.height));
        return { code: b.code, img, aspect: img.width / img.height, w: Math.max(1, Math.round(img.width * k)), h: Math.max(1, Math.round(img.height * k)) };
      }),
    );
    const sheet = packLogos(logos);
    const canvas = createCanvas(sheet.width, sheet.height);
    const ctx = canvas.getContext("2d");
    for (const l of logos) ctx.drawImage(l.img, ...sheet.rects[l.code]);
    report.push(write(BAKED.logos, canvas, 92));
    const rects = Object.fromEntries(logos.map((l) => [l.code, { rect: sheet.rects[l.code], aspect: l.aspect }]));
    writeFileSync(new URL(BAKED.logoRects, out), JSON.stringify({ width: sheet.width, height: sheet.height, logos: rects }));
  }

  writeFileSync(stamp, digest);
  console.log(`bake ${id}: ${(performance.now() - t0).toFixed(0)} ms\n  ${report.join("\n  ")}`);
}
