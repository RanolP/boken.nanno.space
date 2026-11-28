import { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const PEGASUS_GLB_SRC = "/maps/agf-2026/booths/a02/pegasus.glb";

/**
 * Real sculpted CC-BY Pegasus 3D model ("Pegasus 2025" by MZ4250, Printables #1809300, decimated to GLB)
 * finished in Silver Palace's gleaming Liquid Silver metallic shader. Suspends independently so it never blanks A02.
 * Its own module (lazy-loaded by A02Booth), so the GLTF loader stays out of the main bundle; the GLB uses no
 * compression extensions, so three's plain GLTFLoader reads it.
 */
const PegasusStatueModel = ({ material, tag }: { material: THREE.Material; tag: Record<string, unknown> }) => {
  const { scene } = useLoader(GLTFLoader, PEGASUS_GLB_SRC);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      Object.assign(obj.userData, tag);
      if (obj instanceof THREE.Mesh) {
        obj.material = material;
      }
    });
    return clone;
  }, [scene, material, tag]);
  return <primitive object={model} position={[0, 0.27, 0]} rotation={[0, 0.52, 0]} scale={2.25} />;
};

export default PegasusStatueModel;
