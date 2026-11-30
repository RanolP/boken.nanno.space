import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { MapData } from "../maps/types";
import { clickSlopPx } from "./walk";
import { A33_PC_TIER_XS } from "./a33Layout";
import {
  makeArtPanelTexture,
  makeBrandBoxTexture,
  makeBrickTexture,
  makeCarGrilleTexture,
  makeChainLinkTexture,
  makeChalkboardMapTexture,
  makeCheckerFloorTexture,
  makeCinemaPosterBoxTexture,
  makeDemoCenterPosterTexture,
  makeDemoDiagonalTexture,
  makeDishCabinetTexture,
  makeDominionBannerTexture,
  makeGarageTileFloorTexture,
  makeHoshiBackdropTexture,
  makeHoshiCounterTexture,
  makeHoshiMarqueeTexture,
  makeIchigoPaintingTexture,
  makeKissatenWoodTexture,
  makeMinatoBackdropTexture,
  makeMinatoReturnTexture,
  makeOakFloorTexture,
  makePedestalEmblemTexture,
  makePigeonholeTexture,
  makeQrBoardTexture,
  makeScheduleBoardTexture,
  makeSeiranPinboardTexture,
  makeSkylineBannerTexture,
  makeStandeeTexture,
  makeStarDeskTexture,
  makeStreetFloorTexture,
  makeTicketKvTexture,
  makeTicketPlacardTexture,
  makeTokyoStageTexture,
  makeWhiteLogoPanelTexture,
  makeWhiteSidingTexture,
  makeZoneSignTexture,
  useA33Assets,
  type A33CharId,
} from "./a33Textures";
import { debug } from "./DebugInspector";

type Booth = MapData["booths"][number];

const TAG = (what: string, detail?: string, note = "@Asora_KR AGF 2026 부스 조감도·클랜별 테마 공간·공식 특설 페이지 기반") =>
  debug({
    what,
    source: "임의",
    ref: detail ? `booth A33 (${detail})` : "booth A33",
    component: "A33Booth.tsx",
    note,
  });

type InstItem = {
  pos: [number, number, number];
  scale: [number, number, number];
  rot?: [number, number, number];
};

const InstancedMeshes = ({
  items,
  geometry,
  material,
  tag,
}: {
  items: InstItem[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  tag: ReturnType<typeof debug>;
}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    items.forEach((it, i) => {
      p.set(it.pos[0], it.pos[1], it.pos[2]);
      s.set(it.scale[0], it.scale[1], it.scale[2]);
      if (it.rot) {
        e.set(it.rot[0], it.rot[1], it.rot[2]);
        q.setFromEuler(e);
      } else {
        q.identity();
      }
      mat.compose(p, q, s);
      m.setMatrixAt(i, mat);
    });
    m.count = items.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items, geometry, material]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]} geometry={geometry} material={material} frustumCulled={false} {...tag} />;
};

/** 5-pointed extruded golden star geometry for THE HOSHI Official Store valance beam. */
const makeStarGeometry = (outerR = 0.28, innerR = 0.125, depth = 0.08) => {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  g.center();
  return g;
};

/** Triangular gable pediment geometry for Seiran Association white wooden garage (width = 5.4 m, rise = 1.35 m). */
const makeGableGeometry = (w: number, h: number, depth: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
};

/** Curved catenary fabric swag drape geometry hanging between fence posts (clan1.jpg & birdseye.jpg). */
const makeSwagGeometry = (span = 1.15, sag = 0.28, thickness = 0.055) => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = (t - 0.5) * span;
    const y = -Math.sin(t * Math.PI) * sag;
    const z = Math.sin(t * Math.PI) * 0.03;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 16, thickness, 8, false);
};

/** Curved stainless steel pool ladder handrail arch (clan1.jpg right). */
const makeLadderRailGeometry = () => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.32, 0.28),
    new THREE.Vector3(0, 0.34, 0.24),
    new THREE.Vector3(0, 0.54, 0.06),
    new THREE.Vector3(0, 0.52, -0.18),
    new THREE.Vector3(0, 0.34, -0.32),
    new THREE.Vector3(0, 0.0, -0.34),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.024, 8, false);
};

/** Animated GLSL pool water material: refracted underwater tiles, dancing caustics, Fresnel sky reflection & ripples. */
const makePoolWaterMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(p.x * 9.0 + uTime * 1.9) * cos(p.y * 7.5 - uTime * 1.4);
        float w2 = sin((p.x * 14.0 - p.y * 11.0) + uTime * 2.5) * 0.5;
        vWave = (w1 + w2) * 0.014;
        p.z += vWave;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWave;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      // Smooth cellular caustic field
      float caustic(vec2 uv, float t) {
        vec2 i = floor(uv);
        vec2 f = fract(uv);
        float minD = 1.0;
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            vec2 nb = vec2(float(x), float(y));
            vec2 pt = vec2(hash(i + nb), hash(i + nb + vec2(17.3, 9.1)));
            pt = 0.5 + 0.42 * sin(t + 6.2831 * pt);
            float d = length(nb + pt - f);
            minD = min(minD, d);
          }
        }
        return pow(clamp(minD, 0.0, 1.0), 2.3);
      }

      void main() {
        vec2 uv = vUv;
        // Analytical ripple normal perturbation
        float gx = cos(uv.x * 26.0 + uTime * 2.0) * 0.06 + cos((uv.x * 38.0 - uv.y * 30.0) + uTime * 2.6) * 0.035;
        float gy = sin(uv.y * 22.0 - uTime * 1.6) * 0.06 - sin((uv.x * 30.0 + uv.y * 34.0) - uTime * 2.1) * 0.035;
        vec3 N = normalize(vec3(gx * 1.8, 1.0, gy * 1.8));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(vec3(0.45, 0.85, 0.35));

        // Refracted submerged pool mosaic tile grid
        vec2 tileUv = (uv + vec2(gx, gy) * 0.22) * vec2(16.0, 13.0);
        vec2 tf = fract(tileUv);
        float grout = smoothstep(0.05, 0.11, tf.x) * smoothstep(0.05, 0.11, tf.y)
                    * smoothstep(0.05, 0.11, 1.0 - tf.x) * smoothstep(0.05, 0.11, 1.0 - tf.y);
        vec3 tileBase = mix(vec3(0.48, 0.78, 0.94), vec3(0.18, 0.56, 0.84), grout);

        // Two counter-drifting caustic layers
        float c1 = caustic(uv * vec2(9.0, 7.5) + vec2(uTime * 0.18, -uTime * 0.12), uTime * 1.35);
        float c2 = caustic(uv * vec2(12.0, 10.0) + vec2(-uTime * 0.14, uTime * 0.16), uTime * 1.1 + 2.1);
        float caust = clamp((c1 + c2) * 1.45, 0.0, 1.0);

        // Edge depth shading & inner underwater LED cove rim glow
        float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
        float depthShade = smoothstep(0.0, 0.16, edge);
        float rimGlow = (1.0 - smoothstep(0.0, 0.055, edge)) * 0.42;

        // Water body color + bright sunlit caustics
        vec3 deepCol = vec3(0.11, 0.43, 0.72);
        vec3 shallowCol = mix(deepCol, tileBase, 0.55 + 0.35 * depthShade);
        vec3 col = shallowCol + vec3(0.36, 0.62, 0.76) * caust * 0.75 + vec3(0.55, 0.85, 1.0) * rimGlow;

        // Fresnel sky reflection & crisp specular sun sparkle
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 skyRefl = vec3(0.76, 0.90, 0.99);
        col = mix(col, skyRefl, clamp(fresnel * 0.55, 0.0, 0.55));

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        col += vec3(1.0, 0.99, 0.95) * spec * 0.85;

        // Subtle waterline sparkle highlight on wave crests
        col += vec3(0.18, 0.32, 0.42) * max(vWave * 18.0, 0.0);

        gl_FragColor = vec4(col, 0.92);
      }
    `,
    transparent: true,
  });

/** Full draped & pleated 3D cloth valance swag anchored flush to the top beam (y=0) with concentric catenary folds. */
const makeTheaterSwagGeometry = (span = 2.05, drop = 0.68, pleats = 5.5) => {
  const segU = 44;
  const segV = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = top wood valance beam, 1 = bottom scalloped hem
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0..1 across span
      const arch = Math.sin(Math.PI * u);
      const x = (u - 0.5) * span;
      // Top edge stays flush at y=0; cloth hangs down along a realistic weighted catenary
      const localDrop = drop * Math.pow(arch, 0.82) + 0.08 * (1 - arch);
      const y = -v * localDrop;
      // Concentric gravity-draped horizontal/catenary pleat ripples carved into Z depth
      const pleatRipple = Math.sin(v * Math.PI * pleats);
      const bellyOut = 0.04 + 0.13 * Math.pow(arch, 0.7) * Math.sin(v * Math.PI * 0.85);
      const cornerGather = 0.055 * Math.pow(1 - arch, 2.2) * (0.2 + 0.8 * v);
      const z = bellyOut + cornerGather + pleatRipple * (0.036 * (0.28 + 0.72 * arch));
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
};

/** Physics-shaped tied-back 3D theater curtain: wide pleated top sweep -> cinched diagonal waist -> heavy gravity flare to floor. */
const makeTiedCurtainGeometry = (
  topWidth = 1.92,
  height = 4.16,
  tieV = 0.58,
  pleats = 6.5,
  waistWidth = 0.54,
  hemWidth = 0.84,
  pleatScale = 1.0,
) => {
  const segU = 52;
  const segV = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = top header rod, 1 = floor hem
    const y = height * (0.5 - v);

    // Outer edge stays pinned near x=0; inner edge sweeps gracefully inward to tie-back waist, then flares softly to floor
    let width: number;
    let xStart = 0;
    if (v <= tieV) {
      const t = v / tieV;
      width = waistWidth + (topWidth - waistWidth) * Math.pow(1 - t, 1.55);
      xStart = 0.03 * Math.sin(t * Math.PI);
    } else {
      const t = (v - tieV) / (1 - tieV);
      width = waistWidth + (hemWidth - waistWidth) * Math.pow(t, 0.78);
      xStart = 0.02 * (1 - t);
    }

    const pinchDist = (v - tieV) / 0.048;
    const pinch = Math.exp(-pinchDist * pinchDist);
    const waistProximity = Math.exp(-Math.pow((v - tieV) / 0.32, 2));
    const pleatAmp = (0.055 + 0.032 * waistProximity) * (1 - 0.35 * pinch) * pleatScale;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const x = xStart + u * width;
      const fold = Math.sin(u * Math.PI * 2 * pleats + 0.4);
      const bow = Math.sin(u * Math.PI) * (0.065 + 0.055 * waistProximity) * pleatScale;
      const z = 0.04 + bow + fold * pleatAmp - pinch * 0.035 * Math.sin(u * Math.PI) * pleatScale;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
};

/** Curved diagonal fabric tie-back sash hugging the cinched waist of a tied-back theater curtain. */
const makeTieSashGeometry = (waistWidth = 0.58) => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.14, 0.02),
    new THREE.Vector3(waistWidth * 0.25, 0.06, 0.2),
    new THREE.Vector3(waistWidth * 0.68, -0.04, 0.22),
    new THREE.Vector3(waistWidth + 0.04, -0.1, 0.12),
    new THREE.Vector3(waistWidth * 0.85, -0.1, -0.02),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.068, 10, false);
};

/** Classic wall-mounted black coach lantern with warm glowing filament bulb. */
const CoachLantern = ({
  pos,
  geos,
  darkMetal,
  warmGlow,
}: {
  pos: [number, number, number];
  geos: { box: THREE.BoxGeometry; cyl8: THREE.CylinderGeometry; sphere: THREE.SphereGeometry };
  darkMetal: THREE.Material;
  warmGlow: THREE.Material;
}) => (
  <group position={pos}>
    <mesh position={[0, 0.12, 0]} geometry={geos.box} material={darkMetal} scale={[0.09, 0.05, 0.14]} />
    <mesh position={[0, 0.04, 0]} geometry={geos.cyl8} material={darkMetal} scale={[0.09, 0.05, 0.09]} />
    <mesh position={[0, -0.07, 0]} geometry={geos.cyl8} material={warmGlow} scale={[0.068, 0.16, 0.068]} />
    <mesh position={[0, -0.17, 0]} geometry={geos.cyl8} material={darkMetal} scale={[0.075, 0.04, 0.075]} />
  </group>
);

/** Vintage warm cream-shaded table lamp sitting on reception counters (view-1, view-5, clan4). */
const TableLamp = ({
  pos,
  geos,
  brass,
  lampShade,
}: {
  pos: [number, number, number];
  geos: { cyl8: THREE.CylinderGeometry; cone: THREE.ConeGeometry };
  brass: THREE.Material;
  lampShade: THREE.Material;
}) => (
  <group position={pos}>
    <mesh position={[0, 0.02, 0]} geometry={geos.cyl8} material={brass} scale={[0.09, 0.04, 0.09]} />
    <mesh position={[0, 0.17, 0]} geometry={geos.cyl8} material={brass} scale={[0.02, 0.28, 0.02]} />
    <mesh position={[0, 0.34, 0]} geometry={geos.cone} material={lampShade} scale={[0.17, 0.2, 0.17]} />
  </group>
);

interface A33BoothProps {
  booth: Booth;
  m: number;
  fontReady: boolean;
  onSelect: (code: string) => void;
}

export const A33Booth = ({ booth, m, fontReady, onSelect }: A33BoothProps) => {
  const gl = useThree((s) => s.gl);
  const aniso = gl.capabilities.getMaxAnisotropy();
  const assets = useA33Assets();

  const cx = (booth.x + booth.w / 2) * m;
  const cz = (booth.y + booth.h / 2) * m;

  const geos = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const plane = new THREE.PlaneGeometry(1, 1);
    const cyl8 = new THREE.CylinderGeometry(1, 1, 1, 8);
    const cyl16 = new THREE.CylinderGeometry(1, 1, 1, 16);
    const cone = new THREE.ConeGeometry(1, 1, 12);
    const sphere = new THREE.SphereGeometry(1, 12, 10);
    const star = makeStarGeometry(0.28, 0.125, 0.08);
    const gable = makeGableGeometry(5.5, 1.35, 0.22);
    const umbrella = new THREE.ConeGeometry(1.38, 0.56, 12, 1, true);
    const waterPlane = new THREE.PlaneGeometry(1, 1, 24, 20);
    const torus = new THREE.TorusGeometry(0.36, 0.13, 12, 24);
    const swag = makeSwagGeometry(1.18, 0.24, 0.048);
    const theaterSwag = makeTheaterSwagGeometry(1.94, 0.72, 5.5);
    const tiedCurtainOuter = makeTiedCurtainGeometry(1.88, 4.16, 0.58, 6.5, 0.56, 0.86, 1.0);
    const tiedCurtainInner = makeTiedCurtainGeometry(1.62, 4.14, 0.55, 5.5, 1.08, 1.18, 0.48);
    const tieSash = makeTieSashGeometry(0.6);
    const ladderRail = makeLadderRailGeometry();
    return {
      box,
      plane,
      cyl8,
      cyl16,
      cone,
      sphere,
      star,
      gable,
      umbrella,
      waterPlane,
      torus,
      swag,
      theaterSwag,
      tiedCurtainOuter,
      tiedCurtainInner,
      tieSash,
      ladderRail,
    };
  }, []);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );

  const res = useMemo(() => {
    const textures: THREE.Texture[] = [];
    const mats: THREE.Material[] = [];
    const regT = <T extends THREE.Texture>(t: T) => (textures.push(t), t);
    const regM = <T extends THREE.Material>(mat: T) => (mats.push(mat), mat);

    const std = (opts: THREE.MeshStandardMaterialParameters) => regM(new THREE.MeshStandardMaterial(opts));
    const basic = (opts: THREE.MeshBasicMaterialParameters) => regM(new THREE.MeshBasicMaterial(opts));

    // Base architectural materials
    const darkCarpet = std({ color: "#2d3036", roughness: 0.92 });
    const lightConcrete = std({ color: "#e5e8ec", roughness: 0.78 });
    const concreteWall = std({ color: "#cfd5dc", roughness: 0.85 });
    const creamWall = std({ color: "#d8c8aa", roughness: 0.86 });
    const warmWhiteWall = std({ color: "#f1efe8", roughness: 0.82 });
    const dustyBlueWall = std({ color: "#9eb0c4", roughness: 0.85 });
    const darkWalnut = std({ color: "#4d3c30", roughness: 0.72 });
    const medWalnut = std({ color: "#6a5442", roughness: 0.72 });
    const lightOak = std({ color: "#bfa384", roughness: 0.74 });
    const stageCharcoal = std({ color: "#2a2d33", roughness: 0.76 });
    const pillarSlate = std({ color: "#454952", roughness: 0.68 });
    const riserBrown = std({ color: "#5c4f44", roughness: 0.8 });
    const railTaupe = std({ color: "#807a72", roughness: 0.68 });
    const darkMetal = std({ color: "#22252b", roughness: 0.45, metalness: 0.35 });
    const chrome = std({ color: "#cfd6df", roughness: 0.25, metalness: 0.7 });
    const brass = std({ color: "#c9a554", roughness: 0.35, metalness: 0.6 });
    const goldStar = std({ color: "#f4cf58", roughness: 0.32, metalness: 0.35, emissive: "#5c4308", emissiveIntensity: 0.2 });
    const hoshiBlue = std({ color: "#5878ba", roughness: 0.78, side: THREE.DoubleSide });
    const hoshiCurtain = std({ color: "#6584c4", roughness: 0.86, side: THREE.DoubleSide });
    const hoshiSheer = std({ color: "#eef1f7", roughness: 0.9, side: THREE.DoubleSide });
    const whiteTrim = std({ color: "#f3f4f7", roughness: 0.65, side: THREE.DoubleSide });
    const bushGreen = std({ color: "#3d5e35", roughness: 0.9 });
    const sofaGreen = std({ color: "#4b6b58", roughness: 0.88 });
    const sofaBurgundy = std({ color: "#6b312c", roughness: 0.82 });
    const stoolTan = std({ color: "#b87758", roughness: 0.72 });
    const poolWater = regM(makePoolWaterMaterial());
    const poolTileWall = std({ color: "#6fb6e6", roughness: 0.35 });
    const poolLedGlow = basic({ color: "#bfe9ff", toneMapped: false });
    const loungerFrame = std({ color: "#686e75", roughness: 0.62 });
    const loungerCushion = std({ color: "#cfd4da", roughness: 0.85 });
    const redKickboard = std({ color: "#d64545", roughness: 0.55 });
    const swagFabric = std({ color: "#e8e6e0", roughness: 0.88 });
    const carBlue = std({ color: "#4e7ac2", roughness: 0.24, metalness: 0.38 });
    const carCream = std({ color: "#eae5da", roughness: 0.72 });
    const glassTint = std({ color: "#a8c7e0", transparent: true, opacity: 0.38, roughness: 0.12, metalness: 0.2 });
    const curtainBlack = std({ color: "#1c1f24", roughness: 0.95 });
    const redAccent = std({ color: "#c84646", roughness: 0.72 });
    const pinkPlush = std({ color: "#f2a6c2", roughness: 0.88 });
    const warmGlow = basic({ color: "#fff2cc", toneMapped: false });
    const lampShade = std({ color: "#fff4d6", emissive: "#ffda8a", emissiveIntensity: 0.65, roughness: 0.6 });
    const screenGlow = basic({ color: "#6fa8e8", toneMapped: false });
    const ribbonBack = std({ color: "#262930", roughness: 0.9 });

    // Patterned architectural textures
    const brickMat = std({ map: regT(makeBrickTexture(aniso)), roughness: 0.88 });
    const sidingMat = std({ map: regT(makeWhiteSidingTexture(aniso)), roughness: 0.78 });
    const checkerFloorMat = std({ map: regT(makeCheckerFloorTexture(aniso)), roughness: 0.62 });
    const streetFloorMat = std({ map: regT(makeStreetFloorTexture(aniso)), transparent: true, alphaTest: 0.08, roughness: 0.92 });
    const oakFloorMat = std({ map: regT(makeOakFloorTexture(aniso)), roughness: 0.72 });
    const chainLinkMat = std({
      map: regT(makeChainLinkTexture(aniso)),
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
      roughness: 0.5,
      metalness: 0.4,
    });
    const pigeonholeMat = std({ map: regT(makePigeonholeTexture(aniso)), roughness: 0.72 });
    const dishCabinetMat = std({ map: regT(makeDishCabinetTexture(aniso)), roughness: 0.38 });
    const kissatenWoodMat = std({ map: regT(makeKissatenWoodTexture(aniso, [3, 1])), roughness: 0.78 });
    const kissatenCounterMat = std({ map: regT(makeKissatenWoodTexture(aniso, [2, 1])), roughness: 0.72 });

    // Overhead panoramic sky ribbon & 3 floating brand boxes (matched 1:1 to 3D plane aspect ratio)
    const skyRibbonMat = basic({ map: regT(makeSkylineBannerTexture(aniso, assets.art["skyline-tokyo"] ?? null, 59.0 / 2.3, true)), toneMapped: false });
    const skyRibbonSideMat = basic({ map: regT(makeSkylineBannerTexture(aniso, assets.art["skyline-tokyo"] ?? null, 15.45 / 2.3, false)), toneMapped: false });
    const ncBoxMat = basic({ map: regT(makeBrandBoxTexture(aniso, "nc", assets, 5.9, 2.05)), toneMapped: false });
    const asoraBoxMat = basic({ map: regT(makeBrandBoxTexture(aniso, "asora", assets, 6.4, 2.42)), toneMapped: false });
    const d1BoxMat = basic({ map: regT(makeBrandBoxTexture(aniso, "d1", assets, 5.9, 2.05)), toneMapped: false });

    // 4 hanging clan signs
    const signAkinaMat = basic({ map: regT(makeZoneSignTexture(aniso, "아키나 괴담 연구소", "#7892b8")), side: THREE.DoubleSide, toneMapped: false });
    const signMinatoMat = basic({ map: regT(makeZoneSignTexture(aniso, "미나토구 소녀들의 마법활동", "#5b9be0")), side: THREE.DoubleSide, toneMapped: false });
    const signIchigoMat = basic({ map: regT(makeZoneSignTexture(aniso, "커피점 이치고", "#a6754d")), side: THREE.DoubleSide, toneMapped: false });
    const signSeiranMat = basic({ map: regT(makeZoneSignTexture(aniso, "세이란 동우회", "#5a7ab5")), side: THREE.DoubleSide, toneMapped: false });

    // Main Stage LED & Demo Zone wall murals
    const stageLedMat = basic({ map: regT(makeTokyoStageTexture(aniso, assets.art["skyline-tokyo"] ?? null)), toneMapped: false });
    const domBlueMat = basic({ map: regT(makeDominionBannerTexture(aniso, "blue", assets.chars.riria ?? null)), toneMapped: false });
    const domPinkMat = basic({ map: regT(makeDominionBannerTexture(aniso, "pink", assets.chars.erin ?? null)), toneMapped: false });
    const demoDiagMat = std({ map: regT(makeDemoDiagonalTexture(aniso, assets.logoKo ?? assets.logo)), roughness: 0.55 });
    const demoCenterMat = std({ map: regT(makeDemoCenterPosterTexture(aniso, assets.art["demo-group"] ?? null, assets.logo)), roughness: 0.55 });

    // THE HOSHI Official Store (1:1 meshAspect matched on backdrop & every counter surface -> 0% distortion!)
    const hoshiBackMat = std({ map: regT(makeHoshiBackdropTexture(aniso, assets.chars["hoshi-chan"] ?? null)), roughness: 0.62 });
    const hoshiMarqueeMat = basic({ map: regT(makeHoshiMarqueeTexture(aniso)), transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, toneMapped: false });
    const hoshiCounterLongMat = std({ map: regT(makeHoshiCounterTexture(aniso, 6, 11.58 / 1.0)), roughness: 0.55 });
    const hoshiCounterShortMat = std({ map: regT(makeHoshiCounterTexture(aniso, 2, 3.68 / 0.96)), roughness: 0.55 });
    const hoshiCounterEastMat = std({ map: regT(makeHoshiCounterTexture(aniso, 1, 1.48 / 0.98)), roughness: 0.55 });
    const hoshiCounterSouthMat = std({ map: regT(makeHoshiCounterTexture(aniso, 1, 1.92 / 0.98)), roughness: 0.55 });

    // Ticket Box, Cinema & Clan murals (1:1 aspect matched!)
    const ticketKvMat = basic({ map: regT(makeTicketKvTexture(aniso, assets.art["ticket-kv"] ?? null, assets.logoKo ?? assets.logo)), toneMapped: false });
    const photoBoothScreenMat = basic({ map: regT(makeArtPanelTexture(aniso, assets.art["ticket-kv"] ?? null, "#2c4678", 360, 752)), toneMapped: false });
    const scheduleMat = basic({ map: regT(makeScheduleBoardTexture(aniso)), toneMapped: false });
    const ticketDeskMat = std({ map: regT(makeStarDeskTexture(aniso, "#6a5240", 3, true)), roughness: 0.68 });
    const ticketPlacardMat = std({ map: regT(makeTicketPlacardTexture(aniso)), roughness: 0.55 });
    const receptionDeskMat = std({ map: regT(makeStarDeskTexture(aniso, "#6a5543", 3)), roughness: 0.68 });

    const cinema1Mat = basic({ map: regT(makeArtPanelTexture(aniso, assets.art["cinema-1"] ?? null, "#2a3e66", 1024, 306)), toneMapped: false });
    const cinema2Mat = basic({ map: regT(makeArtPanelTexture(aniso, assets.art["cinema-2"] ?? null, "#5a4a3a", 1024, 306)), toneMapped: false });
    const cinema3Mat = basic({ map: regT(makeArtPanelTexture(aniso, assets.art["cinema-3"] ?? null, "#426a96", 1024, 306)), toneMapped: false });
    const posterBox1Mat = std({ map: regT(makeCinemaPosterBoxTexture(aniso, assets.art["cinema-1"] ?? null, "1관")), roughness: 0.5 });
    const posterBox2Mat = std({ map: regT(makeCinemaPosterBoxTexture(aniso, assets.art["cinema-2"] ?? null, "2관")), roughness: 0.5 });
    const posterBox3Mat = std({ map: regT(makeCinemaPosterBoxTexture(aniso, assets.art["cinema-3"] ?? null, "3관")), roughness: 0.5 });

    const minatoBackMat = std({ map: regT(makeMinatoBackdropTexture(aniso)), roughness: 0.7 });
    const minatoReturnMat = std({ map: regT(makeMinatoReturnTexture(aniso)), roughness: 0.7 });
    const minatoTvMat = basic({ map: regT(makeArtPanelTexture(aniso, assets.art["minato-tv"] ?? null, "#1f3562", 768, 432)), toneMapped: false });
    const pedestalMat = std({ map: regT(makePedestalEmblemTexture(aniso)), roughness: 0.55 });
    const ichigoArtMat = std({
      map: regT(makeIchigoPaintingTexture(aniso, assets.chars.souka ?? null, assets.chars.yuki ?? null, assets.chars.lea ?? null)),
      roughness: 0.55,
    });

    const qr1Mat = std({ map: regT(makeQrBoardTexture(aniso, "X(트위터)\n구독 인증", "구독하러가기", "x")), roughness: 0.5 });
    const qr2Mat = std({ map: regT(makeQrBoardTexture(aniso, "X(트위터)\n게시글 업로드 인증", "인증하러가기", "x")), roughness: 0.5 });
    const qr3Mat = std({ map: regT(makeQrBoardTexture(aniso, "공식 유튜브\n구독 인증", "채널바로가기", "yt")), roughness: 0.5 });
    const chalkboardMat = std({ map: regT(makeChalkboardMapTexture(aniso)), roughness: 0.85 });
    const garageFloorMat = std({ map: regT(makeGarageTileFloorTexture(aniso)), roughness: 0.82 });
    const seiranPinboardMat = std({ map: regT(makeSeiranPinboardTexture(aniso)), transparent: true, alphaTest: 0.1, roughness: 0.85 });
    const carGrilleMat = std({ map: regT(makeCarGrilleTexture(aniso)), transparent: true, alphaTest: 0.15, roughness: 0.25, metalness: 0.55 });
    const garageTrimGray = std({ color: "#b6bcc4", roughness: 0.72 });
    const mauveDoor = std({ color: "#5e4c58", roughness: 0.72 });
    const clockMahogany = std({ color: "#5c2c24", roughness: 0.55 });
    const sakuraPink = std({ color: "#e5b6c4", roughness: 0.88 });

    // Photo booth east logo wall (view-4.webp left: clean warm-white wall with centered dark logo)
    const photoBoothLogoMat = std({ map: regT(makeWhiteLogoPanelTexture(aniso, assets.logo)), roughness: 0.72 });

    // 12 official character standees
    const standee = (id: A33CharId, nameKo: string, accent = "#202530") =>
      std({
        map: regT(makeStandeeTexture(aniso, assets.chars[id] ?? null, nameKo, accent)),
        transparent: true,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.65,
      });

    const standees = {
      erin: standee("erin", "에린", "#273352"),
      anna: standee("anna", "안나", "#273352"),
      riria: standee("riria", "후지와라 리리아", "#273352"),
      souka: standee("souka", "나츠메 소우카", "#382c24"),
      yuki: standee("yuki", "사쿠바 유키", "#382c24"),
      lea: standee("lea", "레아", "#382c24"),
      ren: standee("ren", "시라누이 렌", "#263042"),
      mayoi: standee("mayoi", "케이코 마요이", "#263042"),
      luna: standee("luna", "루나", "#263042"),
      akina: standee("akina", "아키츠 아키나", "#2a2d36"),
      haru: standee("haru", "카가미하라 하루", "#2a2d36"),
      mai: standee("mai", "아사쿠라 마이", "#2a2d36"),
    };

    // Umbrella striped blue/white canvas
    const umbCanvas = document.createElement("canvas");
    umbCanvas.width = 512;
    umbCanvas.height = 64;
    const uctx = umbCanvas.getContext("2d")!;
    for (let i = 0; i < 8; i++) {
      uctx.fillStyle = i % 2 === 0 ? "#2d5bc4" : "#f5f7fb";
      uctx.fillRect(i * 64, 0, 64, 64);
    }
    const umbTex = new THREE.CanvasTexture(umbCanvas);
    umbTex.colorSpace = THREE.SRGBColorSpace;
    const umbrellaMat = std({ map: regT(umbTex), side: THREE.DoubleSide, roughness: 0.8 });

    // Striped blue & white beach ball & swim ring canvas
    const stripeCanvas = document.createElement("canvas");
    stripeCanvas.width = 256;
    stripeCanvas.height = 64;
    const sctx = stripeCanvas.getContext("2d")!;
    for (let i = 0; i < 6; i++) {
      sctx.fillStyle = i % 2 === 0 ? "#3f62c8" : "#f5f7fb";
      sctx.fillRect(i * (256 / 6), 0, 256 / 6 + 1, 64);
    }
    const stripeTex = new THREE.CanvasTexture(stripeCanvas);
    stripeTex.colorSpace = THREE.SRGBColorSpace;
    const poolFloatMat = std({ map: regT(stripeTex), roughness: 0.32 });

    return {
      textures,
      mats,
      darkCarpet,
      lightConcrete,
      concreteWall,
      creamWall,
      warmWhiteWall,
      dustyBlueWall,
      darkWalnut,
      medWalnut,
      lightOak,
      stageCharcoal,
      pillarSlate,
      riserBrown,
      railTaupe,
      darkMetal,
      chrome,
      brass,
      goldStar,
      hoshiBlue,
      hoshiCurtain,
      hoshiSheer,
      whiteTrim,
      bushGreen,
      sofaGreen,
      sofaBurgundy,
      stoolTan,
      poolWater,
      poolTileWall,
      poolLedGlow,
      loungerFrame,
      loungerCushion,
      redKickboard,
      swagFabric,
      poolFloatMat,
      carBlue,
      carCream,
      glassTint,
      curtainBlack,
      redAccent,
      pinkPlush,
      warmGlow,
      lampShade,
      screenGlow,
      ribbonBack,
      brickMat,
      sidingMat,
      checkerFloorMat,
      streetFloorMat,
      oakFloorMat,
      chainLinkMat,
      pigeonholeMat,
      dishCabinetMat,
      kissatenWoodMat,
      kissatenCounterMat,
      skyRibbonMat,
      skyRibbonSideMat,
      ncBoxMat,
      asoraBoxMat,
      d1BoxMat,
      signAkinaMat,
      signMinatoMat,
      signIchigoMat,
      signSeiranMat,
      stageLedMat,
      domBlueMat,
      domPinkMat,
      demoDiagMat,
      demoCenterMat,
      hoshiBackMat,
      hoshiMarqueeMat,
      hoshiCounterLongMat,
      hoshiCounterShortMat,
      hoshiCounterEastMat,
      hoshiCounterSouthMat,
      ticketKvMat,
      photoBoothScreenMat,
      scheduleMat,
      ticketDeskMat,
      ticketPlacardMat,
      receptionDeskMat,
      cinema1Mat,
      cinema2Mat,
      cinema3Mat,
      posterBox1Mat,
      posterBox2Mat,
      posterBox3Mat,
      minatoBackMat,
      minatoReturnMat,
      minatoTvMat,
      pedestalMat,
      ichigoArtMat,
      qr1Mat,
      qr2Mat,
      qr3Mat,
      chalkboardMat,
      garageFloorMat,
      seiranPinboardMat,
      carGrilleMat,
      garageTrimGray,
      mauveDoor,
      clockMahogany,
      sakuraPink,
      photoBoothLogoMat,
      standees,
      umbrellaMat,
    };
  }, [aniso, assets, fontReady]);

  useEffect(
    () => () => {
      res.textures.forEach((t) => t.dispose());
      res.mats.forEach((mat) => mat.dispose());
    },
    [res],
  );

  // Animate Minato-ward rooftop pool water caustics & gentle surface ripples
  useFrame((_, dt) => {
    res.poolWater.uniforms.uTime.value += Math.min(dt, 0.05);
  });

  // Precompute instanced furniture (72 stage chairs, 30 mobile stations, 50 tiered PC stations, spotlights)
  const instances = useMemo(() => {
    const stageChairSeats: InstItem[] = [];
    const stageChairBacks: InstItem[] = [];
    const stageChairLegs: InstItem[] = [];

    // 2 blocks of 6 cols × 6 rows = 72 black folding chairs facing North (-z) toward TOKYO 1889 stage
    for (const blockStart of [-1.2, 4.25]) {
      for (let row = 0; row < 6; row++) {
        const z = -2.6 + row * 1.18;
        for (let col = 0; col < 6; col++) {
          const x = blockStart + col * 0.62;
          stageChairSeats.push({ pos: [x, 0.44, z], scale: [0.44, 0.045, 0.42] });
          stageChairBacks.push({ pos: [x, 0.72, z + 0.19], scale: [0.44, 0.34, 0.04], rot: [0.1, 0, 0] });
          stageChairLegs.push({ pos: [x - 0.18, 0.22, z - 0.16], scale: [0.028, 0.44, 0.028] });
          stageChairLegs.push({ pos: [x + 0.18, 0.22, z - 0.16], scale: [0.028, 0.44, 0.028] });
          stageChairLegs.push({ pos: [x - 0.18, 0.22, z + 0.16], scale: [0.028, 0.44, 0.028] });
          stageChairLegs.push({ pos: [x + 0.18, 0.22, z + 0.16], scale: [0.028, 0.44, 0.028] });
        }
      }
    }

    // Mobile Demo Zone: 3 long light-oak tables (30 mobile stands + 30 oak chairs across full 15.4m depth, view-5.webp)
    const mobChairWood: InstItem[] = [];
    const mobPhoneBodies: InstItem[] = [];
    const mobPhoneScreens: InstItem[] = [];
    const mobTableZs = [-6.65, -2.7, 1.25];
    for (const tz of mobTableZs) {
      for (let i = 0; i < 5; i++) {
        const z = tz - 1.2 + i * 0.6;
        // Double-sided (5 west + 5 east = 10 per table × 3 tables = 30 mobile stations!)
        for (const side of [-1, 1] as const) {
          const sx = 11.35 + side * 0.34;
          const cxSeat = 11.35 + side * 0.94;
          mobPhoneBodies.push({ pos: [sx, 0.87, z], scale: [0.05, 0.16, 0.22], rot: [0, 0, side * 0.32] });
          mobPhoneScreens.push({ pos: [sx + side * 0.028, 0.88, z], scale: [0.01, 0.13, 0.19], rot: [0, 0, side * 0.32] });
          // Wooden stool/chair
          mobChairWood.push({ pos: [cxSeat, 0.44, z], scale: [0.36, 0.04, 0.36] });
          mobChairWood.push({ pos: [cxSeat + side * 0.15, 0.68, z], scale: [0.04, 0.44, 0.34] });
          mobChairWood.push({ pos: [cxSeat, 0.22, z], scale: [0.28, 0.42, 0.28] });
        }
      }
    }

    // 3-Tier Stadium PC Demo Zone (50 PC stations across 3 tiers rising west -> east, full 15.4m depth)
    const pcDesks: InstItem[] = [];
    const pcMonitors: InstItem[] = [];
    const pcScreens: InstItem[] = [];
    const pcKeyboards: InstItem[] = [];
    const pcChairBodies: InstItem[] = [];
    const pcChairBases: InstItem[] = [];

    const tierHeights = [0.28, 0.72, 1.16];
    const tierStationCounts = [16, 17, 17]; // 16 + 17 + 17 = 50 PC stations!
    A33_PC_TIER_XS.forEach((tx, ti) => {
      const yBase = tierHeights[ti];
      const count = tierStationCounts[ti];
      // 3 carved desk segments along Z per tier
      for (const dz of [-6.45, -2.65, 1.15]) {
        pcDesks.push({ pos: [tx - 0.22, yBase + 0.42, dz], scale: [0.76, 0.84, 3.35] });
      }
      for (let i = 0; i < count; i++) {
        const z = -7.95 + (i / (count - 1)) * 10.6;
        const monX = tx - 0.35;
        // Monitor facing east (+x) toward seated player
        pcMonitors.push({ pos: [monX, yBase + 1.08, z], scale: [0.05, 0.36, 0.56] });
        pcMonitors.push({ pos: [monX, yBase + 0.89, z], scale: [0.1, 0.16, 0.1] });
        pcScreens.push({ pos: [monX + 0.032, yBase + 1.08, z], scale: [0.012, 0.31, 0.51] });
        pcKeyboards.push({ pos: [tx - 0.06, yBase + 0.86, z], scale: [0.15, 0.024, 0.38] });
        // Black gaming chair
        const chairX = tx + 0.56;
        pcChairBodies.push({ pos: [chairX, yBase + 0.48, z], scale: [0.46, 0.08, 0.44] });
        pcChairBodies.push({ pos: [chairX + 0.2, yBase + 0.86, z], scale: [0.08, 0.68, 0.42], rot: [0, 0, -0.1] });
        pcChairBases.push({ pos: [chairX, yBase + 0.24, z], scale: [0.06, 0.44, 0.06] });
      }
    });

    // Cinema west-facade top gallery spotlights (view-3.webp, 16 lights across 14m facade)
    const cinemaSpots: InstItem[] = [];
    for (let i = 0; i < 16; i++) {
      cinemaSpots.push({ pos: [-28.25, 3.98, -9.15 + i * 0.88], scale: [0.22, 0.07, 0.12] });
    }

    return {
      stageChairSeats,
      stageChairBacks,
      stageChairLegs,
      mobChairWood,
      mobPhoneBodies,
      mobPhoneScreens,
      pcDesks,
      pcMonitors,
      pcScreens,
      pcKeyboards,
      pcChairBodies,
      pcChairBases,
      cinemaSpots,
    };
  }, []);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > clickSlopPx()) return;
    onSelect(booth.code);
  };

  // Overhead suspension cables from 3-sided U-shaped sky ribbon top (y = 9.5) to KINTEX ceiling (y = 15) — NO north face!
  const cableCoords: [number, number][] = [
    [-28.5, 5.7], [-14.5, 5.7], [0, 5.7], [14.5, 5.7], [28.5, 5.7],
    [-29.45, -1.9], [-29.45, -9.5], [29.45, -1.9], [29.45, -9.5],
  ];

  return (
    <group position={[cx, 0, cz]} onClick={handleClick}>
      {/* ================================== 0. BASE FLOOR FOOTPRINT & CARPET ZONES ================================== */}
      <group {...TAG("A33 부스 바닥", "전체 59.3m × 15.5m 바닥 존 (북측 킨텍스 벽 방향 실측 비례 확장)")}>
        {/* Thin white outer perimeter border line matching view-1..5.webp (z = -9.65..+5.75 = 15.4 m deep!) */}
        <mesh position={[0, 0.012, -1.95]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.whiteTrim} scale={[59.1, 15.4, 1]} />
        {/* Main dark carpet base (Cinema, Coffee Shop Ichigo, Special Ward Office, Main Stage) */}
        <mesh position={[-10.4, 0.018, -1.95]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.darkCarpet} scale={[38.2, 15.2, 1]} />
        {/* Unified Japanese Tokyo asphalt road & crosswalk intersection (X=[-16.88..-3.20], Z=[-3.55..+5.38]: birdseye, clan1, clan2, view-1!) */}
        <mesh position={[-10.04, 0.023, 0.915]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.streetFloorMat} scale={[13.68, 8.93, 1]} />
        {/* Warm light oak floor in Demo Zone (view-5.webp) */}
        <mesh position={[16.8, 0.02, -1.95]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.oakFloorMat} scale={[16.1, 15.2, 1]} />
        {/* Blue & white checkerboard tile floor in THE HOSHI Official Store (view-2.webp) */}
        <mesh position={[27.2, 0.022, -1.95]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.checkerFloorMat} scale={[4.6, 15.2, 1]} />
      </group>

      {/* ================================ 1. OVERHEAD PANORAMIC SKY RIBBON & BRAND SIGNS ================================ */}
      <group {...TAG("A33 상부 파노라마 도쿄 스카이라인", "59m × 15.5m ㄷ자 공중 행잉 배너 (후면 없음)·브랜드 사인")}>
        {/* 3-sided U-shaped suspended Tokyo daytime skyline fascia (South + West + East ONLY — NO North back face per birdseye.jpg & view-4.webp!) */}
        {/* South face (+z, main viewer face aligned flush with map.json south promenade) */}
        <mesh position={[0, 8.4, 5.75]} geometry={geos.plane} material={res.skyRibbonMat} scale={[59.0, 2.3, 1]} />
        <mesh position={[0, 8.4, 5.71]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.ribbonBack} scale={[59.0, 2.3, 1]} />
        {/* West face (-x, dedicated 15.45×2.3 side texture -> 0% building stretch!) */}
        <mesh position={[-29.5, 8.4, -1.975]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.skyRibbonSideMat} scale={[15.45, 2.3, 1]} />
        <mesh position={[-29.46, 8.4, -1.975]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.ribbonBack} scale={[15.45, 2.3, 1]} />
        {/* East face (+x) */}
        <mesh position={[29.5, 8.4, -1.975]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.skyRibbonSideMat} scale={[15.45, 2.3, 1]} />
        <mesh position={[29.46, 8.4, -1.975]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.ribbonBack} scale={[15.45, 2.3, 1]} />

        {/* 3 Floating Dark Brand Lightboxes above south sky ribbon (NC | Astrae Oratio | Dynamis One) */}
        {(
          [
            [-26.0, 5.9, 2.05, res.ncBoxMat, "NC 로고"],
            [0.0, 6.4, 2.42, res.asoraBoxMat, "Astrae Oratio 로고"],
            [26.0, 5.9, 2.05, res.d1BoxMat, "Dynamis One 로고"],
          ] as const
        ).map(([bx, bw, bh, mat, label]) => (
          <group key={label} position={[bx, 9.55 + bh / 2, 5.75]} {...TAG("A33 상부 브랜드 라이트박스", label)}>
            <mesh geometry={geos.box} material={res.darkMetal} scale={[bw, bh, 0.24]} />
            <mesh position={[0, 0, 0.128]} geometry={geos.plane} material={mat} scale={[bw - 0.06, bh - 0.06, 1]} />
            <mesh position={[0, 0, -0.128]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={mat} scale={[bw - 0.06, bh - 0.06, 1]} />
          </group>
        ))}

        {/* Thin rigging wires to 15 m ceiling */}
        {cableCoords.map(([kx, kz], i) => (
          <mesh key={i} position={[kx, 12.25, kz]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.028, 5.5, 0.028]} />
        ))}

        {/* 4 Hanging Clan Zone Plaques (clean 2-sided thin signboxes so text is NEVER mirrored backwards from behind!) */}
        {(
          [
            [-25.6, 4.72, 4.45, 0, 2.9, 0.68, res.signAkinaMat, "아키나 괴담 연구소"],
            [-17.2, 4.62, 1.95, Math.PI / 2, 3.4, 0.72, res.signMinatoMat, "미나토구 소녀들의 마법활동"],
            [-18.2, 4.72, -5.45, 0, 2.6, 0.64, res.signIchigoMat, "커피점 이치고"],
            [-10.9, 5.05, 5.15, 0, 2.8, 0.68, res.signSeiranMat, "세이란 동우회"],
          ] as const
        ).map(([sx, sy, sz, rotY, sw, sh, mat, label]) => (
          <group key={label} position={[sx, sy, sz]} rotation={[0, rotY, 0]} {...TAG("A33 클랜 간판", label)}>
            <mesh geometry={geos.box} material={res.darkMetal} scale={[sw, sh, 0.07]} />
            <mesh position={[0, 0, 0.04]} geometry={geos.plane} material={mat} scale={[sw, sh, 1]} />
            <mesh position={[0, 0, -0.04]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={mat} scale={[sw, sh, 1]} />
          </group>
        ))}
      </group>

      {/* ======================= 2. ZONE 1: 아키나 괴담 연구소 / 시나리오 상영관 & TICKET BOX ======================= */}
      <group {...TAG("A33 아키나 괴담 연구소·시나리오 상영관", "1. 상영관 1~3관 & 티켓박스")}>
        {/* Main enclosed screening theater structure (cool light-gray concrete, full 14.0 m depth matching view-3.webp!) */}
        <mesh position={[-25.25, 1.98, -2.55]} geometry={geos.box} material={res.concreteWall} scale={[5.7, 3.96, 14.0]} />

        {/* WEST FACADE (x = -28.1, facing -x, matching view-3.webp / clan3.jpg 1:1!) */}
        {/* 3 overhead illuminated scenario banners */}
        <mesh position={[-28.14, 3.16, -7.05]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.cinema1Mat} scale={[4.15, 1.24, 1]} />
        <mesh position={[-28.14, 3.16, -2.55]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.cinema2Mat} scale={[4.15, 1.24, 1]} />
        <mesh position={[-28.14, 3.16, 1.95]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.cinema3Mat} scale={[4.15, 1.24, 1]} />

        {/* 3 "상영작" poster lightboxes below banners */}
        <mesh position={[-28.15, 1.56, -7.35]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.posterBox1Mat} scale={[2.55, 1.08, 1]} />
        <mesh position={[-28.15, 1.56, -3.15]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.posterBox2Mat} scale={[2.55, 1.08, 1]} />
        <mesh position={[-28.15, 1.56, 1.65]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.posterBox3Mat} scale={[2.55, 1.08, 1]} />

        {/* 3 dark pleated curtain entrances (1관, 2관, 3관) + wooden ticket podiums + brass sconces */}
        {([-5.25, -1.15, 0.05] as const).map((dz, idx) => (
          <group key={idx} position={[-28.12, 0, dz]}>
            <mesh position={[-0.04, 1.05, 0]} geometry={geos.box} material={res.curtainBlack} scale={[0.08, 2.1, 0.78]} />
            {/* Wooden ticket podium beside each curtain */}
            <mesh position={[-0.24, 0.56, idx === 2 ? 0.62 : -0.62]} geometry={geos.box} material={res.lightOak} scale={[0.38, 1.12, 0.38]} />
            {/* Brass wall sconce */}
            <mesh position={[-0.08, 2.12, idx === 2 ? 0.62 : -0.62]} geometry={geos.box} material={res.warmGlow} scale={[0.06, 0.07, 0.24]} />
          </group>
        ))}
        {/* Staff access door at far south-west corner of theater facade (view-3.webp right) */}
        <mesh position={[-28.13, 1.05, 3.65]} geometry={geos.box} material={res.pillarSlate} scale={[0.06, 2.1, 0.76]} />

        {/* Green lounge sofa with red/yellow cushions & pink bunny plush (NW corner of cinema facade, view-3.webp) */}
        <group position={[-28.62, 0, -8.25]}>
          <mesh position={[0, 0.22, 0]} geometry={geos.box} material={res.sofaGreen} scale={[0.72, 0.36, 1.85]} />
          <mesh position={[0.28, 0.56, 0]} geometry={geos.box} material={res.sofaGreen} scale={[0.18, 0.56, 1.85]} />
          <mesh position={[0, 0.42, -0.88]} geometry={geos.box} material={res.sofaGreen} scale={[0.72, 0.42, 0.14]} />
          <mesh position={[0, 0.42, 0.88]} geometry={geos.box} material={res.sofaGreen} scale={[0.72, 0.42, 0.14]} />
          {/* Draped white throw blanket & cushions */}
          <mesh position={[-0.05, 0.42, -0.25]} geometry={geos.box} material={res.whiteTrim} scale={[0.62, 0.08, 0.95]} />
          <mesh position={[0.08, 0.52, -0.56]} rotation={[0, 0, 0.2]} geometry={geos.box} material={res.redAccent} scale={[0.18, 0.28, 0.28]} />
          <mesh position={[0.02, 0.52, 0.08]} geometry={geos.sphere} material={res.pinkPlush} scale={[0.16, 0.14, 0.22]} />
        </group>

        {/* 3 Official Character Standees along West Cinema Facade (아키츠 아키나 155cm, 카가미하라 하루, 아사쿠라 마이) */}
        <mesh position={[-28.32, 0.84, -6.75]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.standees.akina} scale={[0.98, 1.66, 1]} />
        <mesh position={[-28.32, 0.89, -2.95]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.standees.haru} scale={[1.04, 1.76, 1]} />
        <mesh position={[-28.32, 0.88, 1.35]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.standees.mai} scale={[1.02, 1.74, 1]} />

        {/* SOUTH FACADE: SW Ticket Box & Key Visual Screen + Screening Timetable (zoom-ticket-birdseye.png) */}
        {/* Huge backlit key-visual screen above Ticket Box */}
        <mesh position={[-26.05, 2.48, 4.48]} geometry={geos.plane} material={res.ticketKvMat} scale={[3.95, 2.75, 1]} />
        {/* 3 Dark-wood TICKET BOX reception counters + 3 cream-framed tabletop TICKET BOX placards */}
        <mesh position={[-26.05, 0.52, 4.92]} geometry={geos.box} material={res.darkWalnut} scale={[4.0, 1.04, 0.88]} />
        <mesh position={[-26.05, 0.52, 5.38]} geometry={geos.plane} material={res.ticketDeskMat} scale={[3.96, 1.0, 1]} />
        {([-27.38, -26.05, -24.72] as const).map((px, i) => (
          <group key={i} position={[px, 1.19, 5.15]}>
            <mesh geometry={geos.box} material={res.darkWalnut} scale={[0.92, 0.28, 0.06]} />
            <mesh position={[0, 0, 0.036]} geometry={geos.plane} material={res.ticketPlacardMat} scale={[0.9, 0.26, 1]} />
          </group>
        ))}
        {/* Vertical "상영 시간표" pillar: warm wood top/bottom plinth + dark charcoal bezel + 9:16 portrait digital display */}
        <group position={[-23.22, 0, 4.48]}>
          {/* Wood top header & bottom wainscot plinth */}
          <mesh position={[0, 3.74, 0]} geometry={geos.box} material={res.medWalnut} scale={[1.64, 0.44, 0.18]} />
          <mesh position={[0, 0.42, 0]} geometry={geos.box} material={res.medWalnut} scale={[1.64, 0.84, 0.18]} />
          {/* Dark charcoal digital display bezel */}
          <mesh position={[0, 2.18, 0.01]} geometry={geos.box} material={res.stageCharcoal} scale={[1.64, 2.68, 0.18]} />
          {/* Portrait 9:16 digital schedule screen (576×960 = 0.6 aspect -> 1.38 m × 2.30 m) */}
          <mesh position={[0, 2.26, 0.11]} geometry={geos.plane} material={res.scheduleMat} scale={[1.38, 2.3, 1]} />
        </group>
      </group>

      {/* ====================== 3. ZONE 2: 미나토구 소녀들의 마법활동 (동측 +x 향 90° 회전 배치) ====================== */}
      <group {...TAG("A33 미나토구 소녀들의 마법활동", "2. 옥상 수영장·선베드·파라솔·시계탑 (동측 개방)")}>
        {/* Elevated pale concrete rooftop deck spanning x=[-22.3..-16.8], z=[-1.55..+5.3] */}
        <mesh position={[-19.55, 0.08, 1.88]} geometry={geos.box} material={res.lightConcrete} scale={[5.5, 0.16, 6.85]} />
        {/* Raised south pool surround built as 4 coping slabs leaving a REAL sunken recessed pool basin at x=[-21.45..-18.75], z=[+1.65..+3.75] */}
        <mesh position={[-19.55, 0.24, 4.5]} geometry={geos.box} material={res.lightConcrete} scale={[5.35, 0.18, 1.5]} />
        <mesh position={[-19.55, 0.24, 1.45]} geometry={geos.box} material={res.lightConcrete} scale={[5.35, 0.18, 0.4]} />
        <mesh position={[-21.85, 0.24, 2.7]} geometry={geos.box} material={res.lightConcrete} scale={[0.8, 0.18, 2.1]} />
        <mesh position={[-17.82, 0.24, 2.7]} geometry={geos.box} material={res.lightConcrete} scale={[1.88, 0.18, 2.1]} />
        {/* Crisp raised white coping rim framing the recessed pool */}
        <mesh position={[-20.1, 0.345, 1.63]} geometry={geos.box} material={res.whiteTrim} scale={[2.95, 0.035, 0.12]} />
        <mesh position={[-20.1, 0.345, 3.77]} geometry={geos.box} material={res.whiteTrim} scale={[2.95, 0.035, 0.12]} />
        <mesh position={[-21.52, 0.345, 2.7]} geometry={geos.box} material={res.whiteTrim} scale={[0.12, 0.035, 2.26]} />
        <mesh position={[-18.68, 0.345, 2.7]} geometry={geos.box} material={res.whiteTrim} scale={[0.12, 0.035, 2.26]} />

        {/* Sky-blue Rooftop Clocktower Backdrop Wall on WEST side (x=-22.3, facing EAST +x, z=-1.55..+5.3) */}
        <mesh position={[-22.3, 1.88, 1.88]} geometry={geos.box} material={res.warmWhiteWall} scale={[0.12, 3.6, 6.85]} />
        <mesh position={[-22.22, 1.88, 1.88]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.minatoBackMat} scale={[6.8, 3.55, 1]} />
        {/* Outward-angled short north return wall separating Minato-ward from Coffee Shop Ichigo (x=-22.25..-20.85, z=-1.55..-1.19, rotY=-0.25 rad: matches clan1.jpg right edge & Ichigo slanted left wing!) */}
        <group position={[-21.55, 0, -1.37]} rotation={[0, -0.25, 0]}>
          <mesh position={[0, 1.88, 0]} geometry={geos.box} material={res.warmWhiteWall} scale={[1.46, 3.6, 0.12]} />
          <mesh position={[0, 1.88, 0.07]} geometry={geos.plane} material={res.minatoReturnMat} scale={[1.44, 3.55, 1]} />
        </group>
        {/* Mounted wall TV on west backdrop facing east (+x, clan1.jpg center) */}
        <mesh position={[-22.18, 2.52, 2.35]} rotation={[0, Math.PI / 2, 0]} geometry={geos.box} material={res.darkMetal} scale={[1.65, 0.96, 0.06]} />
        <mesh position={[-22.14, 2.52, 2.35]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.minatoTvMat} scale={[1.55, 0.87, 1]} />

        {/* Recessed tiled pool basin walls + luminous underwater LED cove strip + animated GLSL shaded water */}
        <mesh position={[-20.1, 0.24, 1.69]} geometry={geos.box} material={res.poolTileWall} scale={[2.72, 0.18, 0.03]} />
        <mesh position={[-20.1, 0.24, 3.71]} geometry={geos.box} material={res.poolTileWall} scale={[2.72, 0.18, 0.03]} />
        <mesh position={[-21.45, 0.24, 2.7]} geometry={geos.box} material={res.poolTileWall} scale={[0.03, 0.18, 2.04]} />
        <mesh position={[-18.75, 0.24, 2.7]} geometry={geos.box} material={res.poolTileWall} scale={[0.03, 0.18, 2.04]} />
        {/* Subtle luminous cyan underwater LED strip along inner rim (clan1.jpg!) */}
        <mesh position={[-20.1, 0.305, 1.71]} geometry={geos.box} material={res.poolLedGlow} scale={[2.68, 0.02, 0.015]} />
        <mesh position={[-20.1, 0.305, 3.69]} geometry={geos.box} material={res.poolLedGlow} scale={[2.68, 0.02, 0.015]} />
        <mesh position={[-18.77, 0.305, 2.7]} geometry={geos.box} material={res.poolLedGlow} scale={[0.015, 0.02, 1.98]} />
        {/* Animated GLSL water surface (refracted tiles, dancing caustics, Fresnel reflection, ripples) */}
        <mesh
          position={[-20.1, 0.285, 2.7]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={geos.waterPlane}
          material={res.poolWater}
          scale={[2.7, 2.02, 1]}
          {...TAG("A33 옥상 수영장 수면 (GLSL)", "2. 미나토구 수영장 물 셰이더")}
        />

        {/* Curved Stainless Steel Double-Rail Pool Ladder on NORTH rim (clan1.jpg right) */}
        <group position={[-19.1, 0.34, 1.56]}>
          <mesh position={[-0.22, 0, 0]} geometry={geos.ladderRail} material={res.chrome} />
          <mesh position={[0.22, 0, 0]} geometry={geos.ladderRail} material={res.chrome} />
          {/* Two submerged chrome ladder rungs */}
          <mesh position={[0, -0.08, 0.27]} geometry={geos.box} material={res.chrome} scale={[0.44, 0.025, 0.07]} />
          <mesh position={[0, -0.22, 0.28]} geometry={geos.box} material={res.chrome} scale={[0.44, 0.025, 0.07]} />
        </group>

        {/* Pool Props from zoom-pool-clan1.png: Floating blue/white swim ring, beach ball & leaning red kickboard */}
        <mesh position={[-19.45, 0.32, 2.22]} rotation={[Math.PI / 2, 0, 0.4]} geometry={geos.torus} material={res.poolFloatMat} />
        <mesh position={[-19.85, 0.56, 1.38]} rotation={[0.3, 0.5, 0.2]} geometry={geos.sphere} material={res.poolFloatMat} scale={[0.24, 0.24, 0.24]} />
        <mesh position={[-17.18, 0.62, 2.08]} rotation={[0, Math.PI / 2, 0.14]} geometry={geos.box} material={res.redKickboard} scale={[0.42, 0.58, 0.05]} />

        {/* 2 Gray Poolside Sun Loungers behind front south fence — BACKREST ON SOUTH (+z) FACING NORTH TOWARD POOL (zoom-pool-birdseye & clan1!) */}
        {([-21.15, -19.85] as const).map((lx, i) => (
          <group key={i} position={[lx, 0.33, 4.42]}>
            {/* Medium-gray slatted frame & 4 crisp legs */}
            <mesh position={[0, 0.16, 0]} geometry={geos.box} material={res.loungerFrame} scale={[0.76, 0.09, 1.46]} />
            {([-0.32, 0.32] as const).map((fx) =>
              ([-0.6, 0.6] as const).map((fz) => (
                <mesh key={`${fx}-${fz}`} position={[fx, 0.08, fz]} geometry={geos.box} material={res.loungerFrame} scale={[0.05, 0.16, 0.05]} />
              )),
            )}
            {/* Light-gray padded seat cushion extending toward pool (-z) */}
            <mesh position={[0, 0.23, -0.18]} geometry={geos.box} material={res.loungerCushion} scale={[0.7, 0.075, 1.02]} />
            {/* Reclined light-gray backrest on SOUTH (+z) side, reclining back toward south fence so guests face the pool (-z)! */}
            <mesh position={[0, 0.41, 0.49]} rotation={[0.58, 0, 0]} geometry={geos.box} material={res.loungerCushion} scale={[0.7, 0.075, 0.54]} />
            <mesh position={[0, 0.38, 0.52]} rotation={[0.58, 0, 0]} geometry={geos.box} material={res.loungerFrame} scale={[0.74, 0.04, 0.56]} />
          </group>
        ))}

        {/* Blue & White Striped Patio Umbrella + Round Café Table & 2 Chairs at SOUTH-EAST corner (x=-17.75, z=4.15, birdseye & clan1!) */}
        <group position={[-17.75, 0.33, 4.15]}>
          <mesh position={[0, 1.08, 0]} geometry={geos.cyl8} material={res.chrome} scale={[0.025, 2.16, 0.025]} />
          <mesh position={[0, 2.22, 0]} geometry={geos.umbrella} material={res.umbrellaMat} />
          <mesh position={[0, 0.72, 0]} geometry={geos.cyl16} material={res.darkWalnut} scale={[0.52, 0.045, 0.52]} />
          <mesh position={[0, 0.36, 0]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.04, 0.72, 0.04]} />
          {([-0.52, 0.52] as const).map((oz, i) => (
            <group key={i} position={[0, 0, oz]}>
              <mesh position={[0, 0.44, 0]} geometry={geos.box} material={res.darkWalnut} scale={[0.38, 0.04, 0.38]} />
              <mesh position={[0, 0.72, oz > 0 ? 0.16 : -0.16]} geometry={geos.box} material={res.darkWalnut} scale={[0.36, 0.48, 0.04]} />
              <mesh position={[0, 0.22, 0]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.04, 0.44, 0.04]} />
            </group>
          ))}
        </group>

        {/* Galvanized Chain-Link Perimeter Fence along SOUTH (z=5.22) and EAST (x=-16.85, z=1.45..5.22) + curved draped cloth swags */}
        <mesh position={[-19.55, 0.78, 5.22]} geometry={geos.plane} material={res.chainLinkMat} scale={[5.4, 1.02, 1]} />
        <mesh position={[-19.55, 1.28, 5.22]} geometry={geos.box} material={res.chrome} scale={[5.44, 0.045, 0.045]} />
        <mesh position={[-16.85, 0.78, 3.35]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.chainLinkMat} scale={[3.74, 1.02, 1]} />
        <mesh position={[-16.85, 1.28, 3.35]} geometry={geos.box} material={res.chrome} scale={[0.045, 0.045, 3.78]} />
        {([-22.2, -19.55, -16.85] as const).map((fx, i) => (
          <mesh key={i} position={[fx, 0.78, 5.22]} geometry={geos.cyl8} material={res.chrome} scale={[0.03, 1.15, 0.03]} />
        ))}
        <mesh position={[-16.85, 0.78, 1.5]} geometry={geos.cyl8} material={res.chrome} scale={[0.03, 1.15, 0.03]} />
        {/* Curved catenary white cloth swags along SOUTH fence (zoom-pool-birdseye.png) */}
        {([-21.45, -19.95, -18.55, -17.35] as const).map((sx, i) => (
          <mesh key={i} position={[sx, 1.27, 5.26]} geometry={geos.swag} material={res.swagFabric} />
        ))}
        {/* Curved double catenary white cloth swag + hanging center tail along EAST fence (zoom-pool-clan1.png!) */}
        <mesh position={[-16.81, 1.27, 3.18]} rotation={[0, Math.PI / 2, 0]} geometry={geos.swag} material={res.swagFabric} scale={[0.92, 1.1, 1]} />
        <mesh position={[-16.81, 1.27, 2.08]} rotation={[0, Math.PI / 2, 0]} geometry={geos.swag} material={res.swagFabric} scale={[0.92, 1.1, 1]} />
        <mesh position={[-16.81, 0.88, 2.63]} geometry={geos.box} material={res.swagFabric} scale={[0.06, 0.76, 0.16]} />
        {/* 2 Staggered woven square planters with lush green plants inside east fence (zoom-pool-clan1.png!) */}
        <mesh position={[-17.2, 0.58, 3.12]} geometry={geos.box} material={res.medWalnut} scale={[0.42, 0.5, 0.42]} />
        <mesh position={[-17.2, 0.94, 3.12]} geometry={geos.sphere} material={res.bushGreen} scale={[0.3, 0.26, 0.3]} />
        <mesh position={[-17.2, 0.49, 2.74]} geometry={geos.box} material={res.medWalnut} scale={[0.34, 0.32, 0.34]} />
        <mesh position={[-17.2, 0.76, 2.74]} geometry={geos.sphere} material={res.bushGreen} scale={[0.24, 0.22, 0.24]} />

        {/* 3 Official Character Standees standing along WEST poolside facing EAST (+x, 에린 153cm / 안나 / 리리아) */}
        <mesh position={[-21.25, 1.18, 3.65]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.standees.erin} scale={[0.96, 1.64, 1]} />
        <mesh position={[-21.45, 1.22, 2.62]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.standees.anna} scale={[1.0, 1.7, 1]} />
        <mesh position={[-21.2, 1.24, 1.62]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.standees.riria} scale={[1.04, 1.76, 1]} />

        {/* 3 White Emblem Pedestals on the NORTH terrace facing EAST (+x, clan1.jpg right) */}
        {([0.65, -0.02, -0.68] as const).map((pz, i) => (
          <group key={i} position={[-21.75, 0.58, pz]}>
            <mesh geometry={geos.box} material={res.whiteTrim} scale={[0.46, 0.96, 0.46]} />
            <mesh position={[0.236, 0, 0]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.pedestalMat} scale={[0.44, 0.92, 1]} />
          </group>
        ))}

        {/* Black Vintage Streetlamp & Directional Signpost on the crosswalk street between Minato-ward & Seiran (birdseye crop!) */}
        <group position={[-16.22, 0, 5.1]} {...TAG("A33 가로등·이정표", "2. 미나토구·세이란 사이 횡단보도 이정표")}>
          <mesh position={[0, 0.14, 0]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.14, 0.28, 0.14]} />
          <mesh position={[0, 1.15, 0]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.045, 2.25, 0.045]} />
          <mesh position={[0, 2.32, 0]} geometry={geos.cyl8} material={res.warmGlow} scale={[0.09, 0.22, 0.09]} />
          <mesh position={[0, 2.48, 0]} geometry={geos.cone} material={res.darkMetal} scale={[0.15, 0.14, 0.15]} />
          {/* Blue round street crest & white directional sign blades */}
          <mesh position={[0, 1.85, 0.06]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.hoshiBlue} scale={[0.16, 0.03, 0.16]} />
          <mesh position={[0.28, 1.48, 0.04]} geometry={geos.box} material={res.whiteTrim} scale={[0.72, 0.16, 0.03]} />
          <mesh position={[-0.22, 1.24, 0.04]} geometry={geos.box} material={res.whiteTrim} scale={[0.64, 0.16, 0.03]} />
        </group>
      </group>

      {/* ======================== 4. ZONE 3: 커피점 이치고 (NW 레트로 킷사텐, clan4.jpg 탑뷰 단차 평면 1:1 재현) ======================== */}
      <group {...TAG("A33 커피점 이치고", "3. 사선 좌측벽·서측 소파존·전면 갤러리벽·안쪽 단차 아치 커튼·에스프레소 바")}>
        {/* 1) SLANTED FAR-LEFT WALL (north back face of Minato-ward outward-angled divider, rotY=-0.25 rad: matches clan4.jpg left!) */}
        <group position={[-21.55, 0, -1.37]} rotation={[0, -0.25, 0]}>
          <mesh position={[0, 1.88, -0.08]} geometry={geos.box} material={res.creamWall} scale={[1.46, 3.76, 0.04]} />
          <mesh position={[0, 3.36, -0.11]} geometry={geos.box} material={res.kissatenWoodMat} scale={[1.46, 0.82, 0.04]} />
          <mesh position={[0, 2.92, -0.14]} geometry={geos.box} material={res.darkWalnut} scale={[1.48, 0.12, 0.1]} />
          <mesh position={[0, 2.42, -0.11]} geometry={geos.box} material={res.darkWalnut} scale={[1.46, 0.12, 0.04]} />
          <mesh position={[0, 0.45, -0.11]} geometry={geos.box} material={res.kissatenWoodMat} scale={[1.46, 0.9, 0.04]} />
          {/* Pinned cream menu notes on far-left slanted wall */}
          <mesh position={[0.42, 1.56, -0.115]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.whiteTrim} scale={[0.14, 0.2, 1]} />
          <mesh position={[0.42, 1.24, -0.115]} rotation={[0, Math.PI, 0]} geometry={geos.plane} material={res.whiteTrim} scale={[0.14, 0.2, 1]} />
          {/* 2 Floating plate shelves + 1 hanging pothos on slanted left wall */}
          {(
            [
              [0.18, 2.28, -0.14, false],
              [-0.02, 1.84, -0.14, true],
            ] as const
          ).map(([sx, sy, sz, hasPlant], idx) => (
            <group key={idx} position={[sx, sy, sz]} rotation={[0, Math.PI, 0]}>
              <mesh position={[0, 0, 0.08]} geometry={geos.box} material={res.darkWalnut} scale={[0.62, 0.04, 0.18]} />
              <mesh position={[-0.22, -0.05, 0.05]} geometry={geos.box} material={res.darkWalnut} scale={[0.04, 0.1, 0.12]} />
              <mesh position={[0.22, -0.05, 0.05]} geometry={geos.box} material={res.darkWalnut} scale={[0.04, 0.1, 0.12]} />
              {([-0.18, -0.02, 0.14] as const).map((px, k) => (
                <mesh key={k} position={[px, 0.11, 0.06]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.085 - k * 0.01, 0.018, 0.085 - k * 0.01]} />
              ))}
              {hasPlant && (
                <group position={[0.1, -0.34, 0.09]}>
                  <mesh position={[0, 0.17, 0]} geometry={geos.cyl8} material={res.lightOak} scale={[0.007, 0.34, 0.007]} />
                  <mesh position={[0, 0.02, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.055, 0.09, 0.055]} />
                  {(
                    [
                      [0, 0.06, 0.02, 0.25, 0.1, 0.06],
                      [-0.04, 0.01, 0.03, 0.35, -0.4, 0.055],
                      [0.045, 0.0, 0.03, 0.3, 0.45, 0.055],
                      [-0.03, -0.06, 0.04, 0.4, -0.2, 0.05],
                      [0.035, -0.08, 0.04, 0.35, 0.3, 0.05],
                    ] as const
                  ).map(([lx, ly, lz, rx, rz, ls], li) => (
                    <mesh key={li} position={[lx, ly, lz]} rotation={[rx, li * 0.6, rz]} geometry={geos.sphere} material={res.bushGreen} scale={[ls, ls * 1.45, ls * 0.35]} />
                  ))}
                </group>
              )}
            </group>
          ))}
        </group>

        {/* 2) WEST SOFA WALL (x=-22.25, z=-6.75..-1.55, length 5.20 m, facing EAST +x: SOUKA + PAINTING + SOFA + 2 PLANTS + YUKI!) */}
        <mesh position={[-22.25, 1.88, -4.15]} geometry={geos.box} material={res.creamWall} scale={[0.14, 3.76, 5.24]} />
        <mesh position={[-22.16, 3.36, -4.15]} geometry={geos.box} material={res.kissatenWoodMat} scale={[0.06, 0.82, 5.24]} />
        <mesh position={[-22.11, 2.92, -4.15]} geometry={geos.box} material={res.darkWalnut} scale={[0.16, 0.12, 5.26]} />
        <mesh position={[-22.16, 2.42, -4.15]} geometry={geos.box} material={res.darkWalnut} scale={[0.05, 0.12, 5.24]} />
        <mesh position={[-22.16, 0.45, -4.15]} geometry={geos.box} material={res.kissatenWoodMat} scale={[0.06, 0.9, 5.24]} />

        {/* 3) PROTRUDING NW GALLERY NICHE WALL (z=-6.75, x=-22.25..-20.05, width 2.20 m, facing SOUTH +z: sits IN FRONT of the step-back!) */}
        <mesh position={[-21.15, 1.88, -6.75]} geometry={geos.box} material={res.creamWall} scale={[2.24, 3.76, 0.14]} />
        <mesh position={[-21.15, 3.36, -6.66]} geometry={geos.box} material={res.kissatenWoodMat} scale={[2.24, 0.82, 0.06]} />
        <mesh position={[-21.15, 2.92, -6.61]} geometry={geos.box} material={res.darkWalnut} scale={[2.28, 0.12, 0.16]} />
        <mesh position={[-21.15, 2.42, -6.66]} geometry={geos.box} material={res.darkWalnut} scale={[2.24, 0.12, 0.05]} />
        <mesh position={[-21.15, 0.45, -6.66]} geometry={geos.box} material={res.kissatenWoodMat} scale={[2.24, 0.9, 0.06]} />

        {/* 4) RECEDING STEP-BACK ARCHED-DOORWAY WALL (x=-20.05, z=-9.35..-6.75, depth 2.60 m, facing EAST +x — EXACT step-back per sketch & zoom-ichigo-mid.png!) */}
        <group position={[-20.05, 0, -8.05]}>
          <mesh position={[0, 1.88, 0]} geometry={geos.box} material={res.creamWall} scale={[0.14, 3.76, 2.64]} />
          <mesh position={[0.09, 3.36, 0]} geometry={geos.box} material={res.kissatenWoodMat} scale={[0.06, 0.82, 2.64]} />
          <mesh position={[0.14, 2.92, 0]} geometry={geos.box} material={res.darkWalnut} scale={[0.16, 0.12, 2.68]} />
          <mesh position={[0.09, 2.42, 0]} geometry={geos.box} material={res.darkWalnut} scale={[0.05, 0.12, 2.64]} />
          <mesh position={[0.09, 0.45, 0]} geometry={geos.box} material={res.kissatenWoodMat} scale={[0.06, 0.9, 2.64]} />
          {/* 3 Decorative white ceramic plates mounted flat on the front (south) half of the receding east-facing wall */}
          <mesh position={[0.11, 2.02, 0.92]} rotation={[0, 0, Math.PI / 2]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.14, 0.02, 0.14]} />
          <mesh position={[0.11, 2.2, 0.68]} rotation={[0, 0, Math.PI / 2]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.1, 0.02, 0.1]} />
          <mesh position={[0.11, 1.74, 0.72]} rotation={[0, 0, Math.PI / 2]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.11, 0.02, 0.11]} />
          {/* White Pleated Arched Kitchen Curtain Doorway on the back (north) half of the receding east-facing wall + dark north arch shadow! */}
          <group position={[0.12, 0, -0.22]} rotation={[0, Math.PI / 2, 0]}>
            <mesh position={[0.05, 1.05, -0.015]} geometry={geos.box} material={res.darkMetal} scale={[0.92, 2.1, 0.04]} />
            <mesh position={[0.05, 2.1, -0.015]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.darkMetal} scale={[0.46, 0.04, 0.46]} />
            <mesh position={[0, 1.05, 0.01]} geometry={geos.box} material={res.whiteTrim} scale={[0.84, 2.08, 0.04]} />
            <mesh position={[0, 2.09, 0.01]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.42, 0.04, 0.42]} />
            {([-0.32, -0.16, 0, 0.16, 0.32] as const).map((px, i) => (
              <mesh key={i} position={[px, 1.15, 0.036]} geometry={geos.box} material={res.lightConcrete} scale={[0.02, 2.15, 0.012]} />
            ))}
          </group>
        </group>

        {/* 5) RECESSED NORTH CABINET WALL (z=-9.35, x=-20.05..-12.65, width 7.40 m, facing SOUTH +z: clock + 5-door dishware cabinets!) */}
        <mesh position={[-16.35, 1.88, -9.35]} geometry={geos.box} material={res.creamWall} scale={[7.44, 3.76, 0.14]} />
        <mesh position={[-16.35, 3.36, -9.26]} geometry={geos.box} material={res.kissatenWoodMat} scale={[7.44, 0.82, 0.06]} />
        <mesh position={[-16.35, 2.92, -9.21]} geometry={geos.box} material={res.darkWalnut} scale={[7.46, 0.12, 0.16]} />
        <mesh position={[-16.35, 2.42, -9.26]} geometry={geos.box} material={res.darkWalnut} scale={[7.44, 0.12, 0.05]} />
        <mesh position={[-16.35, 0.45, -9.26]} geometry={geos.box} material={res.kissatenWoodMat} scale={[7.44, 0.9, 0.06]} />

        {/* ---- WEST WALL SEATING ALCOVE (FACING EAST +x, matching clan4.jpg left & clan1.jpg right edge!) ---- */}
        {/* Framed Coffee Shop Ichigo Maids Painting on WEST wall */}
        <mesh position={[-22.14, 1.82, -3.95]} rotation={[0, Math.PI / 2, 0]} geometry={geos.box} material={res.darkMetal} scale={[1.94, 1.18, 0.05]} />
        <mesh position={[-22.105, 1.82, -3.95]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.ichigoArtMat} scale={[1.86, 1.1, 1]} />

        {/* Chesterfield Tufted Burgundy-Brown Sofa backed against WEST wall (facing EAST +x) */}
        <group position={[-21.58, 0, -3.95]} rotation={[0, Math.PI / 2, 0]}>
          <mesh position={[0, 0.22, 0]} geometry={geos.box} material={res.sofaBurgundy} scale={[1.66, 0.28, 0.74]} />
          <mesh position={[-0.37, 0.4, 0.04]} geometry={geos.box} material={res.sofaBurgundy} scale={[0.7, 0.14, 0.62]} />
          <mesh position={[0.37, 0.4, 0.04]} geometry={geos.box} material={res.sofaBurgundy} scale={[0.7, 0.14, 0.62]} />
          <mesh position={[0, 0.66, -0.28]} geometry={geos.box} material={res.sofaBurgundy} scale={[1.58, 0.56, 0.19]} />
          {([-0.8, 0.8] as const).map((ax, i) => (
            <group key={i} position={[ax, 0.48, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.sofaBurgundy} scale={[0.13, 0.74, 0.13]} />
              <mesh position={[0, -0.02, 0.375]} geometry={geos.box} material={res.brass} scale={[0.04, 0.36, 0.015]} />
            </group>
          ))}
        </group>

        {/* Slender 4-Turned-Leg Dark Wood Café Table in front of Sofa (facing EAST +x) */}
        <group position={[-20.85, 0, -3.95]} rotation={[0, Math.PI / 2, 0]}>
          <mesh position={[0, 0.68, 0]} geometry={geos.box} material={res.darkWalnut} scale={[1.34, 0.055, 0.56]} />
          <mesh position={[0, 0.62, 0]} geometry={geos.box} material={res.darkWalnut} scale={[1.24, 0.07, 0.46]} />
          {([-0.58, 0.58] as const).map((lx) =>
            ([-0.21, 0.21] as const).map((lz) => (
              <mesh key={`${lx}-${lz}`} position={[lx, 0.32, lz]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.025, 0.64, 0.025]} />
            )),
          )}
        </group>

        {/* Floating Wood Wall Shelves on West Wall (2 pothos!) and Protruding NW Gallery Niche Wall (4 plates + lower shelf & pothos!) */}
        {(
          [
            // On west wall right of painting (between painting & Yuki, facing +x: TWO hanging pothos per clan4.jpg!)
            [-22.1, 2.04, -5.42, Math.PI / 2, 2],
            // On protruding NW gallery niche wall (z=-6.75, facing +z: upper 4-plate shelf + lower shelf w/ hanging pothos right beside bar corner!)
            [-21.48, 2.24, -6.62, 0, 0],
            [-20.52, 1.82, -6.62, 0, 1],
          ] as const
        ).map(([sx, sy, sz, rotY, plantCount], idx) => (
          <group key={idx} position={[sx, sy, sz]} rotation={[0, rotY, 0]}>
            <mesh position={[0, 0, 0.08]} geometry={geos.box} material={res.darkWalnut} scale={[0.66, 0.04, 0.18]} />
            <mesh position={[-0.24, -0.05, 0.05]} geometry={geos.box} material={res.darkWalnut} scale={[0.04, 0.1, 0.12]} />
            <mesh position={[0.24, -0.05, 0.05]} geometry={geos.box} material={res.darkWalnut} scale={[0.04, 0.1, 0.12]} />
            {([-0.2, -0.04, 0.12, 0.24] as const).slice(0, idx === 1 ? 4 : 3).map((px, k) => (
              <mesh key={k} position={[px, 0.11, 0.06]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.085 - k * 0.008, 0.018, 0.085 - k * 0.008]} />
            ))}
            {(plantCount === 2 ? [-0.14, 0.16] : plantCount === 1 ? [0.14] : []).map((pxPlant, pi) => (
              <group key={pi} position={[pxPlant, -0.34 - pi * 0.06, 0.09]}>
                <mesh position={[0, 0.17, 0]} geometry={geos.cyl8} material={res.lightOak} scale={[0.007, 0.34, 0.007]} />
                <mesh position={[0, 0.02, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.055, 0.09, 0.055]} />
                {(
                  [
                    [0, 0.06, 0.02, 0.25, 0.1, 0.06],
                    [-0.04, 0.01, 0.03, 0.35, -0.4, 0.055],
                    [0.045, 0.0, 0.03, 0.3, 0.45, 0.055],
                    [-0.03, -0.06, 0.04, 0.4, -0.2, 0.05],
                    [0.035, -0.08, 0.04, 0.35, 0.3, 0.05],
                    [0.0, -0.14, 0.045, 0.45, 0.1, 0.045],
                  ] as const
                ).map(([lx, ly, lz, rx, rz, ls], li) => (
                  <mesh key={li} position={[lx, ly, lz]} rotation={[rx, li * 0.6, rz]} geometry={geos.sphere} material={res.bushGreen} scale={[ls, ls * 1.45, ls * 0.35]} />
                ))}
              </group>
            ))}
          </group>
        ))}

        {/* Small framed botanical prints & pinned vintage menu cards on protruding NW gallery niche wall (z=-6.66) */}
        <group position={[-21.48, 1.72, -6.65]}>
          <mesh geometry={geos.box} material={res.darkWalnut} scale={[0.26, 0.32, 0.03]} />
          <mesh position={[0, 0, 0.018]} geometry={geos.plane} material={res.creamWall} scale={[0.2, 0.26, 1]} />
          <mesh position={[0, 0, 0.022]} geometry={geos.sphere} material={res.bushGreen} scale={[0.055, 0.085, 0.006]} />
        </group>
        <group position={[-21.48, 1.32, -6.65]}>
          <mesh geometry={geos.box} material={res.darkWalnut} scale={[0.3, 0.25, 0.03]} />
          <mesh position={[0, 0, 0.018]} geometry={geos.plane} material={res.creamWall} scale={[0.24, 0.19, 1]} />
          <mesh position={[0, 0, 0.022]} geometry={geos.sphere} material={res.sofaBurgundy} scale={[0.07, 0.055, 0.006]} />
        </group>
        <mesh position={[-20.92, 1.54, -6.66]} geometry={geos.plane} material={res.whiteTrim} scale={[0.16, 0.22, 1]} />
        <mesh position={[-20.92, 1.24, -6.66]} geometry={geos.plane} material={res.whiteTrim} scale={[0.16, 0.22, 1]} />

        {/* Vintage Round Wall Clock tucked in the recessed NW corner just right of the arched doorway (zoom-ichigo-mid.png!) */}
        <group position={[-19.55, 2.68, -9.21]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.darkWalnut} scale={[0.19, 0.06, 0.19]} />
          <mesh position={[0, 0, 0.035]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.creamWall} scale={[0.145, 0.01, 0.145]} />
        </group>

        {/* 5-Door Mullioned Glass Dishware Cabinets along Recessed North Wall (x=-19.45..-14.25, z=-9.03) */}
        <mesh position={[-16.85, 1.24, -9.03]} geometry={geos.box} material={res.darkWalnut} scale={[5.2, 2.42, 0.56]} />
        <mesh position={[-16.85, 1.26, -8.73]} geometry={geos.plane} material={res.dishCabinetMat} scale={[5.08, 2.32, 1]} />

        {/* ---- ESPRESSO BAR COUNTER & EXACT 3-POST PERGOLA (z=-6.75, flush with NW Gallery Niche corner: real 2.0m workspace behind bar!) ---- */}
        {/* Molded Dark-Wood Espresso Bar Counter (x=-20.05..-14.55, length 5.50 m, starts right at outer step-back corner!) */}
        <mesh position={[-17.3, 0.52, -6.75]} geometry={geos.box} material={res.kissatenCounterMat} scale={[5.5, 1.04, 0.64]} />
        <mesh position={[-17.3, 1.06, -6.73]} geometry={geos.box} material={res.darkWalnut} scale={[5.64, 0.1, 0.76]} />
        <mesh position={[-17.3, 0.08, -6.73]} geometry={geos.box} material={res.darkWalnut} scale={[5.6, 0.16, 0.7]} />
        {/* Pour-over V60 coffee dripper, glass server pot & white cup on left end of bar */}
        <group position={[-19.62, 1.11, -6.73]}>
          <mesh position={[0, 0.08, 0]} geometry={geos.box} material={res.darkMetal} scale={[0.12, 0.16, 0.12]} />
          <mesh position={[0, 0.18, 0]} geometry={geos.cone} material={res.whiteTrim} scale={[0.07, 0.08, 0.07]} />
          <mesh position={[0.24, 0.04, 0.04]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.055, 0.06, 0.055]} />
          <mesh position={[0.42, 0.07, -0.02]} geometry={geos.cyl16} material={res.glassTint} scale={[0.065, 0.14, 0.065]} />
        </group>

        {/* Top horizontal pergola beam landing DIRECTLY into NW Gallery Niche wall at (-20.05, -6.75) -> NO left vertical post! */}
        <mesh position={[-16.45, 3.04, -6.75]} geometry={geos.box} material={res.darkWalnut} scale={[7.25, 0.15, 0.16]} />
        {/* Posts 1 & 2 standing ON TOP of the bar counter (y=1.08..3.04) + 2.60 m depth tie-beams back to recessed north wall */}
        {([-17.95, -15.6] as const).map((px, i) => (
          <group key={i}>
            <mesh position={[px, 2.06, -6.75]} geometry={geos.box} material={res.kissatenCounterMat} scale={[0.14, 1.98, 0.14]} />
            <mesh position={[px, 3.04, -8.05]} geometry={geos.box} material={res.darkWalnut} scale={[0.13, 0.14, 2.62]} />
          </group>
        ))}
        {/* Post 3 (far-east full-height corner post x=-12.85, y=0..3.10) + 2.60 m depth tie-beam + OPEN low east return half-wall */}
        <mesh position={[-12.85, 1.55, -6.75]} geometry={geos.box} material={res.kissatenCounterMat} scale={[0.15, 3.1, 0.15]} />
        <mesh position={[-12.85, 3.04, -8.05]} geometry={geos.box} material={res.darkWalnut} scale={[0.13, 0.14, 2.62]} />
        <mesh position={[-12.85, 0.46, -8.05]} geometry={geos.box} material={res.kissatenCounterMat} scale={[0.16, 0.92, 2.6]} />
        <mesh position={[-12.85, 0.94, -8.05]} geometry={geos.box} material={res.darkWalnut} scale={[0.22, 0.08, 2.66]} />

        {/* 4 Caged Industrial Pendant Lamps (2 over receding arch/stools + 2 in middle bay; NONE over Lea's bay!) */}
        {([-19.45, -18.65, -17.15, -16.32] as const).map((lx, i) => (
          <group key={i} position={[lx, 2.32, -6.75]}>
            <mesh position={[0, 0.36, 0]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.01, 0.72, 0.01]} />
            <mesh position={[0, 0.04, 0]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.045, 0.08, 0.045]} />
            <mesh position={[0, -0.01, 0]} geometry={geos.cone} material={res.darkMetal} scale={[0.18, 0.075, 0.18]} />
            <mesh position={[0, -0.095, 0]} geometry={geos.cyl16} material={res.warmGlow} scale={[0.05, 0.13, 0.05]} />
            <mesh position={[0, -0.165, 0]} geometry={geos.cyl8} material={res.brass} scale={[0.055, 0.015, 0.055]} />
          </group>
        ))}

        {/* 3 Sculpted Copper-Terracotta Barstools at open left end of Bar (clan4.jpg!) */}
        {([-19.62, -18.92, -18.22] as const).map((sx, i) => (
          <group key={i} position={[sx, 0, -6.08]}>
            <mesh position={[0, 0.025, 0]} geometry={geos.cone} material={res.chrome} scale={[0.24, 0.05, 0.24]} />
            <mesh position={[0, 0.38, 0]} geometry={geos.cyl8} material={res.chrome} scale={[0.026, 0.72, 0.026]} />
            <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.torus} material={res.chrome} scale={[0.38, 0.38, 0.18]} />
            <mesh position={[0, 0.74, 0]} geometry={geos.box} material={res.stoolTan} scale={[0.36, 0.065, 0.32]} />
            <mesh position={[0, 0.87, 0.14]} rotation={[0.14, 0, 0]} geometry={geos.box} material={res.stoolTan} scale={[0.36, 0.22, 0.055]} />
          </group>
        ))}

        {/* East Corner Side Cabinet + Draped White Tablecloth + 2 Teacups + Tall Gold-Fringed Vintage Bell Lamp (clan4.jpg right!) */}
        <group position={[-13.72, 0, -6.68]}>
          <mesh position={[-0.28, 0.44, 0]} geometry={geos.box} material={res.kissatenCounterMat} scale={[0.56, 0.88, 0.58]} />
          <mesh position={[0.28, 0.44, -0.24]} geometry={geos.box} material={res.darkWalnut} scale={[0.56, 0.88, 0.08]} />
          <mesh position={[0.28, 0.05, 0]} geometry={geos.box} material={res.darkWalnut} scale={[0.56, 0.08, 0.56]} />
          <mesh position={[0.28, 0.44, 0]} geometry={geos.box} material={res.darkWalnut} scale={[0.56, 0.05, 0.54]} />
          <mesh position={[0.54, 0.44, 0]} geometry={geos.box} material={res.kissatenCounterMat} scale={[0.06, 0.88, 0.58]} />
          {/* Draped white linen tablecloth with corner tails */}
          <mesh position={[0, 0.9, 0]} geometry={geos.box} material={res.whiteTrim} scale={[1.18, 0.06, 0.64]} />
          <mesh position={[0, 0.8, 0.32]} geometry={geos.box} material={res.whiteTrim} scale={[1.18, 0.22, 0.03]} />
          <mesh position={[-0.59, 0.71, 0.22]} rotation={[0, 0, 0.16]} geometry={geos.box} material={res.whiteTrim} scale={[0.04, 0.36, 0.24]} />
          <mesh position={[0.59, 0.71, 0.22]} rotation={[0, 0, -0.16]} geometry={geos.box} material={res.whiteTrim} scale={[0.04, 0.36, 0.24]} />
          {/* 2 White porcelain teacups on saucers */}
          {([-0.38, -0.18] as const).map((cxCup, k) => (
            <group key={k} position={[cxCup, 0.94, 0.06]}>
              <mesh position={[0, 0.008, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.065, 0.014, 0.065]} />
              <mesh position={[0, 0.042, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.044, 0.062, 0.044]} />
            </group>
          ))}
          {/* Refined Vintage Ornate Table Lamp with tall bell shade & scalloped gold fringe */}
          <group position={[0.28, 0.93, 0.02]}>
            <mesh position={[0, 0.03, 0]} geometry={geos.cyl16} material={res.darkWalnut} scale={[0.085, 0.05, 0.085]} />
            <mesh position={[0, 0.12, 0]} geometry={geos.sphere} material={res.brass} scale={[0.055, 0.08, 0.055]} />
            <mesh position={[0, 0.21, 0]} geometry={geos.cyl8} material={res.brass} scale={[0.026, 0.18, 0.026]} />
            <mesh position={[0, 0.35, 0]} geometry={geos.cone} material={res.lampShade} scale={[0.165, 0.19, 0.165]} />
            <mesh position={[0, 0.245, 0]} geometry={geos.cyl16} material={res.goldStar} scale={[0.165, 0.042, 0.165]} />
          </group>
        </group>

        {/* 3 Official Character Standees: Souka (155cm) & Yuki (180cm!) on WEST sofa wall, Lea (172cm) behind East lamp table */}
        <mesh position={[-21.55, 0.85, -2.3]} rotation={[0, Math.PI / 2 - 0.12, 0]} geometry={geos.plane} material={res.standees.souka} scale={[0.98, 1.66, 1]} />
        <mesh position={[-21.52, 0.96, -6.08]} rotation={[0, Math.PI / 2 + 0.15, 0]} geometry={geos.plane} material={res.standees.yuki} scale={[1.1, 1.9, 1]} />
        <mesh position={[-13.68, 0.94, -7.35]} geometry={geos.plane} material={res.standees.lea} scale={[1.06, 1.82, 1]} />
      </group>

      {/* ====================== 5. ZONE 4: 세이란 동우회 (서측·북서 개방 화이트 개이블 차고 + 클래식카, clan2.jpg & birdseye.jpg 정밀 재현) ====================== */}
      <group {...TAG("A33 세이란 동우회", "4. 벽돌 QR월·서측 개방 개이블 차고·블루 클래식카·CRT·괘종시계")}>
        {/* Left Warm Tan Brick Garden Wall + Gray Stone Coping Cap + 2 Concrete Planter Boxes + 3 QR Event Boards (zoom-seiran-left.png) */}
        <mesh position={[-14.72, 1.12, 4.9]} geometry={geos.box} material={res.brickMat} scale={[2.25, 2.24, 0.28]} />
        <mesh position={[-14.72, 2.27, 4.9]} geometry={geos.box} material={res.garageTrimGray} scale={[2.3, 0.08, 0.34]} />
        {/* 3 QR Notice Boards */}
        <mesh position={[-15.42, 1.48, 5.06]} geometry={geos.plane} material={res.qr1Mat} scale={[0.58, 0.82, 1]} />
        <mesh position={[-14.72, 1.48, 5.06]} geometry={geos.plane} material={res.qr2Mat} scale={[0.58, 0.82, 1]} />
        <mesh position={[-14.02, 1.48, 5.06]} geometry={geos.plane} material={res.qr3Mat} scale={[0.58, 0.82, 1]} />
        {/* 2 Rectangular Light-Gray Concrete Planter Boxes + dense multi-layered leafy shrubs (zoom-seiran-left.png) */}
        {([-15.26, -14.18] as const).map((pxBox, bi) => (
          <group key={bi} position={[pxBox, 0, 5.24]}>
            <mesh position={[0, 0.14, 0]} geometry={geos.box} material={res.garageTrimGray} scale={[0.98, 0.28, 0.36]} />
            {([-0.34, -0.14, 0.08, 0.3] as const).map((dx, si) => (
              <group key={si} position={[dx, 0.42 + (si % 2) * 0.08, (si % 2 === 0 ? 0.04 : -0.04)]}>
                <mesh geometry={geos.sphere} material={res.bushGreen} scale={[0.24, 0.28, 0.22]} />
                <mesh position={[0.06, 0.14, 0.05]} rotation={[0.2, si, 0.3]} geometry={geos.sphere} material={res.bushGreen} scale={[0.16, 0.2, 0.14]} />
              </group>
            ))}
          </group>
        ))}

        {/* White Vertical-Siding Gable-Roof Clubhouse / Garage (x = -13.6..-8.2, z = 0.55..5.3) */}
        {/* Staggered light-gray subway/brick-bond tile garage floor + dark perforated rubber threshold mat (zoom-seiran-mid.png) */}
        <mesh position={[-10.9, 0.028, 2.95]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.garageFloorMat} scale={[5.4, 4.8, 1]} />
        <mesh position={[-10.9, 0.032, 5.24]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.darkMetal} scale={[4.45, 0.24, 1]} />

        {/* WEST WALL (x=-13.55, facing Minato-ward!): WIDE OPEN PORTAL (z=1.08..4.76 OPEN per zoom-seiran-birdseye.png!) */}
        <mesh position={[-13.55, 1.55, 5.03]} geometry={geos.box} material={res.sidingMat} scale={[0.16, 3.1, 0.56]} />
        <mesh position={[-13.55, 1.55, 0.83]} geometry={geos.box} material={res.sidingMat} scale={[0.16, 3.1, 0.56]} />
        <mesh position={[-13.55, 2.86, 2.95]} geometry={geos.box} material={res.sidingMat} scale={[0.16, 0.48, 4.8]} />
        {/* Light-gray trim fascia & portal casing on West facade */}
        <mesh position={[-13.64, 3.06, 2.95]} geometry={geos.box} material={res.garageTrimGray} scale={[0.04, 0.1, 4.84]} />
        <mesh position={[-13.55, 2.6, 2.93]} geometry={geos.box} material={res.garageTrimGray} scale={[0.2, 0.08, 3.74]} />
        <mesh position={[-13.55, 1.32, 4.74]} geometry={geos.box} material={res.garageTrimGray} scale={[0.2, 2.64, 0.07]} />
        <mesh position={[-13.55, 1.32, 1.12]} geometry={geos.box} material={res.garageTrimGray} scale={[0.2, 2.64, 0.07]} />

        {/* EAST WALL (x=-8.25): White siding exterior + Dusty-blue interior + Dark walnut wainscot + Interior Door + 5 Pendulum Clocks! */}
        <mesh position={[-8.25, 1.55, 2.95]} geometry={geos.box} material={res.sidingMat} scale={[0.16, 3.1, 4.8]} />
        <mesh position={[-8.34, 1.55, 2.95]} geometry={geos.box} material={res.dustyBlueWall} scale={[0.04, 3.06, 4.66]} />
        <mesh position={[-8.37, 0.52, 2.95]} geometry={geos.box} material={res.darkWalnut} scale={[0.04, 1.04, 4.66]} />
        <mesh position={[-8.39, 1.05, 2.95]} geometry={geos.box} material={res.medWalnut} scale={[0.06, 0.06, 4.66]} />
        {/* Paneled Mauve-Walnut Interior Door near NE corner of East wall (zoom-seiran-right.png!) */}
        <group position={[-8.38, 0, 1.28]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh position={[0, 1.15, 0]} geometry={geos.box} material={res.mauveDoor} scale={[0.88, 2.3, 0.06]} />
          <mesh position={[0, 1.62, 0.036]} geometry={geos.plane} material={res.dustyBlueWall} scale={[0.62, 0.92, 1]} />
          <mesh position={[0, 0.54, 0.036]} geometry={geos.box} material={res.darkWalnut} scale={[0.62, 0.72, 0.02]} />
          <mesh position={[0.32, 1.04, 0.05]} geometry={geos.sphere} material={res.brass} scale={[0.04, 0.04, 0.04]} />
        </group>
        {/* 5 Ornate Dark-Mahogany Pendulum Wall Clocks on East Wall (zoom-seiran-right.png!) */}
        {(
          [
            [2.82, 2.12, 0.78],
            [2.9, 2.86, 0.72],
            [2.32, 2.55, 0.92],
            [2.1, 3.25, 0.95],
            [1.62, 2.24, 1.02],
          ] as const
        ).map(([cy, czClock, sc], i) => (
          <group key={i} position={[-8.4, cy, czClock]} rotation={[0, -Math.PI / 2, 0]} scale={[sc, sc, sc]}>
            {/* Teardrop mahogany upper clock dial & lower pendulum case */}
            <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.clockMahogany} scale={[0.2, 0.07, 0.2]} />
            <mesh position={[0, 0.14, 0.038]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.145, 0.01, 0.145]} />
            <mesh position={[0, 0.17, 0.046]} geometry={geos.box} material={res.darkMetal} scale={[0.015, 0.09, 0.008]} />
            <mesh position={[0.035, 0.14, 0.046]} geometry={geos.box} material={res.darkMetal} scale={[0.07, 0.015, 0.008]} />
            <mesh position={[0, -0.1, 0]} geometry={geos.box} material={res.clockMahogany} scale={[0.22, 0.34, 0.06]} />
            <mesh position={[0, -0.1, 0.034]} geometry={geos.box} material={res.darkWalnut} scale={[0.14, 0.24, 0.01]} />
            <mesh position={[0, -0.16, 0.042]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.brass} scale={[0.042, 0.01, 0.042]} />
          </group>
        ))}

        {/* SOUTH FRONT FACADE: Portal Jambs + Lintel + Crisp Light-Gray Architectural Trim (zoom-seiran-left/mid/right.png) */}
        <mesh position={[-13.25, 1.55, 5.3]} geometry={geos.box} material={res.sidingMat} scale={[0.68, 3.1, 0.16]} />
        <mesh position={[-8.55, 1.55, 5.3]} geometry={geos.box} material={res.sidingMat} scale={[0.68, 3.1, 0.16]} />
        <mesh position={[-10.9, 2.86, 5.3]} geometry={geos.box} material={res.sidingMat} scale={[5.45, 0.48, 0.18]} />
        {/* Light-gray corner pilasters, horizontal frieze strip & portal casing */}
        <mesh position={[-13.56, 1.55, 5.39]} geometry={geos.box} material={res.garageTrimGray} scale={[0.12, 3.12, 0.04]} />
        <mesh position={[-8.24, 1.55, 5.39]} geometry={geos.box} material={res.garageTrimGray} scale={[0.12, 3.12, 0.04]} />
        <mesh position={[-10.9, 3.06, 5.4]} geometry={geos.box} material={res.garageTrimGray} scale={[5.52, 0.11, 0.05]} />
        <mesh position={[-10.9, 2.6, 5.36]} geometry={geos.box} material={res.garageTrimGray} scale={[4.14, 0.08, 0.18]} />
        <mesh position={[-12.92, 1.32, 5.36]} geometry={geos.box} material={res.garageTrimGray} scale={[0.08, 2.64, 0.18]} />
        <mesh position={[-8.88, 1.32, 5.36]} geometry={geos.box} material={res.garageTrimGray} scale={[0.08, 2.64, 0.18]} />

        {/* Triangular Gable Pediments (South & North) + Pitched Roof Slopes */}
        <mesh position={[-10.9, 3.1, 5.3]} geometry={geos.gable} material={res.sidingMat} />
        <mesh position={[-10.9, 3.1, 0.6]} geometry={geos.gable} material={res.sidingMat} />
        <mesh position={[-12.35, 3.74, 2.95]} rotation={[0, 0, 0.455]} geometry={geos.box} material={res.whiteTrim} scale={[3.22, 0.14, 5.22]} />
        <mesh position={[-9.45, 3.74, 2.95]} rotation={[0, 0, -0.455]} geometry={geos.box} material={res.whiteTrim} scale={[3.22, 0.14, 5.22]} />

        {/* Tall White-Framed Multipane Arched Attic Window in South Gable (4×5 panes, zoom-seiran-mid.png) */}
        <group position={[-10.9, 3.56, 5.42]}>
          <mesh position={[0, 0.12, 0]} geometry={geos.box} material={res.garageTrimGray} scale={[0.66, 0.72, 0.04]} />
          <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.garageTrimGray} scale={[0.33, 0.04, 0.33]} />
          <mesh position={[0, 0.12, 0.025]} geometry={geos.box} material={res.whiteTrim} scale={[0.72, 0.04, 0.03]} />
          {([-0.16, 0, 0.16] as const).map((mx, i) => (
            <mesh key={i} position={[mx, 0.25, 0.028]} geometry={geos.box} material={res.whiteTrim} scale={[0.022, 0.96, 0.02]} />
          ))}
          {([-0.08, 0.12, 0.32, 0.5] as const).map((my, i) => (
            <mesh key={i} position={[0, my, 0.028]} geometry={geos.box} material={res.whiteTrim} scale={[0.64, 0.022, 0.02]} />
          ))}
        </group>

        {/* 2 Black Coach Lanterns flanking garage portal */}
        <CoachLantern pos={[-13.26, 2.34, 5.48]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />
        <CoachLantern pos={[-8.54, 2.34, 5.48]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />

        {/* Front White Stanchion Barrier Posts & Curved Draped Ropes (zoom-seiran-mid/right.png!) */}
        {([-12.88, -11.88, -10.88, -8.56] as const).map((sx, i) => (
          <group key={i} position={[sx, 0, 5.14]}>
            <mesh position={[0, 0.02, 0]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.14, 0.03, 0.14]} />
            <mesh position={[0, 0.46, 0]} geometry={geos.cyl8} material={res.whiteTrim} scale={[0.018, 0.9, 0.018]} />
          </group>
        ))}
        {/* Draped ropes between stanchion posts */}
        <mesh position={[-12.38, 0.88, 5.14]} geometry={geos.swag} material={res.whiteTrim} scale={[0.65, 0.35, 0.22]} />
        <mesh position={[-11.38, 0.88, 5.14]} geometry={geos.swag} material={res.whiteTrim} scale={[0.65, 0.35, 0.22]} />
        <mesh position={[-10.48, 0.86, 5.14]} geometry={geos.swag} material={res.whiteTrim} scale={[0.48, 0.35, 0.22]} />

        {/* NORTH BACK WALL (East half closed with dusty-blue wall, chalkboard, pinboard & CRT TV; West half OPEN onto street!) */}
        <mesh position={[-9.58, 1.55, 0.6]} geometry={geos.box} material={res.dustyBlueWall} scale={[2.68, 3.1, 0.16]} />
        <mesh position={[-9.58, 0.52, 0.7]} geometry={geos.box} material={res.darkWalnut} scale={[2.66, 1.04, 0.04]} />
        <mesh position={[-9.58, 1.05, 0.72]} geometry={geos.box} material={res.medWalnut} scale={[2.66, 0.06, 0.06]} />
        {/* Tokyo Chalkboard Map + Ornate Carved Top Crest (zoom-seiran-mid.png) */}
        <mesh position={[-10.02, 1.9, 0.72]} geometry={geos.plane} material={res.chalkboardMat} scale={[1.56, 1.06, 1]} />
        <mesh position={[-10.02, 2.46, 0.72]} geometry={geos.sphere} material={res.medWalnut} scale={[0.38, 0.12, 0.04]} />
        <mesh position={[-10.22, 2.44, 0.72]} geometry={geos.sphere} material={res.medWalnut} scale={[0.16, 0.07, 0.04]} />
        <mesh position={[-9.82, 2.44, 0.72]} geometry={geos.sphere} material={res.medWalnut} scale={[0.16, 0.07, 0.04]} />
        {/* Investigation Pinboard Clue Web right of Chalkboard (zoom-seiran-mid/right.png!) */}
        <mesh position={[-8.82, 1.78, 0.71]} geometry={geos.plane} material={res.seiranPinboardMat} scale={[0.88, 0.96, 1]} />
        {/* Wall-Mounted Chunky Retro Silver/Charcoal 4:3 CRT TV high on right (zoom-seiran-mid/right.png!) */}
        <group position={[-8.72, 2.72, 0.92]}>
          <mesh position={[0, 0, -0.08]} geometry={geos.box} material={res.darkMetal} scale={[0.62, 0.48, 0.42]} />
          <mesh position={[0, 0, 0.14]} geometry={geos.box} material={res.garageTrimGray} scale={[0.66, 0.52, 0.06]} />
          <mesh position={[0, 0.03, 0.178]} geometry={geos.plane} material={res.pillarSlate} scale={[0.52, 0.36, 1]} />
          <mesh position={[0, -0.2, 0.176]} geometry={geos.box} material={res.darkMetal} scale={[0.48, 0.05, 0.01]} />
        </group>

        {/* Interior Warm Walnut Café Table + Teacup + 2 Carved Spindle-Back Chairs behind Ren (zoom-seiran-mid.png & v1!) */}
        <group position={[-12.02, 0, 3.65]}>
          <mesh position={[0, 0.72, 0]} geometry={geos.box} material={res.medWalnut} scale={[0.86, 0.055, 0.58]} />
          <mesh position={[0, 0.66, 0]} geometry={geos.box} material={res.darkWalnut} scale={[0.76, 0.07, 0.48]} />
          {([-0.36, 0.36] as const).map((lx) =>
            ([-0.22, 0.22] as const).map((lz) => (
              <mesh key={`${lx}-${lz}`} position={[lx, 0.35, lz]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.025, 0.7, 0.025]} />
            )),
          )}
          {/* White teacup on saucer */}
          <mesh position={[-0.14, 0.76, 0.06]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.065, 0.015, 0.065]} />
          <mesh position={[-0.14, 0.79, 0.06]} geometry={geos.cyl16} material={res.whiteTrim} scale={[0.042, 0.055, 0.042]} />
          {/* 2 Spindle-back wooden chairs flanking table */}
          {([-0.52, 0.52] as const).map((cxChair, ci) => (
            <group key={ci} position={[cxChair, 0, 0]} rotation={[0, ci === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh position={[0, 0.44, 0]} geometry={geos.box} material={res.medWalnut} scale={[0.42, 0.045, 0.4]} />
              <mesh position={[0, 0.76, -0.18]} rotation={[-0.12, 0, 0]} geometry={geos.box} material={res.medWalnut} scale={[0.4, 0.62, 0.04]} />
              {([-0.16, 0.16] as const).map((clx) =>
                ([-0.15, 0.15] as const).map((clz) => (
                  <mesh key={`${clx}-${clz}`} position={[clx, 0.22, clz]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.02, 0.44, 0.02]} />
                )),
              )}
            </group>
          ))}
        </group>

        {/* SCULPTED ICONIC BLUE VINTAGE RETRO COUPE (Nissan Figaro / classic coupe style, zoom-seiran-mid/right.png!) */}
        <group position={[-9.48, 0, 4.02]} rotation={[0, -0.09, 0]} {...TAG("A33 세이란 동우회 클래식카", "4. 블루 빈티지 카 포토존")}>
          {/* Rounded metallic cornflower-blue lower body & sloped hood */}
          <mesh position={[0, 0.52, -0.15]} geometry={geos.box} material={res.carBlue} scale={[1.56, 0.56, 2.55]} />
          <mesh position={[0, 0.58, 1.05]} rotation={[0.14, 0, 0]} geometry={geos.box} material={res.carBlue} scale={[1.18, 0.44, 0.96]} />
          <mesh position={[0, 0.44, 1.44]} geometry={geos.cyl16} material={res.carBlue} scale={[0.76, 0.48, 0.24]} />
          {/* Left & Right Sculpted Raised Fender Pods housing the large round headlights */}
          {([-0.58, 0.58] as const).map((fx, i) => (
            <mesh key={i} position={[fx, 0.6, 1.02]} rotation={[Math.PI / 2 + 0.08, 0, 0]} geometry={geos.cyl16} material={res.carBlue} scale={[0.24, 1.08, 0.24]} />
          ))}
          {/* Tiny center dark nose emblem above grille */}
          <mesh position={[0, 0.66, 1.56]} geometry={geos.sphere} material={res.darkMetal} scale={[0.04, 0.055, 0.03]} />
          {/* Oval Chrome Honeycomb Grille with Corner Amber Turn Signals (pushed clean in front of nose at z=1.70!) */}
          <mesh position={[0, 0.42, 1.7]} geometry={geos.plane} material={res.carGrilleMat} scale={[0.98, 0.34, 1]} />
          {/* Sleek curved chrome front bumper */}
          <mesh position={[0, 0.21, 1.71]} geometry={geos.box} material={res.chrome} scale={[1.48, 0.085, 0.14]} />
          {/* 2 Large Deep-Set Dark-Rimmed Chrome Round Headlights (zoom-seiran-right.png!) */}
          {([-0.58, 0.58] as const).map((hx, i) => (
            <group key={i} position={[hx, 0.62, 1.58]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.chrome} scale={[0.21, 0.14, 0.21]} />
              <mesh position={[0, 0, 0.055]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.darkMetal} scale={[0.175, 0.06, 0.175]} />
              <mesh position={[0, 0, 0.085]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.glassTint} scale={[0.155, 0.02, 0.155]} />
            </group>
          ))}
          {/* Sloped Chrome-Framed Windshield + 2 Black Windshield Wipers */}
          <mesh position={[0, 1.06, 0.42]} rotation={[-0.36, 0, 0]} geometry={geos.box} material={res.glassTint} scale={[1.28, 0.54, 0.04]} />
          <mesh position={[-0.64, 1.06, 0.42]} rotation={[-0.36, 0, 0]} geometry={geos.box} material={res.chrome} scale={[0.05, 0.56, 0.05]} />
          <mesh position={[0.64, 1.06, 0.42]} rotation={[-0.36, 0, 0]} geometry={geos.box} material={res.chrome} scale={[0.05, 0.56, 0.05]} />
          <mesh position={[0, 1.31, 0.32]} geometry={geos.box} material={res.chrome} scale={[1.32, 0.05, 0.05]} />
          <mesh position={[-0.25, 0.84, 0.54]} rotation={[0, 0, -0.25]} geometry={geos.box} material={res.darkMetal} scale={[0.42, 0.02, 0.02]} />
          <mesh position={[0.22, 0.84, 0.54]} rotation={[0, 0, -0.25]} geometry={geos.box} material={res.darkMetal} scale={[0.42, 0.02, 0.02]} />
          {/* Cabin greenhouse & Two-Tone Silver-Cream Curved Roof */}
          <mesh position={[0, 1.08, -0.22]} geometry={geos.box} material={res.glassTint} scale={[1.32, 0.46, 1.24]} />
          <mesh position={[0, 1.34, -0.24]} geometry={geos.box} material={res.garageTrimGray} scale={[1.34, 0.12, 1.28]} />
          {/* Round Chrome Side Mirrors on both doors */}
          {([-0.82, 0.82] as const).map((mx, i) => (
            <group key={i} position={[mx, 0.92, 0.5]}>
              <mesh position={[mx > 0 ? -0.05 : 0.05, -0.04, 0]} geometry={geos.box} material={res.chrome} scale={[0.1, 0.03, 0.03]} />
              <mesh geometry={geos.sphere} material={res.garageTrimGray} scale={[0.08, 0.07, 0.07]} />
            </group>
          ))}
          {/* Plush Cream Bucket Seats with Headrests + Slim JDM Right-Hand-Drive Cream Steering Wheel */}
          {([-0.32, 0.32] as const).map((sx, i) => (
            <group key={i} position={[sx, 0.88, -0.14]}>
              <mesh geometry={geos.box} material={res.carCream} scale={[0.44, 0.4, 0.28]} />
              <mesh position={[0, 0.28, -0.04]} geometry={geos.box} material={res.carCream} scale={[0.24, 0.16, 0.14]} />
            </group>
          ))}
          <mesh position={[-0.32, 0.89, 0.32]} rotation={[0.42, 0, 0]} geometry={geos.torus} material={res.carCream} scale={[0.28, 0.28, 0.12]} />
          {/* 4 Black rubber wheels with chrome hubcaps */}
          {(
            [
              [-0.78, 0.27, 0.95],
              [0.78, 0.27, 0.95],
              [-0.78, 0.27, -0.92],
              [0.78, 0.27, -0.92],
            ] as const
          ).map(([wx, wy, wz], i) => (
            <group key={i} position={[wx, wy, wz]}>
              <mesh rotation={[0, 0, Math.PI / 2]} geometry={geos.cyl16} material={res.darkMetal} scale={[0.27, 0.18, 0.27]} />
              <mesh rotation={[0, 0, Math.PI / 2]} geometry={geos.cyl16} material={res.chrome} scale={[0.15, 0.2, 0.15]} />
            </group>
          ))}
        </group>

        {/* 3 Official Character Standees inside Seiran Garage (시라누이 렌, 루나, 케이코 마요이) */}
        <mesh position={[-12.62, 0.88, 4.48]} rotation={[0, 0.18, 0]} geometry={geos.plane} material={res.standees.ren} scale={[1.02, 1.72, 1]} />
        <mesh position={[-12.76, 0.84, 3.62]} rotation={[0, 0.26, 0]} geometry={geos.plane} material={res.standees.luna} scale={[0.96, 1.64, 1]} />
        <mesh position={[-10.22, 0.88, 1.48]} geometry={geos.plane} material={res.standees.mayoi} scale={[1.02, 1.72, 1]} />
      </group>

      {/* ====================== 6. ZONE 5: 특구청 인포메이션 & 포토부스 ====================== */}
      <group {...TAG("A33 특구청 인포·포토부스", "5. 특구청 개방 통로·우드 캐비닛·인포·포토부스")}>
        {/* Warm wood-plank floor in Special Ward Office (matching zoom-seiran-right.png & road-v1.png!) */}
        <mesh position={[-6.15, 0.025, 3.65]} rotation={[-Math.PI / 2, 0, 0]} geometry={geos.plane} material={res.oakFloorMat} scale={[4.1, 3.4, 1]} />
        {/* Open Ornate Dark-Walnut Doorway Arch on Left (x=-8.15..-6.68, OPEN straight onto the rear Tokyo crosswalk street per road-v1.png!) */}
        <mesh position={[-8.06, 1.48, 1.75]} geometry={geos.box} material={res.darkWalnut} scale={[0.24, 2.96, 0.24]} />
        <mesh position={[-6.72, 1.48, 1.75]} geometry={geos.box} material={res.darkWalnut} scale={[0.24, 2.96, 0.24]} />
        <mesh position={[-7.39, 2.88, 1.75]} geometry={geos.box} material={res.darkWalnut} scale={[1.64, 0.34, 0.28]} />
        <mesh position={[-7.39, 3.16, 1.75]} geometry={geos.box} material={res.dustyBlueWall} scale={[1.64, 0.28, 0.16]} />
        {/* Classic dusty-blue Special Ward Office back wall + dark-wood upper cornice + key/mail pigeonhole cabinet (x=-6.65..-4.1) */}
        <mesh position={[-5.38, 1.65, 1.75]} geometry={geos.box} material={res.dustyBlueWall} scale={[2.6, 3.3, 0.16]} />
        <mesh position={[-6.15, 3.24, 1.84]} geometry={geos.box} material={res.darkWalnut} scale={[4.16, 0.22, 0.2]} />
        <mesh position={[-5.45, 1.2, 2.08]} geometry={geos.box} material={res.darkWalnut} scale={[2.35, 2.38, 0.46]} />
        <mesh position={[-5.45, 1.2, 2.33]} geometry={geos.plane} material={res.pigeonholeMat} scale={[2.25, 2.28, 1]} />
        {/* Matching vintage black streetlamp & directional signpost on north edge of back alley visible through open doorway (road-v1.png!) */}
        <group position={[-7.78, 0, -1.65]}>
          <mesh position={[0, 0.14, 0]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.12, 0.28, 0.12]} />
          <mesh position={[0, 1.15, 0]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.04, 2.25, 0.04]} />
          <mesh position={[0, 2.32, 0]} geometry={geos.cyl8} material={res.warmGlow} scale={[0.08, 0.2, 0.08]} />
          <mesh position={[0, 2.46, 0]} geometry={geos.cone} material={res.darkMetal} scale={[0.14, 0.12, 0.14]} />
          <mesh position={[0, 1.88, 0.05]} rotation={[Math.PI / 2, 0, 0]} geometry={geos.cyl16} material={res.hoshiBlue} scale={[0.14, 0.03, 0.14]} />
          <mesh position={[0.25, 1.54, 0.04]} geometry={geos.box} material={res.whiteTrim} scale={[0.64, 0.14, 0.03]} />
          <mesh position={[-0.18, 1.32, 0.04]} geometry={geos.box} material={res.whiteTrim} scale={[0.56, 0.14, 0.03]} />
        </group>

        {/* BLOOMING CHERRY BLOSSOM TREE (벚나무) in Warm-Wood Raised Planter Bench in the North Courtyard Plaza (inferred from road-clan2.png right planter + sakura canopy & road-v1.png!) */}
        <group position={[-8.6, 0, -5.5]} {...TAG("A33 벚나무 광장", "5. 세이란·특구청 북측 벚나무 & 우드 플랜터 벤치")}>
          {/* Square warm-wood raised planter box + seating rim + dark soil bed */}
          <mesh position={[0, 0.34, 0]} geometry={geos.box} material={res.medWalnut} scale={[2.2, 0.68, 2.2]} />
          <mesh position={[0, 0.7, 0]} geometry={geos.box} material={res.lightOak} scale={[2.42, 0.08, 2.42]} />
          <mesh position={[0, 0.68, 0]} geometry={geos.box} material={res.darkWalnut} scale={[1.95, 0.06, 1.95]} />
          {/* Sculpted multi-forking dark-bark cherry tree trunk & organic branches */}
          <mesh position={[0, 1.55, 0]} rotation={[0.04, 0, -0.05]} geometry={geos.cyl16} material={res.darkWalnut} scale={[0.22, 1.85, 0.2]} />
          <mesh position={[-0.45, 2.55, 0.32]} rotation={[0.42, 0, 0.62]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.12, 1.55, 0.11]} />
          <mesh position={[0.48, 2.62, -0.22]} rotation={[-0.35, 0, -0.58]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.11, 1.48, 0.1]} />
          <mesh position={[0.1, 2.75, 0.45]} rotation={[0.55, 0, -0.15]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.1, 1.38, 0.1]} />
          <mesh position={[-0.32, 2.82, -0.42]} rotation={[-0.48, 0, 0.38]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.1, 1.42, 0.09]} />
          {/* Graceful overhanging western branch extending toward Seiran's rear opening (peeking into clan2.jpg!) */}
          <mesh position={[-1.25, 2.95, 0.95]} rotation={[0.52, 0.3, 0.88]} geometry={geos.cyl8} material={res.darkWalnut} scale={[0.075, 1.55, 0.07]} />
          {/* Delicate organic sakura blossom clusters (~40 layered small flower puffs in 3 blush-pink/ivory tones!) */}
          {Array.from({ length: 42 }, (_, bi) => {
            // Deterministic golden-angle phyllotaxis canopy distribution + western overhang branch toward Seiran opening
            const isOverhang = bi >= 34;
            const t = isOverhang ? (bi - 34) / 8 : bi / 34;
            const ang = bi * 2.39996;
            const r = isOverhang ? 0.35 + t * 0.65 : 0.28 + Math.sqrt(t) * 1.48;
            const bx = isOverhang ? -1.15 - t * 0.95 + Math.cos(ang) * 0.28 : Math.cos(ang) * r * 1.12;
            const bz = isOverhang ? 0.72 + t * 0.85 + Math.sin(ang) * 0.25 : Math.sin(ang) * r * 1.02;
            const by = isOverhang
              ? 3.12 - t * 0.42 + Math.sin(bi * 1.7) * 0.16
              : 3.18 + (1 - t) * 0.92 + Math.sin(bi * 1.9) * 0.26;
            const sc = isOverhang ? 0.24 + (bi % 3) * 0.065 : 0.28 + (bi % 4) * 0.068;
            const mat = bi % 7 === 0 ? res.whiteTrim : bi % 2 === 0 ? res.sakuraPink : res.pinkPlush;
            return (
              <mesh
                key={bi}
                position={[bx, by, bz]}
                rotation={[bi * 0.4, bi * 0.7, bi * 0.3]}
                geometry={geos.sphere}
                material={mat}
                scale={[sc * 1.22, sc * 0.86, sc * 1.12]}
              />
            );
          })}
          {/* Subtle scattered fallen pink sakura petals on the dark courtyard floor around the planter */}
          {(
            [
              [-1.45, 0.025, 1.25],
              [-1.78, 0.025, 0.82],
              [-1.22, 0.025, 1.62],
              [1.38, 0.025, 1.15],
              [1.55, 0.025, -0.95],
              [-0.85, 0.025, 1.48],
              [0.42, 0.025, 1.52],
              [-1.58, 0.025, -1.12],
            ] as const
          ).map(([pxp, pyp, pzp], pi) => (
            <mesh
              key={pi}
              position={[pxp, pyp, pzp]}
              rotation={[-Math.PI / 2, 0, pi * 0.9]}
              geometry={geos.plane}
              material={pi % 2 === 0 ? res.sakuraPink : res.pinkPlush}
              scale={[0.14, 0.08, 1]}
            />
          ))}
        </group>
        {/* Front reception desk + warm glowing table lamp */}
        <mesh position={[-5.55, 0.56, 4.25]} geometry={geos.box} material={res.darkWalnut} scale={[2.35, 1.12, 0.96]} />
        <mesh position={[-5.55, 0.56, 4.75]} geometry={geos.plane} material={res.receptionDeskMat} scale={[2.3, 1.06, 1]} />
        <TableLamp pos={[-4.7, 1.12, 4.25]} geos={geos} brass={res.brass} lampShade={res.lampShade} />

        {/* Photo Booth / Kiosk Pavilion (x = -4.1..-2.6, z = 2.2..5.3, view-1.webp & view-4.webp left) */}
        <mesh position={[-3.35, 1.62, 3.75]} geometry={geos.box} material={res.warmWhiteWall} scale={[1.55, 3.24, 3.1]} />
        {/* Dark walnut wainscoting lower band */}
        <mesh position={[-3.35, 0.52, 3.75]} geometry={geos.box} material={res.darkWalnut} scale={[1.59, 1.04, 3.14]} />
        {/* South face red-framed illuminated portrait photo kiosk window (dedicated 360×752 portrait texture -> 0% squash!) */}
        <mesh position={[-3.35, 1.42, 5.33]} geometry={geos.box} material={res.redAccent} scale={[1.15, 2.25, 0.06]} />
        <mesh position={[-3.35, 1.42, 5.37]} geometry={geos.plane} material={res.photoBoothScreenMat} scale={[0.98, 2.05, 1]} />
        {/* East face facing Main Stage: Astrae Oratio logo + 2 black coach lanterns (view-4.webp far left!) */}
        <mesh position={[-2.55, 2.22, 3.75]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.photoBoothLogoMat} scale={[2.1, 1.25, 1]} />
        <CoachLantern pos={[-2.48, 2.3, 4.78]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />
        <CoachLantern pos={[-2.48, 2.3, 2.72]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />

        {/* Wooden open-grid lattice partition + green planter strip north of photo booth (view-4.webp left, full expanded depth) */}
        <mesh position={[-2.58, 0.42, -3.55]} geometry={geos.box} material={res.darkWalnut} scale={[0.35, 0.84, 11.4]} />
        {([-8.5, -7.2, -5.9, -4.6, -3.3, -2.0, -0.7, 0.6, 1.9] as const).map((pz, i) => (
          <group key={i} position={[-2.58, 0, pz]}>
            <mesh position={[0, 1.75, 0]} geometry={geos.box} material={res.darkWalnut} scale={[0.08, 3.3, 0.08]} />
            <mesh position={[0.16, 0.96, 0]} geometry={geos.sphere} material={res.bushGreen} scale={[0.28, 0.24, 0.44]} />
          </group>
        ))}
        {[1.45, 2.25, 3.05].map((ly, i) => (
          <mesh key={i} position={[-2.58, ly, -3.55]} geometry={geos.box} material={res.darkWalnut} scale={[0.06, 0.07, 11.4]} />
        ))}
      </group>

      {/* ============================ 7. ZONE 6: 메인 스테이지 (TOKYO 1889) ============================ */}
      <group {...TAG("A33 메인 스테이지 (TOKYO 1889)", "6. 대형 LED·기둥·72석 객석")}>
        {/* Raised stage deck + 2 front steps (set back cleanly in expanded 15.4m depth) */}
        <mesh position={[3.2, 0.24, -7.3]} geometry={geos.box} material={res.stageCharcoal} scale={[10.2, 0.48, 4.0]} />
        <mesh position={[3.2, 0.16, -5.12]} geometry={geos.box} material={res.stageCharcoal} scale={[9.8, 0.32, 0.38]} />
        <mesh position={[3.2, 0.08, -4.76]} geometry={geos.box} material={res.stageCharcoal} scale={[9.8, 0.16, 0.36]} />

        {/* Giant TOKYO 1889 LED Screen (7.5 m × 3.9 m, view-4.webp) */}
        <mesh position={[3.2, 2.58, -9.15]} geometry={geos.box} material={res.darkMetal} scale={[7.7, 4.1, 0.24]} />
        <mesh position={[3.2, 2.58, -9.01]} geometry={geos.plane} material={res.stageLedMat} scale={[7.5, 3.9, 1]} />

        {/* Two monumental charcoal flanking pillars with silver star emblems & black coach lanterns */}
        {([-1.25, 7.65] as const).map((px, i) => (
          <group key={i} position={[px, 2.4, -8.95]}>
            <mesh geometry={geos.box} material={res.pillarSlate} scale={[1.25, 4.78, 0.62]} />
            <mesh position={[0, 2.38, 0.04]} geometry={geos.box} material={res.darkMetal} scale={[1.38, 0.16, 0.72]} />
            {/* Silver 4-point star emblem on pillar */}
            <mesh position={[0, 1.38, 0.33]} rotation={[0, 0, Math.PI / 4]} geometry={geos.box} material={res.whiteTrim} scale={[0.32, 0.32, 0.03]} />
            <mesh position={[0, 1.38, 0.34]} geometry={geos.box} material={res.whiteTrim} scale={[0.42, 0.1, 0.03]} />
            <mesh position={[0, 1.38, 0.34]} geometry={geos.box} material={res.whiteTrim} scale={[0.1, 0.42, 0.03]} />
            <CoachLantern pos={[0, 0.72, 0.38]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />
          </group>
        ))}
      </group>

      {/* =================== 8. ZONE 7: 게임 시연존 (모바일 30대 + 3단 계단식 PC 50대) =================== */}
      <group {...TAG("A33 게임 시연존", "7. 모바일 30대·3단 PC 50대·영지선언 벽면")}>
        {/* North Back Wall (z = -9.45) & East Wall (x = 24.8, backing onto Hoshi Goods Shop, full 14.9m depth!) */}
        {/* North wall: lower walnut wainscoting + upper white architectural paneling + crown */}
        <mesh position={[16.8, 0.92, -9.45]} geometry={geos.box} material={res.medWalnut} scale={[16.1, 1.84, 0.2]} />
        <mesh position={[16.8, 3.1, -9.45]} geometry={geos.box} material={res.warmWhiteWall} scale={[16.1, 2.52, 0.2]} />
        <mesh position={[16.8, 4.38, -9.45]} geometry={geos.box} material={res.medWalnut} scale={[16.2, 0.18, 0.28]} />
        {/* 2 Large "領域宣言" Banners on North Wall (view-5.webp) */}
        <mesh position={[13.2, 3.12, -9.32]} geometry={geos.plane} material={res.domBlueMat} scale={[5.2, 2.08, 1]} />
        <mesh position={[19.8, 3.12, -9.32]} geometry={geos.plane} material={res.domPinkMat} scale={[5.2, 2.08, 1]} />

        {/* East wall: lower walnut wainscoting + upper white paneling + 3 monochrome graphic panels */}
        <mesh position={[24.82, 0.92, -2.0]} geometry={geos.box} material={res.medWalnut} scale={[0.24, 1.84, 14.9]} />
        <mesh position={[24.82, 3.1, -2.0]} geometry={geos.box} material={res.warmWhiteWall} scale={[0.24, 2.52, 14.9]} />
        <mesh position={[24.82, 4.38, -2.0]} geometry={geos.box} material={res.medWalnut} scale={[0.34, 0.18, 15.0]} />
        {/* 3 East-wall panels facing WEST (-x) into the PC Demo Zone (view-5.webp) */}
        <mesh position={[24.67, 3.12, -6.5]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.demoDiagMat} scale={[4.2, 2.2, 1]} />
        <mesh position={[24.67, 3.12, -2.0]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.demoCenterMat} scale={[4.2, 2.2, 1]} />
        <mesh position={[24.67, 3.12, 2.5]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.demoDiagMat} scale={[4.2, 2.2, 1]} />

        {/* Wall sconces on Demo Zone walls + twin lanterns on Hoshi south corner wall (zoom-hoshi-left.png!) */}
        <CoachLantern pos={[9.6, 3.1, -9.3]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />
        <CoachLantern pos={[16.5, 3.1, -9.3]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />
        <CoachLantern pos={[23.4, 3.1, -9.3]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />
        <CoachLantern pos={[24.48, 3.1, 5.55]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />
        <CoachLantern pos={[25.02, 3.1, 5.55]} geos={geos} darkMetal={res.darkMetal} warmGlow={res.warmGlow} />

        {/* West Taupe Wooden Guardrail separating Main Stage & Mobile Demo Zone (view-4, view-5) */}
        <mesh position={[8.9, 0.92, -2.15]} geometry={geos.box} material={res.railTaupe} scale={[0.12, 0.1, 14.1]} />
        {([-8.8, -6.8, -4.8, -2.8, -0.8, 1.2, 3.2, 4.8] as const).map((rz, i) => (
          <mesh key={i} position={[8.9, 0.46, rz]} geometry={geos.box} material={res.railTaupe} scale={[0.1, 0.92, 0.1]} />
        ))}

        {/* 3 Long Light-Oak Mobile Demo Tables (view-5.webp left, 3.1m each across full depth!) */}
        {([-6.65, -2.7, 1.25] as const).map((tz, i) => (
          <group key={i} position={[11.35, 0, tz]}>
            <mesh position={[0, 0.74, 0]} geometry={geos.box} material={res.lightOak} scale={[1.18, 0.08, 3.15]} />
            <mesh position={[0, 0.37, -1.46]} geometry={geos.box} material={res.lightOak} scale={[1.1, 0.74, 0.08]} />
            <mesh position={[0, 0.37, 1.46]} geometry={geos.box} material={res.lightOak} scale={[1.1, 0.74, 0.08]} />
          </group>
        ))}

        {/* 3-Tier Stepped Stadium PC Demo Risers (rising West -> East, full 11.7m length, view-5.webp) */}
        <mesh position={[15.4, 0.14, -2.65]} geometry={geos.box} material={res.riserBrown} scale={[3.2, 0.28, 11.7]} />
        <mesh position={[18.6, 0.36, -2.65]} geometry={geos.box} material={res.riserBrown} scale={[3.2, 0.72, 11.7]} />
        <mesh position={[21.8, 0.58, -2.65]} geometry={geos.box} material={res.riserBrown} scale={[3.2, 1.16, 11.7]} />
        {/* Tier divider safety rails */}
        <mesh position={[13.82, 0.95, -2.65]} geometry={geos.box} material={res.railTaupe} scale={[0.08, 0.08, 11.7]} />
        <mesh position={[17.02, 1.38, -2.65]} geometry={geos.box} material={res.railTaupe} scale={[0.08, 0.08, 11.7]} />
        <mesh position={[20.22, 1.82, -2.65]} geometry={geos.box} material={res.railTaupe} scale={[0.08, 0.08, 11.7]} />

        {/* 2 Front Reception Desks with 4-point star emblem & glowing table lamps (view-5.webp foreground) */}
        {([11.4, 18.4] as const).map((dx, i) => (
          <group key={i} position={[dx, 0, 4.52]}>
            <mesh position={[0, 0.56, 0]} geometry={geos.box} material={res.medWalnut} scale={[2.5, 1.12, 0.92]} />
            <mesh position={[0, 0.56, 0.47]} geometry={geos.plane} material={res.receptionDeskMat} scale={[2.46, 1.08, 1]} />
            <TableLamp pos={[0.85, 1.12, 0]} geos={geos} brass={res.brass} lampShade={res.lampShade} />
          </group>
        ))}
      </group>

      {/* ==================== 9. ZONE 8: THE HOSHI OFFICIAL STORE 굿즈샵 (동측 +x, 물리 드레이핑 커튼·스웨그·1:1 비율 리폼) ==================== */}
      <group {...TAG("A33 THE HOSHI 굿즈샵", "8. 물리 드레이핑 화이트 스웨그·이중 타이백 커튼·마퀴·2열 카운터·유리 쇼케이스")}>
        {/* Theatrical Backdrop Mural facing EAST (+x) on the east side of the Demo Zone wall (2048×582 = 3.519 matching 14.70×4.18!) */}
        <mesh position={[24.98, 2.1, -2.0]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.hoshiBackMat} scale={[14.7, 4.18, 1]} />
        {/* Top Dark-Walnut Theater Valance Header Beam crowning the curtains & draped swags */}
        <mesh position={[25.16, 4.28, -2.0]} geometry={geos.box} material={res.medWalnut} scale={[0.42, 0.36, 15.05]} />

        {/* 6 FULL DRAPED 3D PLEATED WHITE THEATER SWAGS anchored flush to the top beam (y=4.14, concentric catenary folds, ZERO overlap with curtains!) */}
        {([-7.35, -5.5, -3.65, -0.15, 1.75, 3.58] as const).map((szSwag, i) => (
          <mesh
            key={i}
            position={[25.05, 4.14, szSwag]}
            rotation={[0, Math.PI / 2, 0]}
            geometry={geos.theaterSwag}
            material={res.hoshiSheer}
          />
        ))}

        {/* GRAND PHYSICS-DRAPED TIED-BACK DOUBLE CURTAINS at South (+z=5.32) & North (-z=-9.32) corners (strict Z-layer separation -> ZERO clipping!) */}
        {(
          [
            [5.32, 1],
            [-9.32, -1],
          ] as const
        ).map(([czEdge, dir], i) => (
          <group key={i} position={[25.02, 2.08, czEdge]} rotation={[0, Math.PI / 2, 0]} scale={[dir, 1, 1]}>
            {/* Soft ivory-white inner sheer curtain cleanly BEHIND the blue drape (z=0.0, gentle pleats peeking along inner edge!) */}
            <mesh position={[0.08, 0, 0.0]} geometry={geos.tiedCurtainInner} material={res.hoshiSheer} />
            {/* Wide periwinkle-blue outer theater curtain cleanly IN FRONT (z=0.18 -> strictly clear of sheer & swags!) */}
            <mesh position={[0, 0, 0.18]} geometry={geos.tiedCurtainOuter} material={res.hoshiCurtain} />
            {/* Curved diagonal fabric tie-back sash hugging the pinched outer curtain waist */}
            <mesh position={[0, -0.33, 0.19]} geometry={geos.tieSash} material={res.hoshiBlue} />
          </group>
        ))}

        {/* 6 Large Sculpted Golden 5-Point Stars pinned right at the gathered swag peaks along the valance beam */}
        {([-8.25, -6.42, -4.58, 0.8, 2.68, 4.5] as const).map((sz, i) => (
          <mesh key={i} position={[25.44, 4.16, sz]} rotation={[0, Math.PI / 2, 0]} geometry={geos.star} material={res.goldStar} scale={[1.28, 1.28, 1.28]} />
        ))}

        {/* Crowning Crested Marquee Sign: "THE HOSHI OFFICIAL STORE / 굿즈샵" (zoom-hoshi-right.png center top) */}
        <mesh position={[25.48, 3.84, -1.95]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.hoshiMarqueeMat} scale={[3.05, 2.15, 1]} />

        {/* BACK ROW: Long 6-Bay White & Gold-Star Sales Counter (x=26.42, z=-8.75..+2.85, 0% star distortion!) */}
        <group position={[26.42, 0, -2.95]}>
          <mesh position={[0, 0.5, 0]} geometry={geos.box} material={res.whiteTrim} scale={[0.92, 1.0, 11.6]} />
          <mesh position={[0, 1.02, 0]} geometry={geos.box} material={res.whiteTrim} scale={[1.02, 0.06, 11.68]} />
          <mesh position={[0, 0.07, 0]} geometry={geos.box} material={res.hoshiBlue} scale={[0.94, 0.14, 11.62]} />
          <mesh position={[0.468, 0.5, 0]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.hoshiCounterLongMat} scale={[11.58, 1.0, 1]} />
        </group>

        {/* FRONT ROW: 2-Bay Order-Form Writing Counter + 4 Pen/Order-Pad Trays (x=27.95, z=-0.75..+2.95) */}
        <group position={[27.95, 0, 1.1]} {...TAG("A33 굿즈샵 주문서 작성대", "8. 전면 2베이 작성 카운터·펜 트레이")}>
          <mesh position={[0, 0.48, 0]} geometry={geos.box} material={res.whiteTrim} scale={[0.76, 0.96, 3.7]} />
          <mesh position={[0, 0.98, 0]} geometry={geos.box} material={res.whiteTrim} scale={[0.88, 0.06, 3.8]} />
          <mesh position={[0, 0.07, 0]} geometry={geos.box} material={res.hoshiBlue} scale={[0.78, 0.14, 3.72]} />
          <mesh position={[0.388, 0.48, 0]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.hoshiCounterShortMat} scale={[3.68, 0.96, 1]} />
          <mesh position={[-0.388, 0.48, 0]} rotation={[0, -Math.PI / 2, 0]} geometry={geos.plane} material={res.hoshiCounterShortMat} scale={[3.68, 0.96, 1]} />
          {([-1.35, -0.45, 0.45, 1.35] as const).map((tzTray, ti) => (
            <group key={ti} position={[0, 1.02, tzTray]}>
              <mesh position={[-0.08, 0.02, -0.06]} geometry={geos.box} material={res.darkMetal} scale={[0.14, 0.04, 0.12]} />
              <mesh position={[0.04, 0.045, 0.04]} geometry={geos.cyl8} material={res.darkMetal} scale={[0.032, 0.09, 0.032]} />
              <mesh position={[0.04, 0.08, 0.04]} rotation={[0.18, 0, 0.1]} geometry={geos.cyl8} material={res.whiteTrim} scale={[0.008, 0.12, 0.008]} />
              <mesh position={[0.05, 0.08, 0.06]} rotation={[-0.15, 0, -0.14]} geometry={geos.cyl8} material={res.hoshiBlue} scale={[0.008, 0.12, 0.008]} />
              <mesh position={[-0.12, 0.015, 0.08]} geometry={geos.box} material={res.lampShade} scale={[0.16, 0.018, 0.12]} />
            </group>
          ))}
        </group>

        {/* SOUTH-EAST FRONT GLASS MERCHANDISE DISPLAY SHOWCASE with Chamfered Sparkle Corner & Aspect-Matched Official Goods Easels */}
        <group position={[26.52, 0, 4.28]} {...TAG("A33 굿즈샵 유리 쇼케이스", "8. 전면 굿즈 전시 쇼케이스")}>
          <mesh position={[0, 0.5, 0]} geometry={geos.box} material={res.whiteTrim} scale={[2.0, 1.0, 1.56]} />
          <mesh position={[0, 1.02, 0]} geometry={geos.box} material={res.whiteTrim} scale={[2.12, 0.06, 1.68]} />
          <mesh position={[0, 0.07, 0]} geometry={geos.box} material={res.hoshiBlue} scale={[2.04, 0.14, 1.6]} />
          {/* Aspect-matched 1:1 octagonal gold-star counter panels on East (+x) and South (+z) sides */}
          <mesh position={[1.008, 0.5, 0]} rotation={[0, Math.PI / 2, 0]} geometry={geos.plane} material={res.hoshiCounterEastMat} scale={[1.48, 0.98, 1]} />
          <mesh position={[0, 0.5, 0.788]} geometry={geos.plane} material={res.hoshiCounterSouthMat} scale={[1.92, 0.98, 1]} />
          {/* Chamfered 45° SE Corner Bevel Pilaster with 3 Vertical Golden 4-Point Sparkles (✦ ✦ ✦) */}
          <group position={[0.98, 0.5, 0.76]} rotation={[0, Math.PI / 4, 0]}>
            <mesh position={[0, 0, 0]} geometry={geos.box} material={res.whiteTrim} scale={[0.3, 1.0, 0.16]} />
            <mesh position={[0, -0.43, 0.01]} geometry={geos.box} material={res.hoshiBlue} scale={[0.32, 0.14, 0.18]} />
            {([0.24, 0.0, -0.24] as const).map((sy, si) => (
              <group key={si} position={[0, sy, 0.088]}>
                <mesh rotation={[0, 0, Math.PI / 4]} geometry={geos.box} material={res.goldStar} scale={[0.075, 0.075, 0.015]} />
              </group>
            ))}
          </group>
          {/* Frameless transparent glass vitrine hood */}
          <mesh position={[0, 1.28, 0]} geometry={geos.box} material={res.glassTint} scale={[1.92, 0.46, 1.48]} />
          {/* Tilted Official Goods Display Easels matched 1:1 to exact texture aspect ratios (0% stretch!) */}
          <mesh position={[-0.5, 1.22, -0.15]} rotation={[-0.38, 0.1, 0]} geometry={geos.plane} material={res.demoCenterMat} scale={[0.52, 0.27, 1]} />
          <mesh position={[0.04, 1.24, -0.12]} rotation={[-0.38, 0.02, 0]} geometry={geos.plane} material={res.hoshiMarqueeMat} scale={[0.44, 0.31, 1]} />
          <mesh position={[0.55, 1.24, -0.14]} rotation={[-0.38, -0.12, 0]} geometry={geos.plane} material={res.ticketKvMat} scale={[0.46, 0.32, 1]} />
          {([-0.55, -0.25, 0.15, 0.48] as const).map((gx, gi) => (
            <mesh key={gi} position={[gx, 1.12, 0.32]} rotation={[-0.25, 0, 0]} geometry={geos.box} material={gi % 2 === 0 ? res.whiteTrim : res.hoshiBlue} scale={[0.14, 0.16, 0.025]} />
          ))}
        </group>
      </group>

      {/* ======================================= INSTANCED DETAILS ======================================= */}
      <InstancedMeshes items={instances.stageChairSeats} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 스테이지 객석 의자", "6. 메인 스테이지")} />
      <InstancedMeshes items={instances.stageChairBacks} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 스테이지 객석 의자", "6. 메인 스테이지")} />
      <InstancedMeshes items={instances.stageChairLegs} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 스테이지 객석 의자", "6. 메인 스테이지")} />
      <InstancedMeshes items={instances.mobChairWood} geometry={geos.box} material={res.lightOak} tag={TAG("A33 모바일 시연 의자", "7. 모바일 시연존")} />
      <InstancedMeshes items={instances.mobPhoneBodies} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 모바일 시연 기기", "7. 모바일 시연존")} />
      <InstancedMeshes items={instances.mobPhoneScreens} geometry={geos.box} material={res.screenGlow} tag={TAG("A33 모바일 시연 화면", "7. 모바일 시연존")} />
      <InstancedMeshes items={instances.pcDesks} geometry={geos.box} material={res.medWalnut} tag={TAG("A33 PC 시연 책상", "7. 3단 PC 시연존")} />
      <InstancedMeshes items={instances.pcMonitors} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 PC 시연 모니터", "7. 3단 PC 시연존")} />
      <InstancedMeshes items={instances.pcScreens} geometry={geos.box} material={res.screenGlow} tag={TAG("A33 PC 시연 화면", "7. 3단 PC 시연존")} />
      <InstancedMeshes items={instances.pcKeyboards} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 PC 시연 키보드", "7. 3단 PC 시연존")} />
      <InstancedMeshes items={instances.pcChairBodies} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 PC 게이밍 의자", "7. 3단 PC 시연존")} />
      <InstancedMeshes items={instances.pcChairBases} geometry={geos.cyl8} material={res.darkMetal} tag={TAG("A33 PC 게이밍 의자", "7. 3단 PC 시연존")} />
      <InstancedMeshes items={instances.cinemaSpots} geometry={geos.box} material={res.darkMetal} tag={TAG("A33 상영관 조명", "1. 아키나 괴담 연구소")} />
    </group>
  );
};
