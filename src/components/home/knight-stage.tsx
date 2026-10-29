import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import knightAsset from "@/assets/models/chess-knight-dark.glb.asset.json";

/**
 * The WebGL centrepiece: a faceted knight that turns with scroll depth and
 * leans toward the cursor. Client-only — mounted behind <ClientOnly> so the
 * three.js graph never enters SSR.
 */
const TARGET_HEIGHT = 2.35;

function KnightModel({
  scrollYProgress,
  reduce,
  onReady,
}: {
  scrollYProgress: MotionValue<number>;
  reduce: boolean;
  onReady: () => void;
}) {
  const { scene } = useGLTF(knightAsset.url);
  const group = useRef<THREE.Group>(null);
  const { pointer } = useThreeRef();

  const prepared = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat && "anisotropy" in mat) mat.anisotropy = 4;
      }
    });
    // Normalise: centre on origin, base at y = 0, scale to a fixed height so
    // the camera rig never depends on the source model's units.
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const scale = TARGET_HEIGHT / (size.y || 1);
    clone.scale.setScalar(scale);
    box.setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= box.min.y;
    return clone;
  }, [scene]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const sp = reduce ? 0 : scrollYProgress.get();
    // Scroll depth spins the knight a little over one and a half turns;
    // the cursor adds a live parallax lean.
    const targetY = 0.5 + sp * Math.PI * 1.6 + pointer.x * 0.28;
    const targetX = reduce ? 0 : -pointer.y * 0.07 + sp * 0.18;
    g.rotation.y += (targetY - g.rotation.y) * Math.min(1, dt * 3.2);
    g.rotation.x += (targetX - g.rotation.x) * Math.min(1, dt * 3.2);
    if (!reduce) {
      g.position.y = Math.sin(state.clock.elapsedTime * 0.7) * 0.045 + sp * 0.25;
    }
  });

  return (
    <group ref={group}>
      <primitive object={prepared} />
    </group>
  );
}

/** Tiny shim so the model's useFrame can read the shared pointer state. */
function useThreeRef() {
  const ref = useRef<{ pointer: THREE.Vector2 }>({ pointer: new THREE.Vector2() });
  return ref;
}

export default function KnightStage({ scrollYProgress }: { scrollYProgress: MotionValue<number> }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const isMobile = useIsMobile();
  const reduce = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const markReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (ready && wrapRef.current && !wrapRef.current.hasAttribute("data-scene-ready")) {
      wrapRef.current.setAttribute("data-scene-ready", "1");
    }
  }, [ready]);

  return (
    <div ref={wrapRef} className="relative aspect-square w-full select-none" aria-label="Three-dimensional chess knight">
      {/* Gold halo behind the piece */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-8 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in oklab, var(--gold) 22%, transparent), transparent 68%)",
        }}
      />
      <div className="relative h-full w-full overflow-hidden rounded-[2rem] ring-1 ring-gold/20">
        <Canvas
          camera={{ position: [0, 1.7, 4.6], fov: 32 }}
          dpr={[1, isMobile ? 1.4 : 1.75]}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          style={{ background: "transparent" }}
        >
          <Suspense fallback={null}>
            <ambientLight intensity={0.55} />
            {/* Key light — warm gold, like a stage lamp */}
            <spotLight
              position={[4, 6, 4]}
              angle={0.5}
              penumbra={0.8}
              intensity={120}
              color="#ffe7b0"
            />
            {/* Rim light — cool edge separating the knight from the navy stage */}
            <directionalLight position={[-4, 3, -4]} intensity={2.2} color="#9db4ff" />
            <KnightModel scrollYProgress={scrollYProgress} reduce={reduce} onReady={markReady} />
            <ContactShadows
              position={[0, -0.001, 0]}
              opacity={0.55}
              scale={6}
              blur={2.4}
              far={3}
              color="#1a0f2e"
              frames={reduce ? 1 : Infinity}
            />
            <Environment resolution={256}>
              <Lightformer intensity={2.4} position={[0, 4, 2]} scale={[8, 4, 1]} color="#fff3d6" />
              <Lightformer
                intensity={1.5}
                position={[-4, 1, -2]}
                rotation-y={Math.PI / 2}
                scale={[6, 2, 1]}
                color="#c9a24b"
              />
              <Lightformer
                intensity={0.9}
                position={[4, 0.5, -2]}
                rotation-y={-Math.PI / 2}
                scale={[6, 1.5, 1]}
                color="#7a5a8e"
              />
            </Environment>
          </Suspense>
        </Canvas>
        {/* Soft fade so the piece appears to rise out of the board */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
          style={{ background: "linear-gradient(to top, color-mix(in oklab, var(--navy) 80%, transparent), transparent)" }}
        />
      </div>
    </div>
  );
}

useGLTF.preload(knightAsset.url);
