"use client";

/**
 * GradientOutline — an animated gradient outline around wrapped content.
 *
 * Two color profiles:
 *
 *  - "gradient" (default): a smooth multi-stop gradient from `colors` —
 *    any CSS colors.
 *  - "comet": a mostly-`secondaryColor` ring with a short `mainColor`
 *    highlight arc (base 0–80%, highlight 86–94%) that travels along the
 *    outline — ported from a card-oriented AnimatedBorder component. Runtime
 *    color changes ease over `colorTransitionDuration`, and the sweep speed
 *    ramps up smoothly over `speedTransitionDuration` (exponential approach
 *    to 360/duration, same as the source component).
 *
 * Motion (`direction`):
 *
 *  - "clockwise" / "counterclockwise" — sweeps around the outline
 *  - "up" / "down" (and "left" / "right") — slides the gradient along it
 *
 * Two rendering paths:
 *
 *  - Rect mode (default): a masked ring element around the bounding box
 *    (no background painted — transparent children show through untouched).
 *  - Silhouette mode (`followShape`): the outline traces the alpha edges of
 *    the child's SVG artwork (an inline `<svg>` or a component that renders
 *    one; hollow cutouts respected). Two pipelines:
 *
 *      · comet variant — the artwork is rasterized to a canvas and its alpha
 *        contour is traced (see trace-silhouette.ts), producing a real path
 *        along the actual edge. The base ring is a `secondaryColor` stroke
 *        on that path and the comet is a `mainColor` stroke-dasharray
 *        segment sliding along it — the highlight follows the true
 *        silhouette 100% of its orbit (fingers, gaps, wrist), in either
 *        rotational direction. Linear directions ("up"/"down"/"left"/
 *        "right") map to counterclockwise/clockwise here, since a comet can
 *        only travel along a closed outline. Falls back to the mask
 *        pipeline below if tracing fails (tainted canvas, missing viewBox,
 *        empty alpha).
 *
 *      · gradient variant — an SVG mask built from two filtered clones of
 *        the child (feFlood ∩ feMorphology-dilated alpha, minus feFlood ∩
 *        alpha) filled by a repeating `<linearGradient>` whose
 *        `gradientTransform` is driven by a rAF loop. SVG has no native
 *        conic gradient, so sweep directions are a rotating-gradient
 *        approximation: the highlight crosses the outline as a traveling
 *        glint rather than hugging the edge; linear directions slide
 *        exactly.
 *
 * The mask pipeline's `gradientTransform` is driven by a rAF loop (SMIL was
 * tried first but its painted effect stalls when the SVG sits inside
 * framer-motion's animated/layerized subtrees, even though its clock keeps
 * running). Its gradient vector is clamped to the visible viewport
 * (bbox units 0.25→0.75); otherwise the outline would only sample the middle
 * half of the gradient.
 *
 * Cost notes: the mask pipeline renders the child three times (two mask
 * clones + the original) and runs SVG filters; the comet pipeline
 * rasterizes the artwork once to a canvas (capped at 1024px) and traces it —
 * both fine for logos and icons, not intended for large, complex SVGs.
 * `width` is in CSS px in both modes.
 *
 * Accessibility: honors `prefers-reduced-motion` (static ring) in both
 * modes; the ring layers are aria-hidden.
 */

import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type SVGProps,
} from "react";
import { traceSilhouette } from "./trace-silhouette";
import styles from "./gradient-outline.module.css";

export type GradientOutlineDirection =
  | "clockwise"
  | "counterclockwise"
  | "up"
  | "down"
  | "left"
  | "right";

export type GradientOutlineVariant = "gradient" | "comet";

export interface GradientOutlineProps {
  /** Content to wrap. With `followShape`: an inline `<svg>` or a component that renders one. */
  children: ReactNode;
  /** Gradient colors — any CSS color. Two or more. Required for the "gradient" variant. */
  colors?: [string, ...string[]];
  /** Color profile: smooth multi-stop "gradient" or traveling-highlight "comet". Default `"gradient"`. */
  variant?: GradientOutlineVariant;
  /** Comet highlight color. Default `#ffffff`. */
  mainColor?: string;
  /** Comet base color. Default `#000000`. */
  secondaryColor?: string;
  /** Motion along the outline. Default `"clockwise"`. */
  direction?: GradientOutlineDirection;
  /** Seconds per full loop. Default `4`. */
  duration?: number;
  /** Outline thickness in px. Default `2`. */
  width?: number;
  /** Corner radius in px (rect mode only; silhouettes have their own shape). Default `12`. */
  radius?: number;
  /** Freeze the animation and fade the ring out. Default `false`. */
  disabled?: boolean;
  /** Seconds for the sweep speed to ramp up (exponential). Default `1.0`. */
  speedTransitionDuration?: number;
  /** Seconds for runtime comet color changes to ease in (rect mode only —
   * silhouette stops use literal colors, see note at the gradient). Default `0.5`. */
  colorTransitionDuration?: number;
  /** Trace the alpha silhouette of an SVG child instead of drawing a rectangular ring. */
  followShape?: boolean;
  /** Extra classes for the wrapper element. */
  className?: string;
}

/** Gradient-axis angle (CSS `linear-gradient`) for the sliding directions. */
const SLIDE_AXIS_DEG: Record<"up" | "down" | "left" | "right", number> = {
  up: 180,
  down: 180,
  left: 90,
  right: 90,
};

/** Directions whose motion is opposite to the gradient axis / positive rotation. */
const REVERSED_DIRECTIONS: ReadonlySet<GradientOutlineDirection> = new Set([
  "counterclockwise",
  "up",
  "left",
]);

/** Comet arc offsets (percent of one loop), ported from AnimatedBorder. */
const COMET_ARC = { start: 80, hiStart: 86, hiEnd: 94, end: 100 } as const;

function isSpinDirection(
  direction: GradientOutlineDirection,
): direction is "clockwise" | "counterclockwise" {
  return direction === "clockwise" || direction === "counterclockwise";
}

/* ------------------------------------------------------------------ */
/* Stop profiles                                                       */
/* ------------------------------------------------------------------ */

/**
 * Stops for a seamlessly looping linear slide (gradient variant).
 *
 * The pattern must be periodic with a period of exactly one box: colors
 * c1..cN spread over 0–100%, repeated once more shifted a full period up
 * (-100–0%). Animating `--go-shift` 0% → 100% then lands on an identical
 * frame, so the loop never jumps.
 */
function slideStops(colors: readonly string[]): string {
  const n = colors.length;
  const parts: string[] = [];
  for (const base of [-100, 0]) {
    for (let k = 0; k <= n; k++) {
      parts.push(
        `${colors[k % n]} calc(${base + (k * 100) / n}% + var(--go-shift))`,
      );
    }
  }
  return parts.join(", ");
}

/** Equal-spaced stops for the conic sweep; the duplicated first color closes the loop. */
function conicStops(colors: readonly string[]): string {
  return [...colors, colors[0]].join(", ");
}

/** Comet stop list for the conic sweep (rect mode), via transitionable vars. */
function cometConicStops(): string {
  const s = "var(--go-secondary-color)";
  const m = "var(--go-main-color)";
  return `${s} ${COMET_ARC.start}%, ${m} ${COMET_ARC.hiStart}%, ${m} ${COMET_ARC.hiEnd}%, ${s}`;
}

/**
 * Comet stop list for linear slides (rect mode). Like `slideStops`, the
 * pattern is duplicated one period up so the `--go-shift` loop lands on an
 * identical frame.
 */
function cometSlideStops(axisDeg: number): string {
  const s = "var(--go-secondary-color)";
  const m = "var(--go-main-color)";
  const parts: string[] = [];
  for (const base of [-100, 0]) {
    parts.push(
      `${s} calc(${base + COMET_ARC.start}% + var(--go-shift)), ` +
        `${m} calc(${base + COMET_ARC.hiStart}% + var(--go-shift)), ` +
        `${m} calc(${base + COMET_ARC.hiEnd}% + var(--go-shift)), ` +
        `${s} calc(${base + COMET_ARC.end}% + var(--go-shift))`,
    );
  }
  return `linear-gradient(${axisDeg}deg, ${parts.join(", ")})`;
}

/* ------------------------------------------------------------------ */
/* Silhouette gradient geometry                                        */
/* ------------------------------------------------------------------ */

/**
 * Linear-gradient vector (objectBoundingBox units) for the silhouette
 * gradient. The mask rect spans 200% of the viewport, so a vector covering
 * the full bbox would leave the outline sampling only the middle half of
 * the gradient; 0.25→0.75 spans exactly the visible viewport.
 */
function silhouetteVector(direction: GradientOutlineDirection) {
  if (direction === "left" || direction === "right") {
    return { x1: 0.25, y1: 0.5, x2: 0.75, y2: 0.5 };
  }
  // Spin directions rotate this horizontal vector about the center; vertical
  // slides use the perpendicular one.
  if (direction === "up" || direction === "down") {
    return { x1: 0.5, y1: 0.25, x2: 0.5, y2: 0.75 };
  }
  return { x1: 0.25, y1: 0.5, x2: 0.75, y2: 0.5 };
}

/**
 * `gradientTransform` for the silhouette gradient at a sweep angle (degrees,
 * continuous — the loop is seamless because one full turn equals exactly one
 * gradient period). Rotation sweeps a full turn; translation moves exactly
 * one vector length (0.5 bbox units = one viewport).
 */
function gradientTransformAt(
  direction: GradientOutlineDirection,
  angleDeg: number,
): string {
  if (isSpinDirection(direction)) {
    // SVG angles grow clockwise (the y axis points down).
    return `rotate(${angleDeg.toFixed(3)} 0.5 0.5)`;
  }
  const reversed = REVERSED_DIRECTIONS.has(direction);
  const p = ((angleDeg / 360) % 1 + 1) % 1;
  const travel = (reversed ? 1 - p : p) * 0.5;
  return direction === "left" || direction === "right"
    ? `translate(${travel.toFixed(5)} 0)`
    : `translate(0 ${travel.toFixed(5)})`;
}

/* ------------------------------------------------------------------ */
/* Animation state machine (ported from AnimatedBorder)                */
/* ------------------------------------------------------------------ */

/**
 * rAF loop holding { angle, speed, lastTime }: the sweep speed approaches
 * 360/duration degrees/second with exponential smoothing (time constant
 * `speedTransitionDuration`), so motion ramps up instead of snapping.
 */
function useOutlineAngleAnimation(
  writeAngle: (angleDeg: number) => void,
  duration: number,
  speedTransitionDuration: number,
  enabled: boolean,
) {
  const stateRef = useRef({ angle: 0, speed: 0, lastTime: 0 });
  const configRef = useRef({ duration, speedTransitionDuration });
  const writeRef = useRef(writeAngle);

  useEffect(() => {
    configRef.current = { duration, speedTransitionDuration };
  }, [duration, speedTransitionDuration]);

  useEffect(() => {
    writeRef.current = writeAngle;
  });

  useEffect(() => {
    if (!enabled) return;
    const state = stateRef.current;
    state.angle = 0;
    state.speed = 0;
    state.lastTime = 0;
    let raf = 0;
    const animate = (time: number) => {
      if (!state.lastTime) state.lastTime = time;
      const dt = (time - state.lastTime) / 1000;
      state.lastTime = time;

      const { duration: dur, speedTransitionDuration: ramp } =
        configRef.current;
      const targetSpeed = 360 / dur;
      const smoothing =
        ramp > 0 ? 1 - Math.exp(-dt / ramp) : 1;
      state.speed += (targetSpeed - state.speed) * smoothing;
      state.angle =
        ((state.angle + state.speed * dt) % 360 + 360) % 360;
      writeRef.current(state.angle);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);
}

function usePrefersReducedMotion(): boolean | null {
  // `null` until mounted so the server and first client render agree
  // (no hydration mismatch); reduced-motion users lose the animation right
  // after hydration instead of before it.
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function GradientOutline({
  children,
  colors,
  variant = "gradient",
  mainColor = "#ffffff",
  secondaryColor = "#000000",
  direction = "clockwise",
  duration = 4,
  width = 2,
  radius = 12,
  disabled = false,
  speedTransitionDuration = 1.0,
  colorTransitionDuration = 0.5,
  followShape = false,
  className,
}: GradientOutlineProps) {
  // Hooks are called unconditionally; each mode simply ignores what it
  // doesn't use.
  const reduced = usePrefersReducedMotion();
  const rawId = useId();
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const gradientRef = useRef<SVGLinearGradientElement | null>(null);
  const cometPathRef = useRef<SVGPathElement | null>(null);
  const childWrapRef = useRef<HTMLSpanElement | null>(null);
  const [trace, setTrace] = useState<{ d: string; totalLength: number } | null>(
    null,
  );
  const [traceFailed, setTraceFailed] = useState(false);

  const svgChild =
    isValidElement(children) &&
    // A host <svg> element, or a component element that renders one (icon
    // components are the common case). Host HTML elements ("div", "img", …)
    // cannot be traced and fall back to the rect ring.
    (typeof (children as ReactElement).type === "function" ||
      (children as ReactElement).type === "svg")
      ? (children as ReactElement<SVGProps<SVGSVGElement>>)
      : null;

  const isSilhouette = Boolean(followShape && svgChild);

  let palette: readonly string[] = [secondaryColor, mainColor];
  if (variant === "gradient") {
    if (colors && colors.length >= 2) {
      palette = colors;
    } else if (process.env.NODE_ENV !== "production") {
      console.warn(
        "GradientOutline: the gradient variant needs two or more colors; " +
          "falling back to secondaryColor → mainColor.",
      );
    }
  }

  const reversed = REVERSED_DIRECTIONS.has(direction);

  // Trace the child's alpha silhouette for the comet pipeline (re-runs if
  // the rendered box resizes; the artwork is assumed static while mounted).
  const silhouetteComet = isSilhouette && variant === "comet";
  const [resizeTick, setResizeTick] = useState(0);
  useEffect(() => {
    if (!silhouetteComet) return;
    let cancelled = false;
    const childSvg = childWrapRef.current?.querySelector("svg");
    if (!childSvg) {
      setTraceFailed(true);
      return;
    }
    const vb = readViewBox(childSvg);
    // clientWidth/Height are transform-immune, so ancestor rotations and
    // translations don't skew the measured box.
    const box = { width: childSvg.clientWidth, height: childSvg.clientHeight };
    if (!vb || !(box.width > 0 && box.height > 0)) {
      setTraceFailed(true);
      return;
    }
    traceSilhouette(childSvg.outerHTML, vb, box).then((result) => {
      if (cancelled) return;
      if (result) {
        setTrace({ d: result.d, totalLength: result.totalLength });
      } else {
        setTraceFailed(true);
      }
    });
    // Re-trace when the rendered box changes size.
    const observer = new ResizeObserver(() => setResizeTick((t) => t + 1));
    observer.observe(childSvg);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [silhouetteComet, resizeTick]);

  // Sweep-angle state machine: rect mode writes the --go-angle custom
  // property on the ring element, silhouette gradient mode writes the
  // gradient transform attribute, silhouette comet mode moves the dash
  // offset along the traced outline. Slides in rect mode stay on CSS
  // keyframes.
  useOutlineAngleAnimation(
    (angleDeg) => {
      if (isSilhouette) {
        if (variant === "comet") {
          const path = cometPathRef.current;
          if (!path || !trace || trace.totalLength <= 0) return;
          const frac = angleDeg / 360;
          // Negative dashoffset advances the dash along the path direction;
          // traced loops are normalized to clockwise on screen.
          const sign = reversed ? 1 : -1;
          path.style.strokeDashoffset = `${(sign * frac * trace.totalLength).toFixed(2)}`;
        } else {
          gradientRef.current?.setAttribute(
            "gradientTransform",
            gradientTransformAt(direction, angleDeg),
          );
        }
      } else {
        ringRef.current?.style.setProperty("--go-angle", `${angleDeg}deg`);
      }
    },
    duration,
    speedTransitionDuration,
    !disabled &&
      reduced !== true &&
      (isSilhouette || isSpinDirection(direction)),
  );

  const hostStyle = {
    "--go-duration": `${duration}s`,
    "--go-main-color": mainColor,
    "--go-secondary-color": secondaryColor,
    transition: `--go-main-color ${colorTransitionDuration}s, --go-secondary-color ${colorTransitionDuration}s`,
  } as CSSProperties;

  // ---- Rect mode -------------------------------------------------------

  if (!followShape || !svgChild) {
    const image =
      variant === "comet"
        ? isSpinDirection(direction)
          ? `conic-gradient(from var(--go-angle), ${cometConicStops()})`
          : cometSlideStops(SLIDE_AXIS_DEG[direction])
        : isSpinDirection(direction)
          ? `conic-gradient(from var(--go-angle), ${conicStops(palette)})`
          : `linear-gradient(${SLIDE_AXIS_DEG[direction]}deg, ${slideStops(palette)})`;

    const slidesViaCss = !isSpinDirection(direction);
    const animateCss =
      slidesViaCss && !disabled && reduced !== true;

    return (
      <span
        className={`${styles.host} ${className ?? ""}`}
        style={{
          ...hostStyle,
          "--go-image": image,
          "--go-width": `${width}px`,
          borderRadius: `${radius}px`,
        } as CSSProperties}
      >
        <span
          aria-hidden="true"
          ref={ringRef}
          className={
            `${styles.rectRing} ` +
            `${disabled ? styles.ringHidden : ""} ` +
            `${animateCss ? styles.slideAnim : ""} ` +
            `${animateCss && reversed ? styles.reverseAnim : ""}`
          }
        />
        {children}
      </span>
    );
  }

  // ---- Silhouette mode -------------------------------------------------

  // useId can contain characters that are awkward inside url(#…) fragments.
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, "");
  const growId = `go-grow-${uid}`;
  const holeId = `go-hole-${uid}`;
  const maskId = `go-mask-${uid}`;
  const gradId = `go-grad-${uid}`;

  // The clones inherit the child's props (className, viewBox, …) so they land
  // exactly on top of the original's box; 100%×100% pins them to the ring
  // SVG's viewport, which is the wrapper box.
  const clone = cloneElement(svgChild, { width: "100%", height: "100%" });

  const vector = silhouetteVector(direction);

  // Stop colors are LITERAL values, not var() references: CSS-variable-based
  // stop colors inside this masked/composited SVG leave the paint stale (the
  // computed style updates but the gradient never repaints — observed with
  // @property-registered, transitioned custom properties). Rect mode keeps
  // the var()/transition pattern, which is well-supported on HTML
  // backgrounds; here a comet color change applies immediately instead.
  const maskGradStops =
    variant === "comet"
      ? [
          { offset: COMET_ARC.start, color: secondaryColor },
          { offset: COMET_ARC.hiStart, color: mainColor },
          { offset: COMET_ARC.hiEnd, color: mainColor },
          { offset: COMET_ARC.end, color: secondaryColor },
        ].map((stop, index) => (
          <stop
            key={index}
            offset={`${stop.offset}%`}
            stopColor={stop.color}
          />
        ))
      : [...palette, palette[0]].map((color, index) => (
          <stop
            key={index}
            offset={`${((index / palette.length) * 100).toFixed(4)}%`}
            stopColor={color}
          />
        ));

  // Comet pipeline: the traced outline stroke. While tracing is in flight
  // the ring is simply absent (a one-time few-dozen-ms gap after mount);
  // if tracing fails we fall back to the mask ring below.
  const maskRing = (
    <svg
      className={`${styles.silhouetteRing} ${disabled ? styles.ringHidden : ""}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Outer silhouette: child's alpha, dilated by the outline width,
            flooded white. Expanding the filter region keeps the dilation
            from being clipped to the default 10% margin. */}
        <filter id={growId} x="-50%" y="-50%" width="200%" height="200%">
          <feFlood floodColor="#ffffff" result="fill" />
          <feMorphology
            in="SourceAlpha"
            operator="dilate"
            radius={width}
            result="grown"
          />
          <feComposite in="fill" in2="grown" operator="in" />
        </filter>
        {/* Original silhouette flooded black — painted over the white one
            inside the mask, it cuts the hole and leaves only the ring. */}
        <filter id={holeId} x="-50%" y="-50%" width="200%" height="200%">
          <feFlood floodColor="#000000" result="fill" />
          <feComposite in="fill" in2="SourceAlpha" operator="in" />
        </filter>
        <mask id={maskId} x="-50%" y="-50%" width="200%" height="200%">
          <g filter={`url(#${growId})`}>{clone}</g>
          <g filter={`url(#${holeId})`}>{clone}</g>
        </mask>
        <linearGradient
          ref={gradientRef}
          id={gradId}
          gradientUnits="objectBoundingBox"
          spreadMethod="repeat"
          x1={vector.x1}
          y1={vector.y1}
          x2={vector.x2}
          y2={vector.y2}
        >
          {maskGradStops}
        </linearGradient>
      </defs>
      <rect
        x="-50%"
        y="-50%"
        width="200%"
        height="200%"
        fill={`url(#${gradId})`}
        mask={`url(#${maskId})`}
      />
    </svg>
  );

  let ringLayer: ReactNode;
  if (variant === "comet" && trace) {
    // Comet arc length = the highlight arc share of the ported profile
    // (86% → 94% of one loop), clamped for tiny shapes. All stroke
    // geometry is in CSS px (the traced path's own unit system), so the
    // dash pattern cannot desynchronize from the path.
    const cometLen = Math.min(
      ((COMET_ARC.hiEnd - COMET_ARC.hiStart) / 100) * trace.totalLength,
      trace.totalLength * 0.25,
    );
    ringLayer = (
      <svg
        className={`${styles.silhouetteRing} ${disabled ? styles.ringHidden : ""}`}
        aria-hidden="true"
        focusable="false"
      >
        {/* Base ring: the true silhouette outline, stroked. The inner half
            of the stroke tucks under the opaque artwork. */}
        <path
          d={trace.d}
          fill="none"
          stroke={secondaryColor}
          strokeWidth={width}
          strokeLinejoin="round"
        />
        {/* Comet: a short dash of the same path, offset driven by the
            rAF angle machine; seamless because one loop = one full
            dashoffset period. */}
        <path
          ref={cometPathRef}
          d={trace.d}
          fill="none"
          stroke={mainColor}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={`${cometLen.toFixed(2)} ${trace.totalLength.toFixed(2)}`}
        />
      </svg>
    );
  } else if (variant === "comet" && !traceFailed) {
    ringLayer = null; // tracing in flight
  } else {
    // Gradient variant, or comet variant whose trace failed.
    ringLayer = maskRing;
  }

  return (
    <span className={`${styles.host} ${className ?? ""}`} style={hostStyle}>
      {ringLayer}
      {/* display:contents wrapper — layout is unchanged, but it gives the
          tracing effect a DOM handle on the rendered child SVG. */}
      <span ref={childWrapRef} className={styles.childWrap}>
        {children}
      </span>
    </span>
  );
}

/** Reads the child SVG's viewBox, falling back to its rendered box size. */
function readViewBox(
  svg: SVGSVGElement,
): { x: number; y: number; width: number; height: number } | null {
  const raw = svg.getAttribute("viewBox");
  if (raw) {
    const parts = raw.trim().split(/[\s,]+/).map(Number);
    if (
      parts.length === 4 &&
      parts.every((n) => Number.isFinite(n)) &&
      parts[2] > 0 &&
      parts[3] > 0
    ) {
      return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
    }
  }
  // Without a viewBox, user units equal CSS pixels.
  const width = svg.clientWidth;
  const height = svg.clientHeight;
  if (width > 0 && height > 0) {
    return { x: 0, y: 0, width, height };
  }
  return null;
}
