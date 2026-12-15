/**
 * Alpha-contour tracing for GradientOutline's silhouette comet.
 *
 * Rasterizes an inline SVG's markup to a canvas, reads the alpha channel,
 * traces the outline contour(s) with Moore-neighbor boundary following
 * (after a light blur + threshold for smooth edges), simplifies each loop
 * with Ramer–Douglas–Peucker, and returns combined SVG path data plus the
 * total path length — everything needed to stroke the true outline and run
 * a dash ("comet") along it.
 *
 * All coordinates are returned in CSS pixels of the SVG's rendered box
 * (mapped from the viewBox through `preserveAspectRatio: xMidYMid meet`),
 * so the stroke width, dash array and dash offset all share one unit
 * system with the path.
 */

export interface SilhouetteTrace {
  /** Combined path data (one subpath per contour), in CSS px. */
  d: string;
  /** Total length of all subpaths, in CSS px. */
  totalLength: number;
}

const ALPHA_THRESHOLD = 128;
/** Cap for the raster size, to bound tracing cost. */
const MAX_RASTER = 1024;

export async function traceSilhouette(
  svgMarkup: string,
  viewBox: { x: number; y: number; width: number; height: number },
  box: { width: number; height: number },
  quality = 8,
): Promise<SilhouetteTrace | null> {
  if (typeof document === "undefined") return null;
  if (!(viewBox.width > 0 && viewBox.height > 0)) return null;
  if (!(box.width > 0 && box.height > 0)) return null;

  // outerHTML of an inline (HTML-parsed) SVG lacks the xmlns declaration,
  // which an SVG document loaded as an image requires.
  const markup = /xmlns=/.test(svgMarkup)
    ? svgMarkup
    : svgMarkup.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');

  const img = new Image();
  const loaded = new Promise<boolean>((resolve) => {
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
  });
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  if (!(await loaded)) return null;

  const scale = Math.max(
    1,
    Math.min(quality, MAX_RASTER / Math.max(viewBox.width, viewBox.height, 1)),
  );
  const W = Math.max(2, Math.round(viewBox.width * scale));
  const H = Math.max(2, Math.round(viewBox.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, W, H);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, W, H).data; // throws if the canvas is tainted
  } catch {
    return null;
  }

  // Alpha channel, lightly blurred twice so thresholded contours come out
  // rounded instead of staircase-blocky.
  let alpha = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) alpha[i] = data[i * 4 + 3];
  alpha = blur3(blur3(alpha, W, H), W, H);

  const bin = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) bin[i] = alpha[i] >= ALPHA_THRESHOLD ? 1 : 0;

  // Morphological closing: bridges the transparent slits between the
  // artwork's overlapping paths — in this artwork they run deep into the
  // palm, and a comet traveling the raw contour would dive into each slit,
  // split into pieces, and linger (the path descends and re-ascends
  // adjacently inside a ~1-unit-wide slit). Closing with radius r fills
  // slits up to 2r wide permanently; 12 (≈3 viewBox units at quality 8)
  // bridges these slits while the wide concavities (the thumb/index valley,
  // enclosed holes) survive.
  const closed = closeBinary(bin, W, H, 12);

  const loops = traceBoundaryLoops(closed, W, H);
  if (loops.length === 0) return null;

  // viewBox → CSS px (preserveAspectRatio="xMidYMid meet" semantics), so the
  // path lives in the same pixel space the SVG strokes it with.
  const fit = Math.min(box.width / viewBox.width, box.height / viewBox.height);
  const offsetX =
    (box.width - viewBox.width * fit) / 2 - viewBox.x * fit;
  const offsetY =
    (box.height - viewBox.height * fit) / 2 - viewBox.y * fit;
  const toBoxPx = (px: number, py: number): [number, number] => {
    const vx = viewBox.x + (px + 0.5) / scale;
    const vy = viewBox.y + (py + 0.5) / scale;
    return [vx * fit + offsetX, vy * fit + offsetY];
  };

  const simplified = loops
    .map((loop) => {
      const points = loop.map(([px, py]) => toBoxPx(px, py));
      const smoothed = simplifyClosedPolygon(points, (1.2 / scale) * fit);
      return smoothed.length >= 3 ? smoothed : null;
    })
    .filter((p): p is Array<[number, number]> => p !== null);

  if (simplified.length === 0) return null;

  const lengths = simplified.map(polyLength);
  const maxLength = Math.max(...lengths);
  const minLength = Math.max(2, maxLength * 0.02); // drop specks

  let d = "";
  let totalLength = 0;
  for (let i = 0; i < simplified.length; i++) {
    if (lengths[i] < minLength) continue;
    // Enforce one winding (positive shoelace area = clockwise on screen with
    // y pointing down) so dash travel direction is consistent across loops.
    if (signedArea(simplified[i]) < 0) simplified[i].reverse();
    totalLength += lengths[i];
    d +=
      `M${simplified[i][0][0].toFixed(2)} ${simplified[i][0][1].toFixed(2)}` +
      simplified[i]
        .slice(1)
        .map(([x, y]) => `L${x.toFixed(2)} ${y.toFixed(2)}`)
        .join("") +
      "Z";
  }

  if (!d || totalLength <= 0) return null;
  return { d, totalLength };
}

/** In-place 3-tap separable box blur (one full pass). */
function blur3(
  src: Float32Array<ArrayBufferLike>,
  W: number,
  H: number,
): Float32Array<ArrayBuffer> {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      tmp[i] =
        (src[y * W + Math.max(0, x - 1)] + src[i] + src[y * W + Math.min(W - 1, x + 1)]) / 3;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      out[y * W + x] =
        (tmp[Math.max(0, y - 1) * W + x] + tmp[y * W + x] + tmp[Math.min(H - 1, y + 1) * W + x]) / 3;
    }
  }
  return out;
}

/**
 * Morphological closing: dilation followed by erosion with a 3×3 structuring
 * element, `radius` iterations each (diamond-shaped at the pixel level).
 */
function closeBinary(
  bin: Uint8Array,
  W: number,
  H: number,
  radius: number,
): Uint8Array {
  let current = bin;
  for (let i = 0; i < radius; i++) current = dilate3(current, W, H);
  for (let i = 0; i < radius; i++) current = erode3(current, W, H);
  return current;
}

function dilate3(
  bin: Uint8Array,
  W: number,
  H: number,
): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      out[i] =
        bin[i] ||
        (x > 0 && bin[i - 1]) ||
        (x < W - 1 && bin[i + 1]) ||
        (y > 0 && bin[i - W]) ||
        (y < H - 1 && bin[i + W])
          ? 1
          : 0;
    }
  }
  return out;
}

function erode3(
  bin: Uint8Array,
  W: number,
  H: number,
): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      out[i] =
        bin[i] &&
        (x === 0 || bin[i - 1]) &&
        (x === W - 1 || bin[i + 1]) &&
        (y === 0 || bin[i - W]) &&
        (y === H - 1 || bin[i + W])
          ? 1
          : 0;
    }
  }
  return out;
}

/**
 * Moore-neighbor boundary tracing with a simple stop when the walk returns
 * to its start pixel. Returns one loop per unvisited boundary component, as
 * pixel-coordinate lists.
 */
function traceBoundaryLoops(
  bin: Uint8Array,
  W: number,
  H: number,
): Array<Array<[number, number]>> {
  const visited = new Uint8Array(W * H);
  const fg = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < W && y < H && bin[y * W + x] === 1;
  const isBoundary = (x: number, y: number) =>
    fg(x, y) && (!fg(x + 1, y) || !fg(x - 1, y) || !fg(x, y + 1) || !fg(x, y - 1));

  // 8-neighborhood, clockwise starting East (screen coords, y down).
  const dirs: Array<[number, number]> = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];

  const loops: Array<Array<[number, number]>> = [];
  for (let startY = 0; startY < H; startY++) {
    for (let startX = 0; startX < W; startX++) {
      if (visited[startY * W + startX] || !isBoundary(startX, startY)) continue;

      const contour: Array<[number, number]> = [];
      let cx = startX;
      let cy = startY;
      // Backtrack direction: pointing from the current pixel to the one we
      // came from; starts "West" so the first search heads clockwise.
      let back = 6;
      const maxSteps = 4 * (W + H) + 8;
      for (let step = 0; step < maxSteps; step++) {
        contour.push([cx, cy]);
        visited[cy * W + cx] = 1;
        let moved = false;
        for (let i = 1; i <= 8; i++) {
          const d = (back + i) % 8;
          const nx = cx + dirs[d][0];
          const ny = cy + dirs[d][1];
          if (fg(nx, ny)) {
            cx = nx;
            cy = ny;
            back = (d + 4) % 8;
            moved = true;
            break;
          }
        }
        if (!moved) break; // isolated single pixel
        if (cx === startX && cy === startY) break; // loop closed
      }

      if (contour.length >= 3) loops.push(contour);
    }
  }
  return loops;
}

/** Ramer–Douglas–Peucker simplification for a closed polygon. */
function simplifyClosedPolygon(
  points: Array<[number, number]>,
  epsilon: number,
): Array<[number, number]> {
  if (points.length < 5) return points;
  const mid = Math.floor(points.length / 2);
  const first = rdpOpen(points.slice(0, mid + 1), epsilon);
  const second = rdpOpen(points.slice(mid), epsilon);
  // second[0] === points[mid] === last of first — drop the duplicate.
  return [...first, ...second.slice(1)];
}

function rdpOpen(
  points: Array<[number, number]>,
  epsilon: number,
): Array<[number, number]> {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [s, e] = stack.pop() as [number, number];
    const [x1, y1] = points[s];
    const [x2, y2] = points[e];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const norm = Math.hypot(dx, dy) || 1e-9;
    let maxDist = 0;
    let index = -1;
    for (let i = s + 1; i < e; i++) {
      const [px, py] = points[i];
      const dist = Math.abs((px - x1) * dy - (py - y1) * dx) / norm;
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (maxDist > epsilon && index > 0) {
      keep[index] = 1;
      stack.push([s, index], [index, e]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

function polyLength(points: Array<[number, number]>): number {
  let length = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    length += Math.hypot(x2 - x1, y2 - y1);
  }
  return length;
}

/** Shoelace signed area; positive = clockwise on screen (y axis points down). */
function signedArea(points: Array<[number, number]>): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}
