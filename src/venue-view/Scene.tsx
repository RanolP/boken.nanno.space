import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { stageKey, stageOfArea, type AreaKind, type MapData } from "../maps/types";
import { DroneRig, RoadRig } from "./CameraRigs";
import { Building } from "./Building";
import { BuildingDetails } from "./BuildingDetails";
import { HallInterior } from "./HallInterior";
import { Booths, useLabelFont } from "./BoothFrame";
import { AREA_STYLE, BAKED, FLOOR, bakedDir, drawAreaLabel, floorDecals, floorLayout, markerOwners, type FloorCell } from "./bake.ts";
import { useTextureFile } from "./textures";
import { DebugProbe, debug } from "./DebugInspector";
import { inkOn } from "./contrast";
import { clickSlopPx, type MoveInput, type Pose, type ViewMode } from "./walk";

type Booth = MapData["booths"][number];
type Area = MapData["areas"][number];
type Marker = NonNullable<MapData["markers"]>[number];
/** Loaded plan image per public path; null until every one has loaded or failed, so each texture is drawn once. */
type Images = Map<string, HTMLImageElement>;

interface Props {
  data: MapData;
  booths: Booth[];
  selected: string | null;
  flyKey: number;
  view: ViewMode;
  input: MoveInput;
  /** Camera position on the floor, shared by both rigs (and the road-view minimap) so a view switch keeps the spot. */
  pose: RefObject<Pose | null>;
  onSelect: (code: string | null) => void;
}

interface AreasProps {
  data: MapData;
  images: Images | null;
  fontReady: boolean;
  onSelect: (code: string | null) => void;
}

interface AreaMeshProps {
  area: Area;
  m: number;
  markers: Marker[];
  images: Images | null;
  fontReady: boolean;
  onSelect: (code: string | null) => void;
}

interface FloorProps {
  data: MapData;
  visible: boolean;
}

export const Scene = ({ data, booths, selected, flyKey, view, input, pose, onSelect }: Props) => {
  const W = data.source.widthPx * data.metersPerPx;
  const D = data.source.heightPx * data.metersPerPx;
  // Keyed on data.markers itself: a fresh [] each render would reload every image.
  const urls = useMemo(() => [...new Set((data.markers ?? []).map((mk) => mk.icon))], [data.markers]);
  const images = usePlanImages(urls);
  const fontReady = useLabelFont();
  // For HallInterior's photo floor only (drone view's floor atlas is baked): redrawn once the images and font are in.
  const decals = useMemo(() => (images && fontReady ? floorDecals(data, (url) => images.get(url)) : []), [data, images, fontReady]);
  // User: "too blurry on mobile". Distance already degrades textures where it should, per pixel (mipmaps plus
  // anisotropic filtering), so the render resolution never drops below one device pixel per CSS pixel: PerformanceMonitor
  // trades it between that and MAX_DPR with the frame rate, in quarter steps so it does not resize on every small change.
  const [dpr, setDpr] = useState(MAX_DPR);
  const droneSeen = useRef(false);
  if (view !== "road") droneSeen.current = true;
  return (
    <Canvas
      className="canvas"
      dpr={dpr}
      camera={{ fov: 45, near: 0.5, far: 3000 }}
      aria-label="3D 지도 / 3D map"
      onPointerMissed={() => onSelect(null)}
      // Reading a program's info log waits for it to finish compiling; dev builds keep the check for its error messages.
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = import.meta.env.DEV;
      }}
    >
      <ShaderGate />
      <PerformanceMonitor
        factor={1}
        flipflops={4}
        onChange={({ factor }) => setDpr(Math.round((MIN_DPR + (MAX_DPR - MIN_DPR) * factor) * 4) / 4)}
        onFallback={() => setDpr(MIN_DPR)}
      />
      <color attach="background" args={["#eef1f5"]} />
      <ambientLight intensity={1.1} />
      <directionalLight position={[W / 2 + 80, 200, D / 2 + 60]} intensity={1.6} />
      {/*
        Drone only: road view's floor is HallInterior's, and a coplanar second plane z-fights it. The same decals
        (frame, hall labels, floor markings) are composited into that floor's own texture instead.
      */}
      {/* Built the first time drone view shows and kept after: its plan atlas (~50 MB) is never seen from road view. */}
      {droneSeen.current && <Floor data={data} visible={view !== "road"} />}
      <Building data={data} mode={view} />
      <BuildingDetails data={data} mode={view} />
      {view === "road" && <HallInterior data={data} decals={decals} />}
      <Areas data={data} images={images} fontReady={fontReady} onSelect={onSelect} />
      <Booths data={data} booths={booths} selected={selected} view={view} onSelect={onSelect} />
      {view === "road" && <DebugProbe />}
      {view === "drone" ? (
        <DroneRig data={data} flyKey={flyKey} selected={selected} input={input} pose={pose} />
      ) : (
        <RoadRig data={data} booths={booths} flyKey={flyKey} selected={selected} input={input} pose={pose} onSelect={onSelect} />
      )}
    </Canvas>
  );
};

/**
 * Draws each frame itself (a positive-priority useFrame turns off r3f's own render) and holds the last frame while
 * new shaders compile: when the scene holds a material it has not seen, compileAsync builds every program it needs in
 * parallel (KHR_parallel_shader_compile) and rendering resumes once all are ready, instead of the next render
 * compiling them one by one on the main thread. Booth atlases, baked textures and view switches add materials over
 * time, so each new batch goes through the same wait. Only where the browser compiles in parallel.
 */
const ShaderGate = () => {
  const seen = useMemo(() => new WeakSet<THREE.Material>(), []);
  const compiling = useRef(false);
  useFrame(({ gl, scene, camera }) => {
    // Without the extension (most Android GPUs, Firefox) compileAsync compiles serially, and up front for objects not
    // yet in view: plain rendering compiles less, later.
    if (!gl.extensions.has("KHR_parallel_shader_compile")) return gl.render(scene, camera);
    if (compiling.current) return;
    const fresh: THREE.Material[] = [];
    scene.traverse((o) => {
      const mat = (o as THREE.Mesh).material;
      if (mat) for (const x of Array.isArray(mat) ? mat : [mat]) if (!seen.has(x)) fresh.push(x);
    });
    if (fresh.length === 0) return gl.render(scene, camera);
    compiling.current = true;
    void gl.compileAsync(scene, camera).then(() => {
      for (const x of fresh) seen.add(x);
      compiling.current = false;
    });
  }, 1);
  return null;
};

/* ---------------------------------------------------------------- areas ---------------------------------------------------------------- */

/**
 * Raised areas (stage, seating, rooms): one mesh each, whose top samples one canvas where the fill, the plan images
 * on it and its label were composited in 2D. Areas with height 0 are drawn into the floor instead (see Floor).
 */
const Areas = ({ data, images, fontReady, onSelect }: AreasProps) => {
  const m = data.metersPerPx;
  // Per area, the markers on it; memoised so each area's texture is drawn once, not on every Scene render.
  const onArea = useMemo(() => {
    const owner = markerOwners(data);
    return data.areas.map((_, i) => (data.markers ?? []).filter((_, j) => owner[j] === i));
  }, [data]);
  return (
    <>
      {data.areas.map((a, i) =>
        AREA_STYLE[a.kind].h > 0 ? (
          <AreaMesh
            key={a.id}
            area={a}
            m={m}
            markers={onArea[i]}
            images={images}
            fontReady={fontReady}
            onSelect={onSelect}
          />
        ) : null,
      )}
    </>
  );
};

const AreaMesh = ({ area: a, m, markers, images, fontReady, onSelect }: AreaMeshProps) => {
  const s = AREA_STYLE[a.kind];
  const fill = a.color ?? s.color;
  const geom = useMemo(() => {
    if (!a.polygon) return new THREE.BoxGeometry(a.w * m, s.h, a.h * m);
    // Shape drawn in XY with y = -py so the -90deg X rotation lands each point at world z = +py (no mirroring)
    // and the extrusion depth points up.
    const shape = new THREE.Shape(a.polygon.map(([x, y]) => new THREE.Vector2(x * m, -y * m)));
    return new THREE.ExtrudeGeometry(shape, { depth: s.h, bevelEnabled: false });
  }, [a, m, s.h]);
  useEffect(() => () => geom.dispose(), [geom]);

  const gl = useThree((st) => st.gl);
  const tex = useMemo(() => {
    const canvas = areaCanvas(a, m, fill, markers, images, fontReady);
    if (!canvas) return null;
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = gl.capabilities.getMaxAnisotropy();
    if (a.polygon) {
      // Extrude caps carry their shape coordinates as uv: u = x*m, v = -y*m. Map them onto the bbox canvas
      // (flipY: v = 1 is the canvas top, plan y = a.y).
      const w = a.w * m;
      const d = a.h * m;
      t.repeat.set(1 / w, 1 / d);
      t.offset.set((-a.x * m) / w, 1 + (a.y * m) / d);
    }
    return t;
  }, [a, fill, markers, images, fontReady, m, gl]);
  useEffect(() => () => tex?.dispose(), [tex]);

  const mats = useMemo(() => {
    // Top: unlit and untone-mapped so the plan view shows the plan's exact colours, as the booth tops do.
    const top = tex ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshBasicMaterial({ color: fill, toneMapped: false });
    const side = new THREE.MeshStandardMaterial({ color: fill });
    // BoxGeometry groups: +x, -x, +y (top), -y, +z, -z. ExtrudeGeometry groups: caps, sides.
    return { top, side, list: a.polygon ? [top, side] : [side, side, top, side, side, side] };
  }, [tex, fill, a.polygon]);
  useEffect(
    () => () => {
      mats.top.dispose();
      mats.side.dispose();
    },
    [mats],
  );

  const tag = debug({ what: `${AREA_KO[a.kind]} "${a.label}"`, source: "배치도", ref: `areas[id=${a.id}]`, component: "Scene.tsx (AreaMesh)", note: `height ${s.h} m from AREA_STYLE (임의)` });
  // User: a click on the RED/BLUE STAGE opens its official timetable, the way a booth click opens the booth card.
  const stage = stageOfArea(a);
  const click = stage
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          // A drag (orbit or look-around) that ends on the stage is not a pick.
          if (e.delta > clickSlopPx()) return;
          onSelect(stageKey(stage));
        },
      }
    : {};
  return a.polygon ? (
    <mesh geometry={geom} rotation-x={-Math.PI / 2} material={mats.list} {...tag} {...click} />
  ) : (
    <mesh geometry={geom} position={[(a.x + a.w / 2) * m, s.h / 2, (a.y + a.h / 2) * m]} material={mats.list} {...tag} {...click} />
  );
};

const AREA_KO: Record<AreaKind, string> = {
  stage: "무대",
  seating: "좌석",
  facility: "편의시설",
  "photo-zone": "포토존",
  "hall-label": "홀 라벨",
  "floor-marking": "바닥 표시",
};

/** Longest canvas side for an area top, in texels. */
const AREA_TEX_MAX = 2048;

/** The area top: fill, then the plan images on it, then its label; null when there is nothing but the fill. */
const areaCanvas = (a: Area, m: number, fill: string, markers: Marker[], images: Images | null, fontReady: boolean) => {
  const withImages = images ? markers.filter((mk) => images.has(mk.icon)) : [];
  const withLabel = a.label !== "" && fontReady;
  if (withImages.length === 0 && !withLabel) return null;
  // Texels per source px; at most 1, since the plan images are no sharper than the plan.
  const k = Math.min(1, AREA_TEX_MAX / Math.max(a.w, a.h));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.ceil(a.w * k), height: Math.ceil(a.h * k) });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const mk of withImages) ctx.drawImage(images!.get(mk.icon)!, (mk.x - a.x) * k, (mk.y - a.y) * k, mk.w * k, mk.h * k);
  if (withLabel) drawAreaLabel(ctx, a, a.kind === "hall-label" ? inkOn(FLOOR, ["flat"]) : inkOn(fill), (a.w / 2) * k, (a.h / 2) * k, k, m);
  return canvas;
};

/* ---------------------------------------------------------------- floor ---------------------------------------------------------------- */

/**
 * The drone-view floor as one mesh, laid out by bake.ts floorLayout: plain cells are paper white, and cells under a
 * decal sample the floor atlas `npm run bake` drew (white and every decal over the cell, composited in 2D). Cells
 * never overlap, so nothing is stacked on the floor. Until the atlas loads, marked cells are plain white too.
 */
const Floor = ({ data, visible }: FloorProps) => {
  const gl = useThree((st) => st.gl);
  // Layout only: the decals' images are drawn by the bake, so none are needed here.
  const layout = useMemo(() => floorLayout(data, floorDecals(data, () => undefined)), [data]);
  const atlas = useTextureFile(layout.pack ? bakedDir(data.id) + BAKED.floor : null, { anisotropy: gl.capabilities.getMaxAnisotropy() });
  // A stale bake (map edited, `npm run bake` not rerun) would put every cell on the wrong texels: keep them white instead.
  const img = atlas?.image as { width: number; height: number } | undefined;
  const tex = atlas && img && img.width === layout.pack?.width && img.height === layout.pack.height ? atlas : null;
  if (atlas && !tex) console.warn(`stale ${BAKED.floor} for map "${data.id}": run \`npm run bake\``);
  const built = useMemo(() => floorMesh(data.metersPerPx, layout, tex), [data, layout, tex]);
  useEffect(
    () => () => {
      built.geom.dispose();
      built.mats.forEach((mt) => mt.dispose());
    },
    [built],
  );
  return <mesh geometry={built.geom} material={built.mats} visible={visible} {...debug({ what: "바닥 (드론용)", source: "배치도", ref: "plan decals", component: "Scene.tsx (Floor)" })} />;
};

const floorMesh = (m: number, { plain, marked, cellUv }: ReturnType<typeof floorLayout>, tex: THREE.Texture | null) => {
  // World quads at y = 0 facing up; plain cells first (group 0), then marked cells (group 1) with their atlas uv.
  const pos: number[] = [];
  const uvs: number[] = [];
  const quad = (c: FloorCell, uv: [number, number, number, number]) => {
    const [u0, v0, u1, v1] = uv;
    const [x0, z0, x1, z1] = [c.x0 * m, c.y0 * m, c.x1 * m, c.y1 * m];
    // Counter-clockwise seen from above (+y): (x0,z1) -> (x1,z1) -> (x1,z0), then (x0,z1) -> (x1,z0) -> (x0,z0).
    pos.push(x0, 0, z1, x1, 0, z1, x1, 0, z0, x0, 0, z1, x1, 0, z0, x0, 0, z0);
    uvs.push(u0, v1, u1, v1, u1, v0, u0, v1, u1, v0, u0, v0);
  };
  plain.forEach((c) => quad(c, [0, 0, 0, 0]));
  marked.forEach((c, i) => quad(c, cellUv(i)));
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.addGroup(0, plain.length * 6, 0);
  geom.addGroup(plain.length * 6, marked.length * 6, 1);
  geom.computeBoundingSphere();
  // Unlit: a flat floor gets uniform light anyway, and lit+tone-mapped white came out #cecece instead of the plan's paper white.
  const mats = [
    new THREE.MeshBasicMaterial({ color: FLOOR, toneMapped: false }),
    tex ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshBasicMaterial({ color: FLOOR, toneMapped: false }),
  ];
  return { geom, mats };
};

/* ---------------------------------------------------------------- loading -------------------------------------------------------------- */

/** Every plan image, resolved once all have loaded or failed (a failed one is left out and logged). */
const usePlanImages = (urls: string[]) => {
  const [images, setImages] = useState<Images | null>(null);
  useEffect(() => {
    let live = true;
    setImages(null);
    Promise.allSettled(
      urls.map(async (url) => {
        const img = new Image();
        img.src = url;
        try {
          await img.decode();
        } catch (err) {
          console.warn(`map marker failed to load: ${url}`, err);
          throw err;
        }
        return [url, img] as const;
      }),
    ).then((rs) => {
      if (live) setImages(new Map(rs.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))));
    });
    return () => {
      live = false;
    };
  }, [urls]);
  return images;
};


/* ---------------------------------------------------------------- style ---------------------------------------------------------------- */

/** Render resolution range, device pixels per CSS pixel: past 2x the extra sharpness is hard to see but its fill cost on a 3x phone is not. */
const MAX_DPR = Math.min(window.devicePixelRatio || 1, 2);
const MIN_DPR = Math.min(MAX_DPR, 1);

/** Opening pose: 3 m inside Hall 1's lobby entrance, facing into the hall (-z). Null without CAD structure. */
export const startPose = (data: MapData): Pose | null => {
  const s = data.structure;
  const hall1 = s?.halls?.find((h) => h.id === "hall1");
  if (!s || !hall1) return null;
  const xs = hall1.polygon.map((p) => p[0]);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const door = s.openings.find((o) => o.kind === "entrance" && o.side === "lobby" && (o.a[0] + o.b[0]) / 2 > x0 && (o.a[0] + o.b[0]) / 2 < x1);
  if (!door) return null;
  const m = data.metersPerPx;
  return { x: ((door.a[0] + door.b[0]) / 2) * m, z: ((door.a[1] + door.b[1]) / 2) * m - 3, yaw: 0 };
};
