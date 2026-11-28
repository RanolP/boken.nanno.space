// Run: npm run bake (also runs before `npm run dev` and `npm run build`).
// Draws each map's load-time canvases once, offline, into public/maps/<id>/baked/ (gitignored): the road-view wall
// faces, the drone-view floor atlas and the booth logo sheet. The app loads these files instead of drawing them on
// the main thread. A map whose inputs (its data, images, the font and the bake code) hash the same as last time is skipped.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { BAKED, FONT, LOGO_MAX_PX, bakedDir, drawAtlas, drawWallBakes, floorDecals, floorLayout, fontUrl, packLogos } from "../src/venue-view/bake.ts";

const root = new URL("../", import.meta.url);
const pub = (p) => new URL(`public${p}`, root);
const makeCanvas = (w, h) => createCanvas(w, h);
const force = process.argv.includes("--force");

const CODE = ["src/venue-view/bake.ts", "src/venue-view/contrast.ts", "scripts/bake.mjs", "node_modules/@napi-rs/canvas/package.json"];
GlobalFonts.register(readFileSync(pub(fontUrl)), FONT);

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
  const report = [];

  if (data.structure) {
    const walls = drawWallBakes(makeCanvas, data.structure, data.metersPerPx);
    if (walls) report.push(write(BAKED.wall, walls.wall, 90), write(BAKED.wallCorner, walls.wallCorner, 90));
  }

  const images = new Map(await Promise.all(icons.map(async (p) => [p, await loadImage(readFileSync(pub(p)))])));
  const floor = floorLayout(data, floorDecals(data, (url) => images.get(url)));
  if (floor.pack) report.push(write(BAKED.floor, drawAtlas(makeCanvas, floor.pack), 92));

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
