import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { cn } from "../utils/cn";

const MODEL_URL = "/assets/model/university.glb";
const DRACO_DECODER_PATH = "/assets/draco/";

/* Параметры анимации: лёгкий медленный поворот за курсором, без «карусели». */
const FOV = 38; // угол обзора камеры, градусы
const FRAME_FILL = 0.9; // какую часть кадра по высоте занимает здание
const ELEVATION = (13 * Math.PI) / 180; // камера чуть выше центра
const MAX_YAW = 0.3; // предел поворота по горизонтали ≈ 17°
const MAX_PITCH = 0.1; // предел по вертикали ≈ 6°
const IDLE_YAW = 0.05; // едва заметное самостоятельное покачивание
const IDLE_PITCH = 0.02;
const SMOOTHING = 2; // скорость, с которой модель догоняет курсор, 1/с
const INTRO_YAW = -0.5; // стартовый разворот при появлении

const TEXTURE_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "emissiveMap",
  "alphaMap",
] as const;

function disposeMaterial(material: THREE.Material) {
  const withMaps = material as THREE.Material &
    Partial<Record<(typeof TEXTURE_SLOTS)[number], THREE.Texture | null>>;
  for (const slot of TEXTURE_SLOTS) withMaps[slot]?.dispose();
  material.dispose();
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material;
    if (Array.isArray(material)) material.forEach(disposeMaterial);
    else if (material) disposeMaterial(material);
  });
}

/**
 * 3D-модель университета на главной картинке раздела «ВУЗЫ».
 *
 * Пока модель грузится (и если WebGL недоступен), показывается обычное
 * изображение здания. Модель медленно и плавно поворачивается вслед за
 * курсором; при `prefers-reduced-motion` — статичный кадр.
 */
export function UniversityModel({
  className = "",
  alt = "3D-модель здания университета",
  fallbackSrc = "/assets/university.png",
}: {
  className?: string;
  alt?: string;
  fallbackSrc?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const reduce = useReducedMotion();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduced = !!reduce;
    let disposed = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setStatus("failed");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.domElement.className = "block h-full w-full";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 2, 0.1, 60);

    // тёплое освещение в палитре сайта
    scene.add(new THREE.HemisphereLight(0xfffdf5, 0xe3d5b4, 1.15));
    const key = new THREE.DirectionalLight(0xfff6e2, 1.9);
    key.position.set(2.6, 4.2, 3.4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xf4f7ff, 0.55);
    fill.position.set(-3.2, 1.6, -2.4);
    scene.add(fill);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let loaded = false;
    let model: THREE.Object3D | null = null;
    let inView = true;
    let yaw = INTRO_YAW;
    let pitch = 0;
    let pointerX = 0;
    let pointerY = 0;
    let last = performance.now();
    let rafId = 0;

    const renderOnce = () => {
      renderer.render(scene, camera);
    };

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (loaded && reduced) renderOnce();
    };

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      if (!loaded || !inView || reduced) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      const targetYaw = pointerX * MAX_YAW + Math.sin(t * 0.35) * IDLE_YAW;
      const targetPitch = pointerY * MAX_PITCH + Math.sin(t * 0.27 + 1.3) * IDLE_PITCH;
      const k = 1 - Math.exp(-dt * SMOOTHING);
      yaw += (targetYaw - yaw) * k;
      pitch += (targetPitch - pitch) * k;
      pivot.rotation.set(pitch, yaw, 0);
      renderOnce();
    };

    const onPointerMove = (event: PointerEvent) => {
      pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      pointerY = (event.clientY / window.innerHeight) * 2 - 1;
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const viewObserver = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0 },
    );
    viewObserver.observe(host);
    if (!reduced) window.addEventListener("pointermove", onPointerMove, { passive: true });
    resize();

    if (!reduced) {
      last = performance.now();
      rafId = requestAnimationFrame(frame);
    }

    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_DECODER_PATH);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    loader.load(
      MODEL_URL,
      (gltf) => {
        if (disposed) {
          disposeObject(gltf.scene);
          draco.dispose();
          return;
        }
        model = gltf.scene;
        // центрируем по габариту и кадрируем камерой
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        model.position.sub(center);
        pivot.add(model);

        const distance = size.y / FRAME_FILL / (2 * Math.tan((FOV * Math.PI) / 360));
        camera.position.set(
          0,
          Math.sin(ELEVATION) * distance,
          Math.cos(ELEVATION) * distance,
        );
        camera.lookAt(0, -size.y * 0.02, 0);

        if (reduced) {
          pivot.rotation.set(0.05, 0.14, 0); // лёгкий 3/4-поворот вместо анимации
        }
        loaded = true;
        last = performance.now();
        renderOnce(); // первый кадр до появления модели на экране
        setStatus("ready");
      },
      undefined,
      () => {
        if (!disposed) setStatus("failed");
      },
    );

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      draco.dispose();
      if (model) disposeObject(model);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [reduce]);

  const visible = status === "ready";

  return (
    <div
      role="img"
      aria-label={alt}
      className={cn("relative aspect-[2/1] w-full", className)}
    >
      {/* Запасное изображение: видно, пока грузится модель, и при ошибке */}
      <img
        src={fallbackSrc}
        alt=""
        draggable={false}
        className={cn(
          "absolute inset-0 h-full w-full object-cover transition-opacity duration-700",
          visible ? "opacity-0" : "opacity-100",
        )}
      />
      <div
        ref={hostRef}
        aria-hidden
        className={cn(
          "absolute inset-0 transition-opacity duration-700 drop-shadow-[0_44px_54px_rgba(140,109,31,0.3)]",
          visible ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}
