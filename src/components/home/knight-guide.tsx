import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import type { MotionValue } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import knightAsset from "@/assets/models/chess-knight-dark.glb.asset.json";

/**
 * The pinned knight guide: one fixed WebGL centrepiece that stays on screen
 * while the whole page scrolls beneath it. It turns with scroll depth, leans
 * toward the cursor, drifts to the corner on phones and docks away before the
 * closing acts. Client-only — mounted behind <ClientOnly> so the three.js
 * graph never enters SSR.
 *
 * Material matches the final logo: faceted brushed gold (#D4AF37) on the faces
 * that catch the key light, deep ruby wine (#722F37) across shadowed facets.
 */
const TARGET_HEIGHT = 2.35;
const HALF = 0.12;
const GOLD = new THREE.Color("#D4AF37");
const WINE = new THREE.Color("#722F37");
/** Past this page-progress the knight is fully docked and the loop stops. */
const DOCK_END = 0.6;

function logoMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.88,
    roughness: 0.26,
    envMapIntensity: 1.25,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGold = { value: GOLD };
    shader.uniforms.uWine = { value: WINE };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vFacetNormalW;",
      )
      .replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nvFacetNormalW = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vFacetNormalW;\nuniform vec3 uGold;\nuniform vec3 uWine;",
      )
      .replace(
        "#include <color_fragment>",
        [
          "#include <color_fragment>",
          "float facet = smoothstep(-0.2, 0.8, dot(normalize(vFacetNormalW), normalize(vec3(0.42, 0.78, 0.4))));",
          "diffuseColor.rgb = mix(uWine, uGold, facet);",
        ].join("\n"),
      );
  };
  return mat;
}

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
  const pointer = useThree((s) => s.pointer);

  const prepared = useMemo(() => {
    const clone = scene.clone(true);
    const mat = logoMaterial();
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.material = mat;
      }
    });
    // Normalise: centre on origin, base at y = 0, fixed height so the rig
    // never depends on the source model's units.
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
    const sp = scrollYProgress.get();
    // Scroll depth spins the knight through the whole story; the cursor adds
    // a live parallax lean so the facets sweep gold as light moves.
    const targetY = reduce ? 0.6 : 0.5 + sp * Math.PI * 2.2 + pointer.x * 0.3;
    const targetX = reduce ? 0 : -pointer.y * 0.07;
    g.rotation.y += (targetY - g.rotation.y) * Math.min(1, dt * 3.2);
    g.rotation.x += (targetX - g.rotation.x) * Math.min(1, dt * 3.2);
    if (!reduce) {
      g.position.y = HALF - TARGET_HEIGHT / 2 + Math.sin(state.clock.elapsedTime * 0.7) * 0.04;
    }
  });

  return (
    <group ref={group} position={[0, HALF - TARGET_HEIGHT / 2, 0]}>
      <primitive object={prepared} />
    </group>
  );
}

function KnightCanvas({
  scrollYProgress,
  reduce,
  active,
  onReady,
}: {
  scrollYProgress: MotionValue<number>;
  reduce: boolean;
  active: boolean;
  onReady: () => void;
}) {
  const isMobile = useIsMobile();
  return (
    <Canvas
      camera={{ position: [0, 0.35, 5.1], fov: 34 }}
      dpr={[1, isMobile ? 1.35 : 1.6]}
      frameloop={active ? "always" : "never"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ background: "transparent" }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.5} />
        {/* Key light — warm gold stage lamp */}
        <spotLight position={[4, 6, 4]} angle={0.5} penumbra={0.8} intensity={120} color="#ffe7b0" />
        {/* Rim — cool edge for facet separation */}
        <directionalLight position={[-4, 3, -4]} intensity={2} color="#9db4ff" />
        <KnightModel scrollYProgress={scrollYProgress} reduce={reduce} onReady={onReady} />
        <ContactShadows
          position={[0, HALF - TARGET_HEIGHT / 2 - 0.002, 0]}
          opacity={0.4}
          scale={6}
          blur={2.6}
          far={3}
          color="#1a0f2e"
          frames={reduce ? 1 : Infinity}
        />
        <Environment resolution={256}>
          <Lightformer intensity={2.6} position={[0, 4, 2]} scale={[8, 4, 1]} color="#fff3d6" />
          <Lightformer
            intensity={1.8}
            position={[-4, 1, -2]}
            rotation-y={Math.PI / 2}
            scale={[6, 2, 1]}
            color="#d9b45c"
          />
          <Lightformer
            intensity={1.1}
            position={[4, 0.5, -2]}
            rotation-y={-Math.PI / 2}
            scale={[6, 1.5, 1]}
            color="#8a4a55"
          />
        </Environment>
      </Suspense>
    </Canvas>
  );
}

function webglSupported() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function KnightGuide() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const isMobile = useIsMobile();
  const reduce = useReducedMotion() ?? false;
  const supported = useMemo(webglSupported, []);
  const { scrollYProgress } = useScroll();

  const [active, setActive] = useState(true);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setActive((prev) => (prev === p < DOCK_END ? prev : p < DOCK_END));
  });

  const markReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (ready && wrapRef.current && !wrapRef.current.hasAttribute("data-scene-ready")) {
      wrapRef.current.setAttribute("data-scene-ready", "1");
    }
  }, [ready]);

  // choreography — desktop: holds stage-right, drifts and docks away.
  const dOpacity = useTransform(scrollYProgress, [0, 0.42, 0.52, DOCK_END], [1, 0.88, 0.55, 0]);
  const dScale = useTransform(scrollYProgress, [0, 0.52, DOCK_END], [1, 0.9, 0.78]);
  const dX = useTransform(scrollYProgress, [0, 0.52, DOCK_END], ["0vw", "3vw", "7vw"]);
  const dY = useTransform(scrollYProgress, [0, 0.52, DOCK_END], ["0vh", "-2vh", "-5vh"]);
  // mobile: full-size above the hero copy, then shrinks to a corner guide.
  const mOpacity = useTransform(scrollYProgress, [0, 0.07, 0.15, 0.52, DOCK_END], [1, 1, 0.55, 0.45, 0]);
  const mScale = useTransform(scrollYProgress, [0, 0.15, DOCK_END], [1, 0.62, 0.5]);
  const mX = useTransform(scrollYProgress, [0, 0.15, DOCK_END], ["0vw", "27vw", "31vw"]);
  const mY = useTransform(scrollYProgress, [0, 0.15, DOCK_END], ["0vh", "-1.5vh", "-3vh"]);

  const opacity = isMobile ? mOpacity : dOpacity;
  const scale = isMobile ? mScale : dScale;
  const x = isMobile ? mX : dX;
  const y = isMobile ? mY : dY;

  if (!supported) return null;

  const size = isMobile ? "min(62vw, 15rem)" : "min(30vw, 26rem)";

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed z-20 select-none"
      style={
        isMobile
          ? { top: "4.75rem", left: "50%", width: size, transform: "translateX(-50%)" }
          : {
              top: "50%",
              right: "max(calc((100vw - 80rem) / 2 + 3rem), 2.5rem)",
              width: size,
              transform: "translateY(-50%)",
            }
      }
    >
      <motion.div
        ref={wrapRef}
        style={{ opacity, scale, x, y, willChange: "transform, opacity" }}
        className="relative aspect-square w-full"
        data-scene-ready-pending=""
      >
        {/* Gold halo behind the piece */}
        <div
          className="absolute -inset-10 rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, color-mix(in oklab, var(--gold) 20%, transparent), transparent 68%)",
          }}
        />
        <KnightCanvas scrollYProgress={scrollYProgress} reduce={reduce} active={active} onReady={markReady} />
        {/* Soft fade so the piece appears to rise out of the board */}
        <div
          className="absolute inset-x-0 bottom-0 h-12"
          style={{
            background:
              "linear-gradient(to top, color-mix(in oklab, var(--navy) 26%, transparent), transparent)",
          }}
        />
      </motion.div>
    </div>
  );
}

useGLTF.preload(knightAsset.url);
