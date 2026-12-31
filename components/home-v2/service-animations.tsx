"use client";

/**
 * The Services cards' animations: one small monochrome widget per
 * service, themed to its copy — a skeleton app assembling itself
 * (full-stack), request traffic between service nodes (backend), a row
 * scan over a database (data), and a bug-to-fix cycle (consulting).
 *
 * Each widget fills its card's animation slot and takes an `active`
 * flag: when the Services screen is out of view, or the visitor prefers
 * reduced motion, it renders a static settled frame instead of the
 * loop — matching the page's other in-view-driven reveals.
 *
 * Looping pieces use cycle-length keyframes with a one-off `delay` for
 * their stagger: the delay shifts the first playthrough only, and since
 * every repeat covers the whole cycle, the stagger holds across it.
 */

import { motion, useReducedMotion } from "framer-motion";
import type { ComponentType } from "react";

type ServiceArtProps = { active: boolean };

/** Full-stack: a skeleton browser window whose page assembles itself —
 *  chrome dots, nav bar, hero, then two content cards — holds, and
 *  resets. */
export function FullStackArt({ active }: ServiceArtProps) {
  const reduced = useReducedMotion();
  const on = active && reduced !== true;
  // The build loop: each piece fades in on its own beat, holds, and the
  // page clears before the cycle restarts.
  const build = (delay: number) =>
    on
      ? {
          initial: { opacity: 0 },
          animate: { opacity: [0, 1, 1, 0] },
          transition: {
            duration: 4,
            times: [0, 0.18, 0.8, 0.92],
            repeat: Infinity,
            delay,
            ease: "easeOut" as const,
          },
        }
      : {
          initial: { opacity: 0.6 },
          animate: { opacity: 0.6 },
          transition: { duration: 0 },
        };

  return (
    // Height-adaptive: the box fills the slot (capped, so it never gets
    // huge) and the page blocks grow with flex — the same widget fills
    // the short single-column slot on mobile and the tall grid rows on
    // desktop without clipping.
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex h-full max-h-[220px] w-[72%] max-w-[300px] flex-col rounded-lg border border-white/10 bg-white/[0.03] p-2">
        {/* Chrome bar: three dots, then the page builds below them. */}
        <div className="flex shrink-0 items-center gap-1">
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              className="h-1.5 w-1.5 rounded-full bg-white/25"
              {...build(dot * 0.08)}
            />
          ))}
        </div>
        <motion.div
          className="mt-1.5 h-1.5 w-3/4 shrink-0 rounded-sm bg-white/10"
          {...build(0.25)}
        />
        <motion.div
          className="mt-1.5 min-h-6 flex-[3] rounded-sm bg-white/10"
          {...build(0.5)}
        />
        <div className="mt-1.5 grid min-h-6 flex-[2] grid-cols-2 gap-2">
          <motion.div className="rounded-sm bg-white/10" {...build(0.75)} />
          <motion.div className="rounded-sm bg-white/10" {...build(0.9)} />
        </div>
      </div>
    </div>
  );
}

/** Backend: a small service graph — an entry point feeding two services
 *  that feed the store, request dots travelling the edges, and one leg
 *  carrying replies back. */
const NODES = {
  entry: [35, 60],
  top: [100, 26],
  bottom: [100, 94],
  store: [165, 60],
} as const;

const EDGES: [keyof typeof NODES, keyof typeof NODES][] = [
  ["entry", "top"],
  ["entry", "bottom"],
  ["top", "store"],
  ["bottom", "store"],
  ["store", "top"],
];

export function BackendArt({ active }: ServiceArtProps) {
  const reduced = useReducedMotion();
  const on = active && reduced !== true;
  // One dot per edge: it eases in at the source, rides the edge, and
  // fades at the destination before the gap.
  const traffic = (leg: (typeof EDGES)[number], delay: number) =>
    on
      ? {
          initial: { cx: NODES[leg[0]][0], cy: NODES[leg[0]][1], opacity: 0 },
          animate: {
            cx: [NODES[leg[0]][0], NODES[leg[1]][0], NODES[leg[1]][0]],
            cy: [NODES[leg[0]][1], NODES[leg[1]][1], NODES[leg[1]][1]],
            opacity: [0, 1, 0],
          },
          transition: {
            duration: 3,
            times: [0, 0.55, 1],
            repeat: Infinity,
            delay,
            ease: "linear" as const,
          },
        }
      : {
          initial: { opacity: 0 },
          animate: { opacity: 0 },
          transition: { duration: 0 },
        };

  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" fill="none" aria-hidden>
      {EDGES.map(([from, to], i) => (
        <line
          key={i}
          x1={NODES[from][0]}
          y1={NODES[from][1]}
          x2={NODES[to][0]}
          y2={NODES[to][1]}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={1.5}
        />
      ))}
      {Object.values(NODES).map(([cx, cy]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={9}
          fill="rgba(255,255,255,0.05)"
          stroke="rgba(255,255,255,0.25)"
          strokeWidth={1.5}
        />
      ))}
      {EDGES.map((leg, i) => (
        <motion.circle
          key={`dot-${i}`}
          r={2.5}
          fill="rgba(255,255,255,0.7)"
          {...traffic(leg, i * 0.55)}
        />
      ))}
    </svg>
  );
}

/** Data: a database cylinder beside a table whose rows light up in scan
 *  order, with a blinking terminal caret underneath. */
export function DatabaseArt({ active }: ServiceArtProps) {
  const reduced = useReducedMotion();
  const on = active && reduced !== true;
  // The scan: the highlight parks on each row in turn, then clears —
  // y and width step together so it always matches the row under it.
  const scan = on
    ? {
        initial: { y: 20, width: 106, opacity: 0 },
        animate: {
          y: [20, 20, 42, 42, 64, 64, 86, 86],
          width: [106, 106, 88, 88, 96, 96, 70, 70],
          opacity: [0, 1, 1, 1, 1, 1, 1, 0],
        },
        transition: {
          duration: 4,
          times: [0, 0.06, 0.14, 0.3, 0.38, 0.54, 0.62, 0.8],
          repeat: Infinity,
          ease: "linear" as const,
        },
      }
    : {
        initial: { opacity: 0 },
        animate: { opacity: 0 },
        transition: { duration: 0 },
      };
  // The caret: a plain terminal blink.
  const caret = on
    ? {
        initial: { opacity: 1 },
        animate: { opacity: [1, 1, 0, 0] },
        transition: {
          duration: 1.1,
          times: [0, 0.45, 0.55, 1],
          repeat: Infinity,
          ease: "linear" as const,
        },
      }
    : {
        initial: { opacity: 0.6 },
        animate: { opacity: 0.6 },
        transition: { duration: 0 },
      };

  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" fill="none" aria-hidden>
      {/* The database cylinder. */}
      <path
        d="M21 28v46a17 6 0 0 0 34 0V28"
        fill="rgba(255,255,255,0.05)"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth={1.5}
      />
      <ellipse
        cx={38}
        cy={28}
        rx={17}
        ry={6}
        fill="rgba(255,255,255,0.08)"
        stroke="rgba(255,255,255,0.25)"
        strokeWidth={1.5}
      />
      <path d="M21 44a17 6 0 0 0 34 0" stroke="rgba(255,255,255,0.12)" strokeWidth={1.5} />
      <path d="M21 60a17 6 0 0 0 34 0" stroke="rgba(255,255,255,0.12)" strokeWidth={1.5} />
      {/* The rows, swept in order by the scan highlight. */}
      <rect x={82} y={20} width={106} height={14} rx={3} fill="rgba(255,255,255,0.08)" />
      <rect x={82} y={42} width={88} height={14} rx={3} fill="rgba(255,255,255,0.08)" />
      <rect x={82} y={64} width={96} height={14} rx={3} fill="rgba(255,255,255,0.08)" />
      <rect x={82} y={86} width={70} height={14} rx={3} fill="rgba(255,255,255,0.08)" />
      <motion.rect
        x={82}
        height={14}
        rx={3}
        fill="rgba(255,255,255,0.28)"
        {...scan}
      />
      {/* Terminal caret under the cylinder. */}
      <rect x={21} y={104} width={44} height={2} rx={1} fill="rgba(255,255,255,0.12)" />
      <motion.rect
        x={21}
        y={102}
        width={2}
        height={6}
        rx={1}
        fill="rgba(255,255,255,0.6)"
        {...caret}
      />
    </svg>
  );
}

/** Consulting: three code lines where the middle one carries a bug — a
 *  flickering ✕ that gives way to a ✓ as the line heals. */
export function ConsultingArt({ active }: ServiceArtProps) {
  const reduced = useReducedMotion();
  const on = active && reduced !== true;
  // The cycle: the bug flickers while the line sits dim, the ✕ gives
  // way to a ✓ as the line heals, it holds, then resets.
  const heal = on
    ? {
        initial: { opacity: 0.3 },
        animate: { opacity: [0.3, 0.3, 1, 1, 0.3] },
        transition: {
          duration: 5,
          times: [0, 0.34, 0.5, 0.9, 1],
          repeat: Infinity,
          ease: "easeInOut" as const,
        },
      }
    : {
        initial: { opacity: 0.7 },
        animate: { opacity: 0.7 },
        transition: { duration: 0 },
      };
  const bug = on
    ? {
        initial: { opacity: 1 },
        animate: { opacity: [1, 0.3, 1, 0.3, 1, 0, 0] },
        transition: {
          duration: 5,
          times: [0, 0.06, 0.12, 0.18, 0.24, 0.36, 1],
          repeat: Infinity,
          ease: "linear" as const,
        },
      }
    : {
        initial: { opacity: 0 },
        animate: { opacity: 0 },
        transition: { duration: 0 },
      };
  const fixed = on
    ? {
        initial: { opacity: 0 },
        animate: { opacity: [0, 0, 1, 1, 0] },
        transition: {
          duration: 5,
          times: [0, 0.4, 0.5, 0.92, 1],
          repeat: Infinity,
          ease: "easeInOut" as const,
        },
      }
    : {
        initial: { opacity: 0.7 },
        animate: { opacity: 0.7 },
        transition: { duration: 0 },
      };
  // The healthy lines breathe on their own clock, independent of the
  // fix cycle.
  const idle = on
    ? {
        initial: { opacity: 0.5 },
        animate: { opacity: [0.5, 0.8, 0.5] },
        transition: {
          duration: 3,
          repeat: Infinity,
          ease: "easeInOut" as const,
        },
      }
    : {
        initial: { opacity: 0.6 },
        animate: { opacity: 0.6 },
        transition: { duration: 0 },
      };

  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" fill="none" aria-hidden>
      <motion.rect
        x={24}
        y={30}
        width={110}
        height={9}
        rx={4.5}
        fill="rgba(255,255,255,0.12)"
        {...idle}
      />
      <motion.rect
        x={24}
        y={58}
        width={80}
        height={9}
        rx={4.5}
        fill="rgba(255,255,255,0.12)"
        {...heal}
      />
      <motion.rect
        x={24}
        y={86}
        width={132}
        height={9}
        rx={4.5}
        fill="rgba(255,255,255,0.12)"
        {...idle}
      />
      {/* The ✕ marking the bug, past the middle line's end. */}
      <motion.g
        {...bug}
        stroke="rgba(255,255,255,0.55)"
        strokeWidth={1.5}
        strokeLinecap="round"
      >
        <path d="M111 59.5l6 6M117 59.5l-6 6" />
      </motion.g>
      {/* The ✓ once the fix lands. */}
      <motion.path
        d="M110 62.5l2.5 3 5-6"
        stroke="rgba(255,255,255,0.7)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...fixed}
      />
    </svg>
  );
}

/** One widget per Services entry id; home-v2 looks these up by
 *  `service.id`. */
export const SERVICE_ART: Record<string, ComponentType<ServiceArtProps>> = {
  "full-stack": FullStackArt,
  backend: BackendArt,
  data: DatabaseArt,
  consulting: ConsultingArt,
};
