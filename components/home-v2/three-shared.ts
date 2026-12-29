/**
 * ThreeShared — the pieces every model-viewer engine on the site needs,
 * kept in exactly one place: renderer creation, the GLB loader stack
 * (Draco + KTX2 + Meshopt over self-hosted decoder wasm — no runtime CDN
 * dependency), studio lighting, manifest validation, model normalization,
 * and dispose traversal.
 *
 * Caching: `THREE.Cache` is enabled for the loader, so every GLB (and
 * decoder asset) fetched during a session is kept in memory and reused —
 * the loader is a session-wide singleton, so revisiting a model viewer
 * re-parses the cached bytes instead of re-downloading them. The cache
 * holds raw file buffers only; GPU
 * resources of parsed models are per-engine and released by each engine's
 * own dispose traversal.
 *
 * The loader stack is a module singleton and is deliberately NOT disposed
 * by the engines — engines come and go with their routes; the decoder
 * workers are session-wide. Each engine calls `getModelLoader(renderer)`
 * on init, which re-runs KTX2 capability detection for that engine's
 * renderer (idempotent; every renderer here is WebGL2).
 */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* ── Self-hosted decoder wasm (copied from the pinned three package into
   `public/decoders/`) — no runtime CDN dependency. ── */
const DRACO_DECODER_PATH = "/decoders/draco/";
const KTX2_TRANSCODER_PATH = "/decoders/basis/";

/* ═════════════════════════════════════════════════════════════════════════
   Errors
   ═════════════════════════════════════════════════════════════════════════ */

/** Best-effort human message out of an unknown loader error. */
export function describeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const message = (err as { message: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return "unknown loader error";
}

/* ═════════════════════════════════════════════════════════════════════════
   Renderer
   ═════════════════════════════════════════════════════════════════════════ */

/** Creates the engine's WebGL renderer, configures tone mapping + DPR and
 *  attaches the canvas to `container`. Throws a descriptive Error when
 *  WebGL is unavailable — engines route that to their onError callback. */
export function createRenderer(
  container: HTMLElement,
  options: { alpha?: boolean; exposure: number; maxDpr: number },
): THREE.WebGLRenderer {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: options.alpha ?? false,
      powerPreference: "high-performance",
    });
  } catch (err) {
    throw new Error(
      `WebGL could not be initialized on this device. (${describeError(err)})`,
    );
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options.exposure;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.maxDpr));
  container.appendChild(renderer.domElement);
  return renderer;
}

/* ═════════════════════════════════════════════════════════════════════════
   Lighting
   ═════════════════════════════════════════════════════════════════════════ */

/** The site's minimal studio rig, shared by every model viewer: locally
 *  generated RoomEnvironment IBL, one white key light, one cool rim from
 *  behind, and a faint fill for the shadowed side. */
export function addStudioRig(scene: THREE.Scene, renderer: THREE.WebGLRenderer): void {
  // Image-based lighting generated locally — no HDR file needed.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.85;
  room.dispose();
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2.6, 5.0, 2.4);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x7fd6ff, 0.7);
  rim.position.set(-3.0, 2.4, -2.6);
  scene.add(rim);

  scene.add(new THREE.HemisphereLight(0x9db4c8, 0x141210, 0.3));
}

/* ═════════════════════════════════════════════════════════════════════════
   Loader (module singleton + session cache)
   ═════════════════════════════════════════════════════════════════════════ */

let sharedLoader: GLTFLoader | null = null;
let sharedKtx2: KTX2Loader | null = null;

/** The session-wide GLTFLoader. The first call enables `THREE.Cache`
 *  (in-memory reuse of fetched GLB bytes across engines and routes) and
 *  builds the Draco + KTX2 + Meshopt stack once; later calls only re-run
 *  KTX2 capability detection for the calling engine's renderer. */
export function getModelLoader(renderer: THREE.WebGLRenderer): GLTFLoader {
  if (!sharedLoader) {
    THREE.Cache.enabled = true;
    sharedKtx2 = new KTX2Loader().setTranscoderPath(KTX2_TRANSCODER_PATH);
    sharedLoader = new GLTFLoader()
      .setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH))
      .setKTX2Loader(sharedKtx2)
      .setMeshoptDecoder(MeshoptDecoder);
  }
  sharedKtx2!.detectSupport(renderer);
  return sharedLoader;
}

/* ═════════════════════════════════════════════════════════════════════════
   Post-processing
   ═════════════════════════════════════════════════════════════════════════ */

/** Backdrop for engines that must seam invisibly with the page background:
 *  the OutputPass applies the ACES filmic tone mapping, which compresses
 *  dark values hard (a naive #0a0a0a background renders as rgb(1,1,1) —
 *  measured), so the scene background must be PRE-compensated. This
 *  inverts three's ACESFilmic fit analytically (binary search on the
 *  monotonic curve — no calibrated magic numbers, robust to exposure
 *  changes): the returned linear color tone maps to exactly `srgbByte`. */
export function pageMatchBackdrop(srgbByte: number, exposure: number): THREE.Color {
  const target = srgbToLinear(srgbByte / 255);
  const aces = (x: number): number => {
    // three's ACESFilmicToneMapping (Hill fit), evaluated for a gray input:
    // both matrices preserve gray (their rows sum to 1.0).
    const v = (x * exposure) / 0.6;
    const fit =
      (v * (v + 0.0245786) - 0.000090537) /
      (v * (0.983729 * v + 0.432951) + 0.238081);
    return fit;
  };
  let lo = 0;
  let hi = 4;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (aces(mid) < target) lo = mid;
    else hi = mid;
  }
  const linear = (lo + hi) / 2;
  return new THREE.Color().setRGB(linear, linear, linear); // working space — no conversion
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// ── Bloom defaults (per engine can override; EDIT THESE) ───────────────────
// Bloom is currently OFF (strength 0): with the present manifest nothing is
// authored to glow, and mirror-paint specular spikes bloomed into halos
// around the cars. To re-enable (e.g. for a strong-emissive model like
// magic_cube_ii at emissiveStrength 4.0), raise the strength — the threshold
// operates on LINEAR HDR values (pre-tone-mapping).
const BLOOM_STRENGTH = 0;
const BLOOM_RADIUS = 0.6;
const BLOOM_THRESHOLD = 3.2;

/** The shared post-processing chain: render → HDR bloom (when enabled) →
 *  output. Targets are HalfFloat so HDR emissive survives a future bloom
 *  pass, and MSAA-restored (the composer's plain targets would alias). The
 *  final OutputPass applies the renderer's tone mapping + sRGB conversion.
 *  With strength 0 the bloom pass is skipped entirely — no GPU cost. */
export function createComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: { threshold?: number; strength?: number; radius?: number } = {},
): EffectComposer {
  const threshold = options.threshold ?? BLOOM_THRESHOLD;
  const strength = options.strength ?? BLOOM_STRENGTH;
  const radius = options.radius ?? BLOOM_RADIUS;
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  if (strength > 0) {
    composer.addPass(
      new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold),
    );
  }
  composer.addPass(new OutputPass());
  composer.setPixelRatio(renderer.getPixelRatio());
  return composer;
}

/* ═════════════════════════════════════════════════════════════════════════
   Manifest
   ═════════════════════════════════════════════════════════════════════════ */

/** Fetches and validates a model manifest: a non-empty JSON array of
 *  non-empty URL strings (e.g. `/models/manifest.json`). */
export async function loadManifest(url: string): Promise<string[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} — HTTP ${response.status}`);
  const parsed: unknown = await response.json();
  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    parsed.some((entry) => typeof entry !== "string" || entry.trim() === "")
  ) {
    throw new Error(
      `${url} — expected a non-empty JSON array of model URL strings`,
    );
  }
  return parsed;
}

/* ═════════════════════════════════════════════════════════════════════════
   Normalization
   ═════════════════════════════════════════════════════════════════════════ */

/** Wraps a loaded model so it is uniformly scaled to `targetHeight` and
 *  positioned per `mode`: `"floor"` rests it on y = 0,
 *  `"floating"` centers it on the origin (the hero's floating display). */
export function normalizeModel(
  root: THREE.Object3D,
  mode: "floor" | "floating",
  targetHeight: number,
): THREE.Group {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale =
    mode === "floor"
      ? targetHeight / Math.max(size.y, 1e-6)
      : targetHeight / Math.max(size.y, size.x, size.z, 1e-6);

  const offset = new THREE.Group();
  offset.position.set(
    -center.x,
    mode === "floor" ? -bounds.min.y : -center.y,
    -center.z,
  );
  offset.add(root);
  const group = new THREE.Group();
  group.add(offset);
  group.scale.setScalar(scale);
  return group;
}

/** Plays the first animation clip of a loaded GLTF, if it has one, and
 *  returns its mixer (or null). Callers advance the mixer per frame. */
export function playFirstAnimation(gltf: GLTF): THREE.AnimationMixer | null {
  if (gltf.animations.length === 0) return null;
  const mixer = new THREE.AnimationMixer(gltf.scene);
  mixer.clipAction(gltf.animations[0]).play();
  return mixer;
}

/* ═════════════════════════════════════════════════════════════════════════
   Dispose
   ═════════════════════════════════════════════════════════════════════════ */

/** Disposes the GPU-side resources of one renderable object. Pass to
 *  `scene.traverse(...)` on engine teardown. (The shared loader's decoder
 *  workers are session-wide and intentionally survive engine disposal.) */
export function disposeObject3D(obj: THREE.Object3D): void {
  if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
    obj.geometry?.dispose();
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  }
}
