"use client";

/**
 * LiquidGlassHand — the waving hand rendered as translucent glass.
 *
 * The hand's true silhouette is traced once on mount (see
 * `trace-silhouette.ts`) into a closed path that drives everything: a
 * data-URI SVG filled from it is the CSS `mask-image` of every glass layer
 * (the static `hand-glass-mask.svg`, the same union shape, is used until
 * the trace lands so there is no flicker), and stroking it draws the glass
 * rim.
 *
 * Layers, bottom to top:
 *
 *  1. Refraction lens: a WebGL canvas sampling the live shader background
 *     (`[data-shader-bg] canvas`), displaced per channel along the
 *     silhouette's alpha gradient — calm in the middle, bending hardest
 *     along the rim, so the background visibly bends through the hand.
 *     CSS `backdrop-filter` can't do this: Chromium silently ignores SVG
 *     `url(#…)` filters there, so a lens canvas is the only faithful
 *     route. Falls back to a frosted `backdrop-filter` if WebGL fails.
 *  2. Sheen: a diagonal white gradient reading as light raking across the
 *     surface.
 *  3. Rim: the traced silhouette, stroked.
 *
 * The lens samples the background at its own on-screen rect each frame,
 * so it tracks the hand through its rise, wave and exit transforms.
 * Reduced-motion visitors get a single static frame. The traced path is
 * in CSS px of the rendered box, so the mask SVG's viewBox (`0 0 size
 * size`) and the rim stroke share one unit system.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { HAND_PATHS } from "./waving-hand-paths";
import { traceSilhouette } from "./trace-silhouette";

const MASK_URL = "/hand-glass-mask.svg";

/* Lens shader */

const LENS_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const LENS_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;

void main() {
  // Edge detection on the silhouette (baked into the texture's alpha):
  // glass bends light hardest along the rim and stays calm inside.
  vec4 aR = texture2D(uTex, vUv + vec2(uTexel.x * 3.0, 0.0));
  vec4 aL = texture2D(uTex, vUv - vec2(uTexel.x * 3.0, 0.0));
  vec4 aT = texture2D(uTex, vUv + vec2(0.0, uTexel.y * 3.0));
  vec4 aB = texture2D(uTex, vUv - vec2(0.0, uTexel.y * 3.0));
  vec2 grad = vec2(aR.a - aL.a, aT.a - aB.a);
  float glen = length(grad);
  float edge = clamp(glen * 3.0, 0.0, 1.0);
  // Inward normal: near the rim, sample from deeper inside the hand.
  vec2 inward = glen > 0.0001 ? grad / glen : vec2(0.0);

  // Lens bend — no noise: a clean pull from deeper inside near the rim,
  // with a whisper of per-channel offset for chromatic aberration there.
  vec2 bend = inward * edge * 0.10;
  vec2 oR = vUv + bend * 1.35;
  vec2 oG = vUv + bend;
  vec2 oB = vUv + bend * 0.65;
  vec3 col = vec3(
    texture2D(uTex, oR).r,
    texture2D(uTex, oG).g,
    texture2D(uTex, oB).b
  );

  // Frost: soften around the green sample point (kept light so the
  // rim refraction stays visible).
  vec3 s1 = texture2D(uTex, oG + vec2(0.0025, 0.0)).rgb;
  vec3 s2 = texture2D(uTex, oG - vec2(0.0025, 0.0)).rgb;
  vec3 s3 = texture2D(uTex, oG + vec2(0.0, 0.003)).rgb;
  vec3 s4 = texture2D(uTex, oG - vec2(0.0, 0.003)).rgb;
  col = (col + (s1 + s2 + s3 + s4) * 0.25) * 0.5;

  // Re-apply the page's dark tint (a 70%-opaque #0a0a0a layer sits between
  // the background and this lens), then lift a touch so the glass reads bright.
  vec3 tint = vec3(0.039);
  col = mix(tint, col, 0.3);
  col = col * 1.25 + 0.03;

  gl_FragColor = vec4(col, 1.0);
}`;

/** Compiles the lens program; returns null on any failure. */
function buildLensProgram(
  gl: WebGLRenderingContext,
): WebGLProgram | null {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, LENS_VERT);
  const fs = compile(gl.FRAGMENT_SHADER, LENS_FRAG);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/* Component */

export function LiquidGlassHand({ size = 200 }: { size?: number }) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  // Resolves on mount: true = WebGL lens booted, false = frosted
  // backdrop-filter fallback. Until then the lens layer is absent.
  const [lens, setLens] = useState<boolean | null>(null);

  const [trace, setTrace] = useState<Awaited<
    ReturnType<typeof traceSilhouette>
  > | null>(null);

  // Trace the artwork's alpha silhouette once per size. The markup is
  // serialized straight from HAND_PATHS. On failure the static mask file
  // keeps doing the masking and the rim simply stays absent.
  useEffect(() => {
    let cancelled = false;
    const markup =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 0 80 80" ` +
      `width="${size}" height="${size}">` +
      HAND_PATHS.map((d) => `<path d="${d}"/>`).join("") +
      `</svg>`;
    traceSilhouette(
      markup,
      { x: 6, y: 0, width: 80, height: 80 },
      { width: size, height: size },
      8,
      // Small closing radius: hairline rasterization slits still get
      // bridged, but the finger gaps (≈1–2 viewBox units) stay open.
      2,
    ).then((result) => {
      if (!cancelled) setTrace(result);
    });
    return () => {
      cancelled = true;
    };
  }, [size]);

  // The silhouette as a maskable image: the traced contour filled white.
  const tracedMaskUrl = useMemo(() => {
    if (!trace) return null;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" ` +
      `width="${size}" height="${size}">` +
      `<path d="${trace.d}" fill="#ffffff"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [trace, size]);

  const maskUrl = tracedMaskUrl ?? MASK_URL;
  const maskStyle = {
    maskImage: `url("${maskUrl}")`,
    WebkitMaskImage: `url("${maskUrl}")`,
    maskSize: "100% 100%",
    WebkitMaskSize: "100% 100%",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
  } as const;

  // Boot the WebGL lens inside the first rAF callback — no synchronous
  // setState in the effect body.
  useEffect(() => {
    const canvas = glCanvasRef.current;
    if (!canvas) return;

    let raf = 0;
    let gl: WebGLRenderingContext | null = null;
    let tex: WebGLTexture | null = null;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let uTexelLoc: WebGLUniformLocation | null = null;
    let cropCtx: CanvasRenderingContext2D | null = null;
    let maskImg: HTMLImageElement | null = null;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const draw = () => {
      if (!gl || !tex || !cropCtx) return;
      // Sample the background canvas at the lens's current viewport rect
      // (it moves with the hand's rise/wave/exit transforms). A shader
      // canvas with a 0×0 backing store — real on the first frames, before
      // its ResizeObserver sizes it — can't be sampled: drawImage throws
      // InvalidStateError for a zero-dimension source. Treat it as absent
      // for the frame; the lens picks up the real background once the
      // shader reports its size.
      const bgEl = document.querySelector<HTMLCanvasElement>(
        "[data-shader-bg] canvas",
      );
      const bgCanvas =
        bgEl && bgEl.width > 0 && bgEl.height > 0 ? bgEl : null;
      const rect = canvas.getBoundingClientRect();
      const ratio = bgCanvas ? bgCanvas.width / window.innerWidth : 1;
      cropCtx.clearRect(0, 0, cropCtx.canvas.width, cropCtx.canvas.height);
      cropCtx.drawImage(
        bgCanvas ?? cropCtx.canvas,
        rect.left * ratio,
        rect.top * ratio,
        rect.width * ratio,
        rect.height * ratio,
        0,
        0,
        cropCtx.canvas.width,
        cropCtx.canvas.height,
      );
      // Bake the silhouette into the alpha channel for the shader's edge
      // detection.
      if (maskImg && maskImg.complete && maskImg.naturalWidth > 0) {
        cropCtx.globalCompositeOperation = "destination-in";
        cropCtx.drawImage(maskImg, 0, 0, cropCtx.canvas.width, cropCtx.canvas.height);
        cropCtx.globalCompositeOperation = "source-over";
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        cropCtx.canvas,
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduced) raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(() => {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        // The crop is read back every frame; keeping the buffer makes the
        // output inspectable.
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        setLens(false);
        return;
      }
      program = buildLensProgram(gl);
      if (!program) {
        setLens(false);
        return;
      }
      tex = gl.createTexture();
      buffer = gl.createBuffer();
      if (!tex || !buffer) {
        setLens(false);
        return;
      }

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const aPos = gl.getAttribLocation(program, "aPos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      const uTexLoc = gl.getUniformLocation(program, "uTex");
      uTexelLoc = gl.getUniformLocation(program, "uTexel");
      gl.uniform1i(uTexLoc, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);

      // Intermediate 2d canvas: the background crop behind this lens, with
      // the silhouette baked into its alpha (destination-in) for the
      // shader's rim detection.
      const crop = document.createElement("canvas");
      crop.width = size * 2;
      crop.height = size * 2;
      cropCtx = crop.getContext("2d");
      if (!cropCtx) {
        setLens(false);
        return;
      }
      if (uTexelLoc) {
        gl.uniform2f(uTexelLoc, 1 / crop.width, 1 / crop.height);
      }

      // Static same-origin asset for the alpha bake (keeps the crop canvas
      // untainted); if it never loads the bake is simply skipped.
      maskImg = new Image();
      maskImg.src = MASK_URL;

      setLens(true);
      draw();
    });

    return () => {
      cancelAnimationFrame(raf);
      if (gl) {
        if (tex) gl.deleteTexture(tex);
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
  }, [size]);

  return (
    <div style={{ width: size, height: size, position: "relative" }}>
      {/* Refraction lens: renders unconditionally (the boot effect needs
          its ref) and paints nothing until the GL boot lands; on failure
          the frosted fallback beneath it still works. */}
      <canvas
        ref={glCanvasRef}
        // Fixed 2x backing store — no `window.devicePixelRatio` in render
        // (it would throw during prerender / mismatch hydration).
        width={size * 2}
        height={size * 2}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          ...maskStyle,
        }}
      />
      {lens === false && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            ...maskStyle,
            backdropFilter: "blur(12px) saturate(1.4) brightness(1.2)",
            WebkitBackdropFilter: "blur(12px) saturate(1.4) brightness(1.2)",
            backgroundColor: "rgba(255, 255, 255, 0.08)",
          }}
        />
      )}

      {/* Sheen: light raking across the surface — a bright top-left sweep,
          a dim body, and a lifted lower edge. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          ...maskStyle,
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.50) 0%, rgba(255,255,255,0.20) 30%, rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.15) 82%, rgba(255,255,255,0.30) 100%)",
        }}
      />

      {/* Rim: the traced silhouette stroked as a thin white contour.
          Painted (not masked), so it reads even where the CSS mask is
          unsupported; absent while the trace runs or if it fails. */}
      {trace && (
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          style={{ position: "absolute", inset: 0 }}
          aria-hidden="true"
          focusable="false"
        >
          <path
            d={trace.d}
            fill="none"
            stroke="#ffffff"
            strokeWidth={1}
            opacity={0.85}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}
