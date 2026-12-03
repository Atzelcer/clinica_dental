"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RotateCw, Maximize2, Eye } from "lucide-react";
import { ALL_FDI_TEETH, getToothMeta3D } from "@/lib/teeth3d";
import type { HallazgoFDI, ToothCondition } from "@/components/OdontogramaPro";
import { Badge, Button } from "@/components/ui";

const CONDITION_COLOR: Record<ToothCondition, number> = {
  caries: 0xef4444,
  restoration: 0xf59e0b,
  crown: 0x8b5cf6,
  endo: 0xec4899,
  implant: 0x0d9488,
  missing: 0x94a3b8,
};

// Cache global de modelos GLB en memoria para no descargar dos veces el mismo archivo
const glbCache = new Map<string, Promise<THREE.Group>>();
const sharedLoader = new GLTFLoader();

function loadToothModel(url: string): Promise<THREE.Group> {
  let cached = glbCache.get(url);
  if (!cached) {
    cached = new Promise<THREE.Group>((resolve, reject) => {
      sharedLoader.load(
        url,
        (gltf) => {
          const root = gltf.scene;
          root.updateMatrixWorld(true);
          // Calcular bounding box real antes de escalar
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const normScale = 1.55 / maxDim;

          // Centrar primero en el origen local y escalar el contenedor padre para centro exacto (0,0,0)
          const pivot = new THREE.Group();
          root.position.set(-center.x, -center.y, -center.z);
          pivot.add(root);
          pivot.scale.setScalar(normScale);

          const wrapper = new THREE.Group();
          wrapper.add(pivot);
          resolve(wrapper);
        },
        undefined,
        reject
      );
    });
    glbCache.set(url, cached);
  }
  return cached;
}

function applyToothMaterial(group: THREE.Object3D, condicion?: ToothCondition) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mat = new THREE.MeshStandardMaterial({
        color: condicion ? CONDITION_COLOR[condicion] : 0xfaf7f0,
        roughness: condicion === "crown" || condicion === "implant" ? 0.22 : 0.32,
        metalness: condicion === "implant" ? 0.45 : 0.06,
        transparent: condicion === "missing",
        opacity: condicion === "missing" ? 0.28 : 1,
      });
      mesh.material = mat;
    }
  });
}

function addStudioLights(scene: THREE.Scene) {
  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xffffff, 1.35);
  key.position.set(4, 6, 7);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xccfbf1, 0.7);
  fill.position.set(-5, 2, 4);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xe0f2fe, 0.65);
  rim.position.set(0, -4, -6);
  scene.add(rim);
}

/* ============================================================================
 * 1) VISOR 3D DE PIEZA INDIVIDUAL (carga instantanea bajo demanda)
 * ========================================================================== */
export function SingleTooth3D({
  fdi,
  condicion,
}: {
  fdi: string;
  condicion?: ToothCondition;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const autoRotateRef = useRef(false);
  autoRotateRef.current = autoRotate;

  const meta = getToothMeta3D(fdi);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    setLoading(true);

    const scene = new THREE.Scene();
    const width = host.clientWidth || 300;
    const height = host.clientHeight || 240;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(0, 0.12, 3.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    addStudioLights(scene);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 6.5;

    let toothGroup: THREE.Group | null = null;

    loadToothModel(meta.modelUrl)
      .then((template) => {
        if (disposed) return;
        toothGroup = template.clone(true);
        if (meta.mirrorX) toothGroup.scale.x *= -1;
        // Siempre blanco esmalte natural en el visor de inspeccion
        applyToothMaterial(toothGroup, undefined);
        scene.add(toothGroup);
        setLoading(false);
      })
      .catch(() => {
        if (!disposed) setLoading(false);
      });

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (toothGroup && autoRotateRef.current) {
        toothGroup.rotation.y += 0.008;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = host.clientWidth || 300;
      const h = host.clientHeight || 240;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, [meta.modelUrl, meta.mirrorX]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-900 via-slate-800 to-[#0B3B38] text-white shadow-xs">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-display truncate text-xs font-bold text-white">
              Pieza FDI {meta.fdi}
            </p>
            {condicion && (
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-teal-100">
                {condicion}
              </span>
            )}
          </div>
          <p className="truncate text-[10px] text-teal-200/90">{meta.nombre}</p>
        </div>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-teal-100 transition-colors hover:bg-white/20"
          title="Pausar o activar rotación"
        >
          <RotateCw className={`h-3 w-3 ${autoRotate ? "animate-spin" : ""}`} />
          360°
        </button>
      </div>

      <div className="relative min-h-[170px] flex-1 w-full">
        <div ref={hostRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        {loading && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/60 backdrop-blur-xs">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-400 border-t-transparent" />
            <span className="text-[11px] font-medium text-teal-100">Cargando malla 3D...</span>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex items-center justify-between text-[10px] text-white/60">
          <span>Arrastra para rotar · Rueda para zoom</span>
          <span className="font-mono uppercase">{meta.arcada}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2) ARCADA DENTAL 3D COMPLETA (32 piezas permanentes FDI)
 * ========================================================================== */
export function DentalArch3D({
  hallazgos,
  onSelectTooth,
  readOnly = false,
}: {
  hallazgos: HallazgoFDI[];
  onSelectTooth: (fdi: string) => void;
  readOnly?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const upperJawRef = useRef<THREE.Group | null>(null);
  const lowerJawRef = useRef<THREE.Group | null>(null);
  const toothMeshesRef = useRef<Map<string, THREE.Group>>(new Map());

  const [loadedCount, setLoadedCount] = useState(0);
  const [hoveredFdi, setHoveredFdi] = useState<string | null>(null);
  const [openBite, setOpenBite] = useState(false);

  const onSelectRef = useRef(onSelectTooth);
  onSelectRef.current = onSelectTooth;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  // Actualizar colores de materiales cuando cambian los hallazgos sin recargar la escena
  useEffect(() => {
    const map = new Map(hallazgos.map((h) => [h.pieza, h.condicion]));
    toothMeshesRef.current.forEach((group, fdi) => {
      applyToothMaterial(group, map.get(fdi));
    });
  }, [hallazgos]);

  // Animar apertura/cierre de mordida
  useEffect(() => {
    if (upperJawRef.current && lowerJawRef.current) {
      upperJawRef.current.position.y = openBite ? 0.55 : 0;
      lowerJawRef.current.position.y = openBite ? -0.55 : 0;
    }
  }, [openBite]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;

    const scene = new THREE.Scene();
    const width = host.clientWidth || 720;
    const height = host.clientHeight || 420;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 120);
    camera.position.set(0, 1.6, 11.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    addStudioLights(scene);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.5;
    controls.maxDistance = 18;
    controlsRef.current = controls;

    const upperJaw = new THREE.Group();
    const lowerJaw = new THREE.Group();
    upperJawRef.current = upperJaw;
    lowerJawRef.current = lowerJaw;
    scene.add(upperJaw, lowerJaw);

    toothMeshesRef.current.clear();

    // Cargar los 16 archivos unicos y poblar las 32 posiciones FDI
    const uniqueUrls = Array.from(new Set(ALL_FDI_TEETH.map((t) => t.modelUrl)));
    let done = 0;

    Promise.all(
      uniqueUrls.map((url) =>
        loadToothModel(url).then((tpl) => {
          done++;
          if (!disposed) setLoadedCount(done);
          return [url, tpl] as const;
        })
      )
    ).then((entries) => {
      if (disposed) return;
      const tplMap = new Map(entries);
      const condMap = new Map(hallazgos.map((h) => [h.pieza, h.condicion]));

      for (const meta of ALL_FDI_TEETH) {
        const tpl = tplMap.get(meta.modelUrl);
        if (!tpl) continue;
        const clone = tpl.clone(true);
        clone.position.set(meta.x, meta.y, meta.z);
        clone.rotation.y = meta.rotY;
        clone.scale.set(
          meta.mirrorX ? -meta.scale * 0.62 : meta.scale * 0.62,
          meta.scale * 0.62,
          meta.scale * 0.62
        );
        clone.userData.fdi = meta.fdi;
        clone.traverse((child) => {
          child.userData.fdi = meta.fdi;
        });
        applyToothMaterial(clone, condMap.get(meta.fdi));
        toothMeshesRef.current.set(meta.fdi, clone);
        if (meta.arcada === "superior") upperJaw.add(clone);
        else lowerJaw.add(clone);
      }
    });

    // Raycaster para hover y clic sobre cualquier diente 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    function getHitFdi(ev: PointerEvent): string | null {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([upperJaw, lowerJaw], true);
      for (const h of hits) {
        if (h.object.userData?.fdi) return h.object.userData.fdi as string;
      }
      return null;
    }

    const onMove = (ev: PointerEvent) => {
      const fdi = getHitFdi(ev);
      setHoveredFdi(fdi);
      renderer.domElement.style.cursor = fdi ? "pointer" : "grab";
    };

    const onDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY };
    };

    const onUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
      if (dist > 6 || readOnlyRef.current) return;
      const fdi = getHitFdi(ev);
      if (fdi) onSelectRef.current(fdi);
    };

    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = host.clientWidth || 720;
      const h = host.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  function setCameraPreset(preset: "front" | "upper" | "lower") {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    if (preset === "front") cam.position.set(0, 1.4, 11.2);
    if (preset === "upper") cam.position.set(0, -9.5, 4.2);
    if (preset === "lower") cam.position.set(0, 9.5, 4.2);
    ctrl.target.set(0, 0, -0.5);
    ctrl.update();
  }

  const pct = Math.round((loadedCount / 16) * 100);
  const hoveredMeta = hoveredFdi ? getToothMeta3D(hoveredFdi) : null;

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-900 via-[#0E2430] to-[#0B3B38]">
      {/* Controles flotantes de vista */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/30 px-4 py-2.5 backdrop-blur-xs">
        <div className="flex items-center gap-2">
          <Badge tone="teal">32 Piezas Anatómicas 3D</Badge>
          {hoveredMeta && (
            <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal-100">
              FDI {hoveredMeta.fdi} · {hoveredMeta.nombre}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 bg-white/10 text-[11px] text-white hover:bg-white/20 hover:text-white"
            onClick={() => setCameraPreset("front")}
          >
            <Eye className="h-3 w-3" /> Frontal
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 bg-white/10 text-[11px] text-white hover:bg-white/20 hover:text-white"
            onClick={() => setCameraPreset("upper")}
          >
            Superior
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 bg-white/10 text-[11px] text-white hover:bg-white/20 hover:text-white"
            onClick={() => setCameraPreset("lower")}
          >
            Inferior
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 bg-teal-500/25 text-[11px] text-teal-100 hover:bg-teal-500/40 hover:text-white"
            onClick={() => setOpenBite((v) => !v)}
          >
            <Maximize2 className="h-3 w-3" />
            {openBite ? "Cerrar mordida" : "Abrir mordida"}
          </Button>
        </div>
      </div>

      {/* Canvas WebGL */}
      <div ref={hostRef} className="relative flex-1 w-full" />

      {/* Barra de carga mientras descargan los 16 GLB */}
      {loadedCount < 16 && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/75 backdrop-blur-sm">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-400 border-t-transparent" />
          <div className="w-56 space-y-1.5 text-center">
            <p className="font-display text-xs font-semibold text-white">
              Cargando Arcada Dental 3D ({pct}%)
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-teal-400 transition-all duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[10px] text-teal-200/80">
              {loadedCount} / 16 modelos anatómicos GLB en memoria
            </p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2.5 left-4 right-4 flex items-center justify-between text-[10px] text-white/60">
        <span>Haz clic en cualquier diente 3D para aplicar el pincel activo</span>
        <span>Arrastra para rotar 360° · Rueda para zoom</span>
      </div>
    </div>
  );
}
