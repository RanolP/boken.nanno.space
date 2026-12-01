import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { makeBounceFaceTexture, makeHairTexture } from "./a12Textures";
import { debug } from "./DebugInspector";

const TAG = (what: string) =>
  debug({
    what,
    source: "임의",
    ref: "booth A12 (6 에어바운스)",
    component: "A12AirBounces.tsx",
    note: "브라운더스트2 AGF 2026 공식 3D 조감도 16배 확대 기준 (에어바운스 깊이에서 약 44 px/m)",
  });

type V3 = [number, number, number];

/** Props for a unit-sphere mesh stretched into a limb from `a` to `b` with radius `r` (rounded at both ends). */
const limb = (a: V3, b: V3, r: number) => {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const len = d.length();
  return {
    position: A.clone().add(B).multiplyScalar(0.5),
    quaternion: new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      d.normalize(),
    ),
    scale: [r * 2, len + r * 2, r * 2] as V3,
  };
};

/** A lathe from (radius, height) pairs; `gap` leaves an opening of that many radians centred on +z. */
const lathe = (pts: [number, number][], gap = 0) =>
  new THREE.LatheGeometry(
    new THREE.SplineCurve(
      pts.map(([r, y]) => new THREE.Vector2(r, y)),
    ).getPoints(48),
    64,
    gap / 2,
    Math.PI * 2 - gap,
  );

/** Widens a sphere's horizontal slices by `m(y)` (y in the sphere's own units), so a head and its face decal flare alike. */
const bell = (g: THREE.BufferGeometry, m: (y: number) => number) => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = m(p.getY(i));
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};
/** 윾돌이's hood: narrow crown, flaring over the cheeks to its widest just under the eyes. */
const hood = (y: number) => 1 + 0.14 * Math.exp(-(((y + 0.12) / 0.26) ** 2));

/**
 * The two giant air bounces at A12's front corners, shaped from the official render enlarged 16×.
 * Heights in metres above the plinth, measured off the render:
 *   윾돌이 (5.15 m to the tufts): legs split by a notch at the floor, a tall straight-sided white body (to 2.75 m) with
 *     big paws held together at 1.7 m, a wide grey hooded head (2.75–4.7 m) whose white face fills its lower half (eyes
 *     at 3.6 m, ":3" mouth with the tongue out, red cheek slashes at 2.95 m), a grey forelock curling down between the
 *     eyes, hood ends hanging over the shoulders, small round ears, two swept tufts, a broad plume tail behind.
 *   유스티아 (4.93 m): the head is most of her: a cream-pink blunt bob from 4.93 m down to strand tips at 1.2 m, bangs
 *     ending at 3.16 m, wide blue eyes at 2.82 m, blush and a dot of a mouth at 2.35 m, a fluffy collar with a blue brooch
 *     at 2 m, sleeves hugged up to the chin, an A-line dress slit at the front over her knees, striped cape tails.
 */
export const A12AirBounces = ({
  west,
  east,
}: {
  west: [number, number];
  east: [number, number];
}) => {
  const gl = useThree((s) => s.gl);
  const aniso = gl.capabilities.getMaxAnisotropy();

  const geos = useMemo(
    () => ({
      sphere: new THREE.SphereGeometry(0.5, 40, 28),
      cone: new THREE.ConeGeometry(0.5, 1, 24),
      box: new THREE.BoxGeometry(1, 1, 1),
      torus: new THREE.TorusGeometry(0.5, 0.2, 16, 40),
      // 윾돌이's body: wide flat-sided column with rounded shoulders, its bottom resting on the two leg lobes
      yBody: lathe([
        [0, 0.22],
        [0.8, 0.25],
        [1.08, 0.5],
        [1.2, 1.05],
        [1.18, 1.6],
        [1.06, 1.98],
        [0.8, 2.25],
        [0.45, 2.42],
        [0, 2.46],
      ]),
      // Front patches of a unit head sphere for the face decals (canvas x = 2 rad of azimuth, canvas y = the polar range)
      yHead: bell(new THREE.SphereGeometry(0.5, 64, 48), hood),
      yFace: bell(
        new THREE.SphereGeometry(
          0.507,
          48,
          40,
          Math.PI / 2 - 1.0,
          2.0,
          0.85,
          2.1,
        ),
        hood,
      ),
      jFace: new THREE.SphereGeometry(
        0.507,
        48,
        40,
        Math.PI / 2 - 1.0,
        2.0,
        1.1,
        1.45,
      ),
      // 유스티아's hair: crown cap ending in the blunt bangs, and the bob's lower shell, open at the face, curving in to
      // the shoulders the way the render's silhouette does
      jCap: lathe([
        [0, 4.93],
        [0.85, 4.84],
        [1.35, 4.56],
        [1.66, 4.1],
        [1.8, 3.6],
        [1.83, 3.15],
      ]),
      jBob: lathe(
        [
          [1.83, 3.15],
          [1.81, 2.6],
          [1.72, 2.1],
          [1.56, 1.66],
          [1.36, 1.38],
          [1.12, 1.3],
        ],
        2.1,
      ),
      // 유스티아's A-line dress, slit at the front over her knees
      jSkirt: lathe(
        [
          [0.85, 1.35],
          [1.0, 1.0],
          [1.25, 0.55],
          [1.4, 0.14],
        ],
        0.9,
      ),
    }),
    [],
  );
  useEffect(
    () => () => Object.values(geos).forEach((g) => g.dispose()),
    [geos],
  );

  const textures = useMemo(
    () => ({
      yFace: makeBounceFaceTexture(aniso, "yudori"),
      jFace: makeBounceFaceTexture(aniso, "justia"),
      hair: makeHairTexture(aniso),
    }),
    [aniso],
  );
  useEffect(
    () => () => Object.values(textures).forEach((t) => t.dispose()),
    [textures],
  );

  const mats = useMemo(() => {
    const vinyl = (
      color: string,
      extra: THREE.MeshStandardMaterialParameters = {},
    ) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, ...extra });
    const decal = (map: THREE.Texture, emissive = "#000000") =>
      new THREE.MeshStandardMaterial({
        map,
        emissive,
        transparent: true,
        alphaTest: 0.3,
        roughness: 0.42,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
    return {
      plinth: vinyl("#f4f4f2", { roughness: 0.55 }),
      yWhite: vinyl("#ececee"),
      yGrey: vinyl("#a8a9ae"),
      yPink: vinyl("#efb0ba", { roughness: 0.5 }),
      yFace: decal(textures.yFace),
      jHair: vinyl("#ffffff", {
        map: textures.hair,
        roughness: 0.5,
        side: THREE.DoubleSide,
        emissive: "#5a463c",
      }),
      jSkin: vinyl("#fae6de", { roughness: 0.5, emissive: "#3a2a26" }),
      jDress: vinyl("#f7f7fa", { roughness: 0.45, side: THREE.DoubleSide }),
      jStripe: vinyl("#9aa1ad", { roughness: 0.35, metalness: 0.4 }),
      jSilver: vinyl("#c9ced6", { roughness: 0.25, metalness: 0.7 }),
      jBlue: vinyl("#2f6fd6", {
        roughness: 0.2,
        metalness: 0.3,
        emissive: "#1d4fb0",
        emissiveIntensity: 0.3,
      }),
      jFace: decal(textures.jFace, "#3a2a26"),
    };
  }, [textures]);
  useEffect(
    () => () => Object.values(mats).forEach((mm) => mm.dispose()),
    [mats],
  );

  const S = geos.sphere;
  return (
    <>
      {/* ==================== 윾돌이 ==================== */}
      <group
        position={[west[0], 0, west[1]]}
        rotation={[0, 0.06, 0]}
        {...TAG("윾돌이 대형 에어바운스")}
      >
        <mesh
          position={[0, 0.06, 0]}
          scale={[2.6, 0.12, 2.6]}
          geometry={geos.box}
          material={mats.plinth}
        />
        <group position={[0, 0.12, 0]}>
          {/* Body resting on two leg lobes, a notch between them at the floor */}
          <mesh
            scale={[1, 1, 0.84]}
            geometry={geos.yBody}
            material={mats.yWhite}
          />
          {[-1, 1].map((d) => (
            <mesh
              key={d}
              position={[d * 0.5, 0.36, 0.08]}
              scale={[1.05, 0.72, 1.15]}
              geometry={S}
              material={mats.yWhite}
            />
          ))}
          {/* Paws held together on the chest (1.5 m across at 1.6 m), inner ends dipping into a heart */}
          {[-1, 1].map((d) => (
            <mesh
              key={d}
              position={[d * 0.3, 1.5, 0.93]}
              rotation={[0.2, 0, d * 0.45]}
              scale={[0.66, 0.52, 0.42]}
              geometry={S}
              material={mats.yWhite}
            />
          ))}
          {/* Head: a bell-shaped grey hood (2.2–4.7 m), the white face decal over its lower front */}
          <group position={[0, 3.35, 0]} scale={[2.85, 2.75, 2.3]}>
            <mesh geometry={geos.yHead} material={mats.yGrey} />
            <mesh geometry={geos.yFace} material={mats.yFace} />
          </group>
          {/* Hood lobes curling forward around the cheeks, below the red slashes, down to the shoulders */}
          {[-1, 1].map((d) => (
            <mesh
              key={d}
              position={[d * 0.98, 2.72, 0.5]}
              rotation={[0.2, 0, d * 0.25]}
              scale={[1.0, 1.35, 1.05]}
              geometry={S}
              material={mats.yGrey}
            />
          ))}
          {/* Forelock hanging from the hood edge to between the eyes, curling west at its tip */}
          <mesh
            position={[-0.04, 3.66, 1.1]}
            rotation={[-0.3, 0, 0.42]}
            scale={[0.5, 0.8, 0.22]}
            geometry={S}
            material={mats.yGrey}
          />
          {/* Round ears with pink insides */}
          {[-1, 1].map((d) => (
            <group
              key={d}
              position={[d * 1.0, 4.45, -0.1]}
              rotation={[0, 0, -d * 0.25]}
            >
              <mesh
                scale={[0.7, 0.7, 0.38]}
                geometry={S}
                material={mats.yGrey}
              />
              <mesh
                position={[0, -0.02, 0.16]}
                scale={[0.4, 0.4, 0.1]}
                geometry={S}
                material={mats.yPink}
              />
            </group>
          ))}
          {/* Two broad pointed tufts swept toward the west, the western one larger */}
          <mesh
            position={[-0.35, 4.72, -0.1]}
            rotation={[-0.3, 0, 0.75]}
            scale={[0.34, 1.05, 0.26]}
            geometry={S}
            material={mats.yGrey}
          />
          <mesh
            position={[0.15, 4.75, -0.2]}
            rotation={[-0.35, 0, 0.45]}
            scale={[0.3, 0.95, 0.24]}
            geometry={S}
            material={mats.yGrey}
          />
          {/* Broad plume tail rising behind, its top showing past the head on the east */}
          <mesh
            position={[0.1, 2.3, -0.95]}
            rotation={[-0.4, 0, 0]}
            scale={[1.2, 1.3, 1.0]}
            geometry={S}
            material={mats.yGrey}
          />
          <mesh
            position={[0.45, 3.75, -1.05]}
            rotation={[0.3, 0, -0.25]}
            scale={[1.45, 2.5, 0.85]}
            geometry={S}
            material={mats.yGrey}
          />
        </group>
      </group>

      {/* ==================== 유스티아 ==================== */}
      <group
        position={[east[0], 0, east[1]]}
        rotation={[0, 0.1, 0]}
        {...TAG("유스티아 대형 에어바운스")}
      >
        <mesh
          position={[0, 0.06, 0]}
          scale={[2.6, 0.12, 2.6]}
          geometry={geos.box}
          material={mats.plinth}
        />
        <group position={[0, 0.12, 0]}>
          {/* Dress: torso, A-line skirt slit at the front, knees in the slit */}
          <mesh
            position={[0, 1.2, 0]}
            scale={[1.7, 1.3, 1.3]}
            geometry={S}
            material={mats.jDress}
          />
          <mesh
            scale={[1, 1, 0.85]}
            geometry={geos.jSkirt}
            material={mats.jDress}
          />
          {[-1, 1].map((d) => (
            <mesh
              key={d}
              position={[d * 0.32, 0.32, 0.92]}
              scale={[0.55, 0.45, 0.55]}
              geometry={S}
              material={mats.jSkin}
            />
          ))}
          {/* Striped cape tails slanting down and out at both sides */}
          {[-1, 1].map((d) => (
            <group
              key={d}
              position={[d * 0.8, 0.36, 0.85]}
              rotation={[0, d * 0.35, -d * 0.5]}
            >
              <mesh
                scale={[0.85, 0.5, 0.07]}
                geometry={geos.box}
                material={mats.jDress}
              />
              {[-0.16, -0.05, 0.06].map((y) => (
                <mesh
                  key={y}
                  position={[0, y, 0.045]}
                  scale={[0.85, 0.045, 0.02]}
                  geometry={geos.box}
                  material={mats.jStripe}
                />
              ))}
              <mesh
                position={[-d * 0.38, 0.05, 0.06]}
                scale={[0.08, 0.5, 0.05]}
                geometry={geos.box}
                material={mats.jSilver}
              />
            </group>
          ))}
          {/* Small fluffy collar under the chin, blue brooch */}
          <mesh
            position={[0, 1.74, 0.35]}
            rotation={[Math.PI / 2 - 0.3, 0, 0]}
            scale={[0.82, 0.7, 0.62]}
            geometry={geos.torus}
            material={mats.jDress}
          />
          <mesh
            position={[-0.15, 1.76, 1.02]}
            scale={[0.18, 0.18, 0.1]}
            geometry={S}
            material={mats.jBlue}
          />
          {/* Sleeves hugging: the west one comes down diagonally from the shoulder to a fist below the brooch, the east
              hand is raised to the chin beside it */}
          <mesh
            {...limb([-0.8, 1.7, 0.5], [0.02, 1.28, 1.0], 0.27)}
            geometry={S}
            material={mats.jDress}
          />
          <mesh
            position={[0.06, 1.24, 1.1]}
            scale={[0.4, 0.42, 0.38]}
            geometry={S}
            material={mats.jDress}
          />
          <mesh
            {...limb([0.78, 1.15, 0.6], [0.36, 1.62, 1.04], 0.25)}
            geometry={S}
            material={mats.jDress}
          />
          <mesh
            position={[0.38, 1.7, 1.1]}
            scale={[0.34, 0.44, 0.36]}
            geometry={S}
            material={mats.jDress}
          />
          {/* Head: round face from the chin (1.95 m) up under the hair, the face decal low on it */}
          <group position={[0, 3.0, 0.12]} scale={[2.75, 2.2, 2.4]}>
            <mesh geometry={S} material={mats.jSkin} />
            <mesh geometry={geos.jFace} material={mats.jFace} />
          </group>
          {/* Bob: one smooth profile, the crown closed down to the blunt bangs at 3.15 m, the rest open at the face */}
          <mesh
            position={[0, 0, -0.12]}
            scale={[0.95, 1, 0.9]}
            geometry={geos.jCap}
            material={mats.jHair}
          />
          <mesh
            position={[0, 0, -0.12]}
            scale={[0.95, 1, 0.9]}
            geometry={geos.jBob}
            material={mats.jHair}
          />
          {[-1, 1].map((d) => (
            <group key={d}>
              {/* Thick front locks beside the cheeks, ending in strand tips at the shoulders */}
              <mesh
                position={[d * 1.3, 2.3, 0.72]}
                rotation={[0.05, -d * 0.5, d * 0.08]}
                scale={[0.75, 2.3, 0.4]}
                geometry={S}
                material={mats.jHair}
              />
              <mesh
                position={[d * 1.42, 1.3, 0.78]}
                rotation={[0, 0, Math.PI - d * 0.15]}
                scale={[0.34, 0.5, 0.32]}
                geometry={geos.cone}
                material={mats.jHair}
              />
              <mesh
                position={[d * 1.18, 1.34, 0.56]}
                rotation={[0, 0, Math.PI - d * 0.05]}
                scale={[0.34, 0.45, 0.32]}
                geometry={geos.cone}
                material={mats.jHair}
              />
              {/* Stubby ear-like tufts pointing out and up from the crown */}
              <mesh
                position={[d * 1.55, 4.25, -0.1]}
                rotation={[0, 0, -d * 0.7]}
                scale={[0.55, 0.62, 0.45]}
                geometry={geos.cone}
                material={mats.jHair}
              />
            </group>
          ))}
        </group>
      </group>
    </>
  );
};
