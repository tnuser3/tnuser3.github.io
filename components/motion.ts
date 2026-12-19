/**
 * Shared fade-up presets for the page's motion elements.
 *
 * Every reveal on the page (intro copy, skills icons, contact copy) is
 * the same fade-up driven by an `inView` flag the page computes from its
 * snap scroller's scroll depth; `fadeUp` spreads onto any `motion.*`
 * element so the config lives in exactly one place. The intro passes
 * `inView = true` (its elements mount only while visible) with a longer
 * duration.
 */

/** Offscreen pose shared by every fade-up element. */
export const FADE_INITIAL = { opacity: 0, y: 16 };

/** Props for a fade-up reveal driven by `inView`: rises in (after
 *  `delay` seconds) when `inView` flips true, drops back out immediately
 *  when it flips false. Pair with `initial={FADE_INITIAL}` to animate on
 *  mount, or `initial={false}` to render already-settled. */
export function fadeUp(inView: boolean, delay = 0, duration = 0.4) {
  return {
    animate: inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 },
    transition: {
      delay: inView ? delay : 0,
      duration,
      ease: "easeOut" as const,
    },
  };
}
