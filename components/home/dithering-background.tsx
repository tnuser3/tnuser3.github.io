/**
 * DitheringBackground — the page's animated background: the Paper Design
 * `Dithering` shader, fixed behind all content (`fixed inset-0 -z-10`),
 * rendering a black field with green dithered noise. The shader canvas
 * always matches the viewport and resizes with the window.
 *
 * The waving hand's glass lens (see liquid-glass-hand.tsx) samples this
 * canvas every frame to render the refraction.
 */

import { Dithering } from "@paper-design/shaders-react";

/** Stable style/context objects — inline literals would get a new
 *  identity every render and break memo comparisons downstream. */
const CANVAS_STYLE = { width: "100%", height: "100%" } as const;
const WEBGL_CONTEXT_ATTRIBUTES = { preserveDrawingBuffer: true } as const;

export function DitheringBackground() {
  return (
    <div className="fixed inset-0 -z-10" aria-hidden="true" data-shader-bg>
      <Dithering
        style={CANVAS_STYLE}
        // preserveDrawingBuffer: the waving hand's glass lens reads this
        // canvas every frame. Without it the drawing buffer is cleared
        // after compositing and the read comes back transparent black.
        webGlContextAttributes={WEBGL_CONTEXT_ATTRIBUTES}
        colorBack="#000000"
        colorFront="#56ae6c"
        speed={0.47}
        scale={2.63}
        type="2x2"
        shape="simplex"
        size={4.8}
        offsetY={0.28}
      />
    </div>
  );
}
