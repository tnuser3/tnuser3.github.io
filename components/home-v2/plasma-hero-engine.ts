/**
 * PlasmaHeroEngine — the hero visual of the home-v2 test page: a slow
 * turntable of GLB models, rendered with the shared post-processing chain
 * (see three-shared.ts) so HDR-emissive models glow when enabled. Clicking
 * / tapping the canvas swaps to the next model from
 * `/models/manifest.json`.
 *
 * The swap plays as a scan-wipe: a horizontal scan grid sweeps bottom → top
 * through the model — the displayed model is clipped away above the plane
 * while the next one materializes below it, via three.js native world-space
 * clipping planes (the only thing touching the models). The grid is the
 * hero's own look: a cyan wireframe square grid, 16 × 16 subdivisions,
 * additive so it reads as a scanning device rather than a glow — its lines
 * fade out radially so no border ever shows (a hard-edged sheet reads as a
 * window, not a scan), and it fades in below the model and out above it
 * instead of popping on or off. Sweeps are smootherstep-eased and only
 * ever seen moving up; clicks mid-switch fast-forward the running wipe and
 * queue, so every click still advances exactly one model. Reduced-motion
 * visitors keep the old instant swap.
 *
 * Loading strategy: the first manifest model renders as soon as it arrives
 * (the hero must not wait for the whole list), then the remaining models
 * are prefetched one at a time in the background. A click on a model that
 * has not been prefetched yet starts its load on demand and swaps to it
 * the moment it is ready. Models that fail to load are logged via onError
 * and skipped by the cycle; if nothing loads at all, the viewer stops.
 * All loads go through the shared cached loader (three-shared.ts), so
 * bytes already fetched during the session are reused.
 *
 * The models are never modified — each is auto-centered, uniformly scaled
 * to a fixed height, and lit by the shared studio rig (three-shared.ts).
 *
 * Deliberately minimal:
 * - No OrbitControls: the canvas must never capture pointer events over the
 *   hero (it would fight page scrolling, especially on touch).
 * - No HUD, no error card: load state is reported via `onLoadingChange`
 *   (user-facing loads only) and failures via `onError`, so the page
 *   renders its own indicator.
 * - Sizing is container-driven via ResizeObserver (the canvas lives in the
 *   hero's right column, not the whole window).
 */

import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import {
  addStudioRig,
  createComposer,
  createRenderer,
  describeError,
  disposeObject3D,
  getModelLoader,
  loadManifest,
  normalizeModel,
  pageMatchBackdrop,
  playFirstAnimation,
} from "@/components/home-v2/three-shared";

/* ═════════════════════════════════════════════════════════════════════════
   CONFIG — EDIT THESE
   ═════════════════════════════════════════════════════════════════════════ */

// ── The model list to cycle through on click, read from the shared JSON
//    manifest: an array of model URL strings. Add a model by dropping the
//    file in `website/public/models/` and adding one line to
//    `website/public/models/manifest.json` — no code changes.
const MANIFEST_URL = "/models/manifest.json";

const TARGET_HEIGHT = 2.0; // every model is scaled to exactly this height
const ROTATION_SPEED = 0.2; // turntable speed, radians / second
const MAX_DPR = 2.0; // pixel-ratio cap (60 fps budget)
const EXPOSURE = 1.1; // ACES exposure — also feeds the page-matched backdrop

// ── Scan transition (the click-driven swap) ────────────────────────────────
const SCAN_TRANSITION_MS = 1200; // wipe duration (smootherstep-eased, C² smooth)
const SCAN_OVERSHOOT = 0.06; // plane travel distance past the model (× height)
// The grid fades in/out over SCAN_FADE_MS at the ends of a wipe. The eased
// sweep spends ≈230 ms in each overshoot zone (past the model's bottom/top),
// so the fade never overlaps the cut: full grid opacity while scanning.
const SCAN_FADE_MS = 150;
const SCAN_COLOR = 0x35e0ff; // the scan grid's color — scanner cyan
const GRID_DIVISIONS = 16; // wireframe grid subdivisions per side
const SCAN_OPACITY = 0.4; // the grid's base line opacity (scaled by the wipe fades)
const GRID_FADE_START = 0.55; // radial line fade-out begins, × half-size from center
const GRID_FADE_END = 0.95; // lines fully gone — before the square border (1.0)
const SCAN_FAST_FORWARD = 6; // click during a wipe fast-forwards it (no teleport)

const REDUCED_MOTION =
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ═════════════════════════════════════════════════════════════════════════
   Public surface
   ═════════════════════════════════════════════════════════════════════════ */

export interface PlasmaHeroCallbacks {
  /** A model (or the manifest) failed to load. Failures are logged and
   *  skipped; the viewer stops only if no model loads at all. */
  onError?: (message: string) => void;
  /** Fired when a model the user is waiting on starts/finishes loading:
   *  the initial model, and any click-driven on-demand load. Background
   *  prefetches never fire it (they must not flicker the indicator). */
  onLoadingChange?: (loading: boolean) => void;
}

export interface PlasmaHeroEngine {
  dispose(): void;
}

/* ═════════════════════════════════════════════════════════════════════════
   Internals
   ═════════════════════════════════════════════════════════════════════════ */

/** One loaded, prepared model: normalized, carrying its own world-space
 *  clipping plane — the scan-wipe mechanism (mutated per frame). */
interface HeroModel {
  manifestIndex: number;
  group: THREE.Group;
  plane: THREE.Plane;
  mixer: THREE.AnimationMixer | null;
}

/** C²-continuous ease-in-out — velocity AND acceleration are zero at both
 *  ends of every sweep, which is what makes the plane motion feel smooth. */
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/* ═════════════════════════════════════════════════════════════════════════
   Engine factory
   ═════════════════════════════════════════════════════════════════════════ */

export function createPlasmaHero(
  container: HTMLElement,
  callbacks: PlasmaHeroCallbacks = {},
): PlasmaHeroEngine {
  let disposed = false;

  /* ── renderer ─────────────────────────────────────────────────────────── */

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = createRenderer(container, {
      exposure: EXPOSURE,
      maxDpr: MAX_DPR,
    });
  } catch (err) {
    callbacks.onError?.(describeError(err));
    return { dispose: () => {} };
  }
  renderer.localClippingEnabled = true; // per-material world-space clipping planes

  /* ── scene, camera, frame ─────────────────────────────────────────────── */

  const scene = new THREE.Scene();
  // Opaque backdrop analytically tone-matched to the page (renders as
  // rgb(10,10,10) — see pageMatchBackdrop): transmission glass has a world
  // to refract and the canvas seams invisibly with the page.
  scene.background = pageMatchBackdrop(0x0a, EXPOSURE);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 100);
  // Straight-on view (y = 0) keeps the rotating model's top and bottom
  // symmetric. Distance sized for the model's worst-case rotating sweep: a
  // normalized model's largest dimension is TARGET_HEIGHT, so its bounding
  // square in XZ sweeps a lateral radius up to TARGET_HEIGHT·√2 / 2
  // (cubic-bounds models are the worst case). Containment with ~8% air:
  //   camZ ≥ (TARGET_HEIGHT·√2/2) / (0.92·tan(fov/2)) ≈ 2.0·TARGET_HEIGHT
  // — comfortably inside the canvas for any normalized model at any yaw.
  camera.position.set(0, 0, TARGET_HEIGHT * 2.0);
  camera.lookAt(0, 0, 0);

  addStudioRig(scene, renderer);

  // All models live under one pivot so the turntable rotates whatever is
  // shown.
  const turntable = new THREE.Group();
  scene.add(turntable);

  const gltfLoader = getModelLoader(renderer);
  const composer = createComposer(renderer, scene, camera);

  /* ── the scan grid (the sweeping scanner visual) ──────────────────────── */

  // A square wireframe grid — GRID_DIVISIONS cells per side, no diagonals —
  // that reads as a scanning device sweeping through the model. Additive
  // blending so the lines brighten over the scene instead of occluding it;
  // depth writes off so
  // the grid never fights the model's depth. Sized once to the worst-case
  // rotation sweep of a normalized model (largest dimension TARGET_HEIGHT →
  // XZ sweep radius up to TARGET_HEIGHT·√2 / 2, cubic-bounds models) with
  // the demo's small margin — comfortably covers every manifest model.
  // Added to the scene, not the turntable: the models rotate together under
  // a static grid, so the cut line stays horizontal.
  //
  // A hard rectangular border reads as a window frame, so the lines fade
  // out radially: each vertex's color is scaled by a C² falloff — the
  // sweep's own smootherstep — full-strength around the model and black —
  // invisible under additive blending — before the border. GridHelper is
  // already vertex-colored, so this is a plain attribute edit, no shader.
  const scanSize = 2 * (((TARGET_HEIGHT * Math.SQRT2) / 2) * 1.08 + 0.05);
  const scanGrid = new THREE.GridHelper(scanSize, GRID_DIVISIONS, SCAN_COLOR, SCAN_COLOR);
  const scanGridMaterial = scanGrid.material;
  scanGridMaterial.transparent = true;
  scanGridMaterial.opacity = SCAN_OPACITY;
  scanGridMaterial.blending = THREE.AdditiveBlending;
  scanGridMaterial.depthWrite = false;
  const scanHalfSize = scanSize / 2;
  const scanPositions = scanGrid.geometry.getAttribute("position");
  const scanColors = scanGrid.geometry.getAttribute("color");
  for (let i = 0; i < scanPositions.count; i++) {
    const radius = Math.hypot(scanPositions.getX(i), scanPositions.getZ(i)) / scanHalfSize;
    const fadeT = THREE.MathUtils.clamp(
      (radius - GRID_FADE_START) / (GRID_FADE_END - GRID_FADE_START),
      0,
      1,
    );
    const fade = 1 - smootherstep(fadeT);
    scanColors.setXYZ(
      i,
      scanColors.getX(i) * fade,
      scanColors.getY(i) * fade,
      scanColors.getZ(i) * fade,
    );
  }
  scanColors.needsUpdate = true; // edited before the first render, but cheap insurance
  scanGrid.visible = false; // the grid only shows during a wipe, faded in/out
  scene.add(scanGrid);

  /* ── container-driven sizing ──────────────────────────────────────────── */

  function resize(): void {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return; // hidden mid-transition — keep last size
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  /* ── model preparation ────────────────────────────────────────────────── */

  function prepareModel(gltf: GLTF, manifestIndex: number): HeroModel {
    // Normalize: center on the origin (all axes — the hero shows a floating
    // object, not one resting on a floor) and uniform-scale to TARGET_HEIGHT.
    const group = normalizeModel(gltf.scene, "floating", TARGET_HEIGHT);

    // Assign the (per-frame mutated) world-space clipping plane to every
    // material of the model — the only change to the models; textures stay
    // exactly as authored. Works for all built-in material types, material
    // arrays, shared materials, skinned / morphed / alpha-tested /
    // double-sided.
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -100);
    gltf.scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.Line ||
        obj instanceof THREE.Points
      ) {
        const o = obj as THREE.Mesh | THREE.Line | THREE.Points;
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        for (const material of materials) material.clippingPlanes = [plane];
      }
    });

    return { manifestIndex, group, plane, mixer: playFirstAnimation(gltf) };
  }

  /* ── model registry / cycle state ─────────────────────────────────────── */

  let manifestUrls: string[] = [];
  /** Loaded models by manifest index; failures never enter the map. */
  const models = new Map<number, HeroModel>();
  /** Deduped in-flight / settled loads by manifest index (null = failed). */
  const loadPromises = new Map<number, Promise<HeroModel | null>>();
  /** Manifest indices whose load failed — the cycle skips them. */
  const failed = new Set<number>();

  /** Loads + prepares model `index`; concurrent calls share one promise.
   *  Resolves null when the load fails (already reported to onError). */
  function loadOne(index: number): Promise<HeroModel | null> {
    const existing = loadPromises.get(index);
    if (existing) return existing;
    const promise = (async (): Promise<HeroModel | null> => {
      try {
        const url = manifestUrls[index];
        const gltf = await new Promise<GLTF>((resolve, reject) => {
          gltfLoader.load(url, resolve, undefined, (err) =>
            reject(new Error(`${url} — ${describeError(err)}`)),
          );
        });
        if (disposed) return null;
        const model = prepareModel(gltf, index);
        model.group.visible = false; // shown only when it becomes current
        turntable.add(model.group);
        models.set(index, model);
        return model;
      } catch (err) {
        failed.add(index);
        if (!disposed) callbacks.onError?.(describeError(err));
        return null;
      }
    })();
    loadPromises.set(index, promise);
    return promise;
  }

  /** Next manifest index to show: the entry after the current one (in
   *  manifest order, wrapping), skipping models that failed to load.
   *  Not-yet-loaded models are valid targets — beginSwitch loads them on
   *  demand, which is how the user can outpace the background prefetch. */
  function nextIndex(): number {
    const n = manifestUrls.length;
    if (n === 0) return -1;
    const start = shownIndex < 0 ? 0 : (shownIndex + 1) % n;
    for (let step = 0; step < n; step++) {
      const candidate = (start + step) % n;
      if (!failed.has(candidate)) return candidate;
    }
    return -1; // every model failed
  }

  /* ── scan-transition state machine ────────────────────────────────────── */

  // Sweep range: hero models are normalized "floating" — centered on the
  // origin — so the sweep runs symmetric about y = 0, from just below the
  // model's bottom to just above its top.
  const Y_START = -(0.5 + SCAN_OVERSHOOT) * TARGET_HEIGHT; // parked fully below
  const Y_END = (0.5 + SCAN_OVERSHOOT) * TARGET_HEIGHT; // top-out above

  // idle: a model is displayed, the grid hidden and parked below. The hero
  // has no dwell phase — it only ever switches on click.
  // wipe: the grid rises Y_START → Y_END (the only phase in which it is
  // visible); the displayed model is clipped away above it while the
  // revealed model materializes below it.
  let phase: "idle" | "wipe" = "idle";
  /** Manifest index currently displayed (-1 until the first one shows). */
  let shownIndex = -1;
  /** Manifest index being revealed by the running wipe. */
  let revealIndex = -1;
  /** Manifest index an in-flight on-demand load will swap to (only set
   *  while `waiting`). */
  let switchTarget = -1;
  let wipeClock = 0; // ms into the running wipe
  let wipeSpeed = 1; // clicks during a wipe fast-forward it (no teleport)
  /** Clicks that landed mid-switch; each still owes one model advance. */
  let pendingAdvances = 0;
  let planeY = Y_START; // world-space height of the scan grid

  // True while a user-facing load is in flight: the initial model, or a
  // click-driven on-demand swap. Background prefetches never touch it, so
  // they cannot flicker the indicator.
  let waiting = false;

  /** Releases the loading indicator if one is up. */
  function releaseWait(): void {
    if (waiting) {
      waiting = false;
      callbacks.onLoadingChange?.(false);
    }
  }

  /** Starts the wipe that swaps the displayed model to `index` (which must
   *  already be loaded). Releases the indicator on entry: the scan itself
   *  is the swap feedback for a waited-on load. */
  function beginWipe(index: number): void {
    revealIndex = index;
    phase = "wipe";
    wipeClock = 0;
    wipeSpeed = 1;
    releaseWait();
  }

  /** Honors clicks queued during a switch — each asked for one more model
   *  advance. Stops early when a queued switch is under way (its own
   *  finish/failure drains the rest) or when nothing valid remains. */
  function drainPending(): void {
    while (pendingAdvances > 0) {
      pendingAdvances--;
      const next = nextIndex();
      if (next < 0 || next === shownIndex) {
        pendingAdvances = 0; // nothing valid left to advance to
        return;
      }
      beginSwitch(next);
      if (phase === "wipe" || waiting) return;
    }
  }

  /** The wipe topped out: the revealed model takes over, the grid re-parks
   *  below while hidden — no downward motion is ever shown — and any
   *  queued advance chains on as the next wipe. */
  function finishWipe(): void {
    shownIndex = revealIndex;
    revealIndex = -1;
    phase = "idle";
    planeY = Y_START;
    drainPending();
  }

  /** Begins the switch to `index`: wipes immediately if it is already
   *  loaded, otherwise starts an on-demand load (indicator on) and wipes
   *  the moment it lands. Reduced-motion visitors swap instantly. */
  function beginSwitch(index: number): void {
    if (!models.has(index)) {
      switchTarget = index;
      waiting = true;
      callbacks.onLoadingChange?.(true);
      void showIndex(index);
      return;
    }
    if (REDUCED_MOTION) {
      shownIndex = index; // instant swap — visibility follows in tick()
      return;
    }
    beginWipe(index);
  }

  /** Awaits model `index` (an on-demand load — the caller has already set
   *  the waiting state) and swaps to it when it lands. On failure the
   *  current model stays on screen, the indicator is released, and queued
   *  advances are honored (failures are skipped by the cycle). */
  async function showIndex(index: number): Promise<void> {
    const model = await loadOne(index);
    if (disposed) return;
    if (switchTarget !== index) return; // superseded by a newer switch
    switchTarget = -1;
    if (model) {
      if (REDUCED_MOTION) shownIndex = index;
      else beginWipe(index);
    } else {
      releaseWait();
      drainPending();
    }
  }

  /** Click / tap on the canvas: advance to the next manifest model, played
   *  as a scan-wipe. A prefetched target wipes in immediately; a
   *  not-yet-loaded one loads on demand (indicator on) first. A click that
   *  lands mid-switch fast-forwards the running wipe and queues one more
   *  advance — no click is ever dropped, none teleports. */
  function onCanvasClick(): void {
    if (phase === "wipe" || waiting) {
      if (phase === "wipe") wipeSpeed = SCAN_FAST_FORWARD;
      pendingAdvances++;
      return;
    }
    const next = nextIndex();
    if (next < 0 || next === shownIndex) return; // nothing to cycle to
    beginSwitch(next);
  }
  renderer.domElement.addEventListener("click", onCanvasClick);

  /** Background prefetch: walk the manifest sequentially, preparing each
   *  model (deduped with any click-driven load) so clicks swap instantly. */
  async function prefetchRest(): Promise<void> {
    for (let i = 0; i < manifestUrls.length; i++) {
      if (disposed) return;
      await loadOne(i);
    }
  }

  /* ── main: manifest → first model → loop → prefetch ───────────────────── */

  const timer = new THREE.Timer(); // r188: Clock is deprecated
  timer.connect(document); // Page-Visibility-aware deltas

  async function main(): Promise<void> {
    try {
      manifestUrls = await loadManifest(MANIFEST_URL);
    } catch (err) {
      callbacks.onError?.(describeError(err));
      waiting = false; // nothing will ever load — stop indicating
      callbacks.onLoadingChange?.(false);
      return;
    }
    if (disposed) return;

    // Show the first manifest model that loads; the rest are prefetched
    // afterwards, one at a time, in the background.
    for (let i = 0; i < manifestUrls.length; i++) {
      const model = await loadOne(i);
      if (disposed) return;
      if (model) {
        shownIndex = i;
        model.group.visible = true;
        break;
      }
    }
    if (shownIndex < 0) {
      waiting = false; // nothing loaded — onError already fired
      callbacks.onLoadingChange?.(false);
      return;
    }
    waiting = false; // the first model is on screen
    callbacks.onLoadingChange?.(false);

    resize(); // the container may have sized while the first model loaded
    renderer.setAnimationLoop(tick);
    void prefetchRest();
  }
  waiting = true; // the initial model is a user-facing wait from the start
  callbacks.onLoadingChange?.(true);
  void main();

  /* ── per-frame update ─────────────────────────────────────────────────── */

  function tick(): void {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);

    if (!REDUCED_MOTION) turntable.rotation.y += ROTATION_SPEED * dt;

    // Advance the scan state machine: the sweep eases in AND out
    // (smootherstep — velocity and acceleration are zero at both ends), so
    // the visible motion is smooth everywhere. finishWipe() re-parks the
    // plane while it is hidden, so no downward motion is ever shown. The
    // grid's fade rides the same clock, shaped with the same smootherstep —
    // fast-forwarded wipes compress the fades with the sweep.
    let scanFade = 0; // the grid's opacity scale — nonzero only mid-wipe
    if (phase === "wipe") {
      wipeClock += dt * 1000 * wipeSpeed; // clicks fast-forward the sweep
      const t = Math.min(wipeClock / SCAN_TRANSITION_MS, 1);
      planeY = THREE.MathUtils.lerp(Y_START, Y_END, smootherstep(t));
      const fadeIn = THREE.MathUtils.clamp(wipeClock / SCAN_FADE_MS, 0, 1);
      const fadeOut = THREE.MathUtils.clamp((SCAN_TRANSITION_MS - wipeClock) / SCAN_FADE_MS, 0, 1);
      scanFade = smootherstep(Math.min(fadeIn, fadeOut));
      if (t >= 1) finishWipe();
    }

    // Roles & visibility, every frame: during a wipe the displayed model
    // sits ABOVE the scan plane (clipped away from the bottom up) while the
    // revealed model materializes BELOW it; otherwise only the displayed
    // model is visible. The clipping planes only track the plane while it
    // is wiping — otherwise they park at Y_START, keeping the displayed
    // model fully intact. Outside the model bounds everything is fully
    // clipped → draw calls are skipped entirely.
    const clipY = phase === "wipe" ? planeY : Y_START;
    for (const [index, model] of models) {
      const isReveal = phase === "wipe" && index === revealIndex;
      const isShown = index === shownIndex;
      if (isReveal) {
        model.plane.normal.set(0, -1, 0);
        model.plane.constant = clipY; // keep y < clipY
      } else if (isShown) {
        model.plane.normal.set(0, 1, 0);
        model.plane.constant = -clipY; // keep y > clipY
      }
      model.group.visible = !isReveal && !isShown
        ? false
        : isReveal
          ? planeY > Y_START + 1e-4 // the sweep has not started revealing yet
          : phase === "wipe"
            ? planeY < Y_END - 1e-4 // fully clipped once the sweep tops out
            : true;
    }

    // The scan grid rides the wipe: faded in below the model, full opacity
    // through the cut, faded out above it — never a pop on or off. Skipping
    // the draw entirely once faded keeps the transparent quad free.
    scanGrid.visible = scanFade > 0;
    scanGrid.position.y = planeY;
    scanGridMaterial.opacity = SCAN_OPACITY * scanFade;

    // Keep every loaded model's animation running, visible or not —
    // swapping in mid-clip looks alive rather than frozen.
    for (const model of models.values()) model.mixer?.update(dt);

    composer.render();
  }

  /* ── dispose ──────────────────────────────────────────────────────────── */

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener("click", onCanvasClick);
      resizeObserver.disconnect();
      composer.dispose();
      scene.traverse(disposeObject3D);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
