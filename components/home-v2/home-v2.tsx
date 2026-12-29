"use client";

/**
 * HomeV2 — test page for the new home page, served at `/home-v2`.
 *
 * The live home page (app/page.tsx) is untouched; this page is the
 * iteration ground for its successor. The hero is a two-column layout —
 * copy on the left, a click-to-cycle 3D model viewer on the right (see
 * plasma-hero-engine.ts) — stacked on narrow viewports, over the page's
 * plain dark background. A minimal spinner marks user-facing model loads
 * (initial + click-driven swaps). A masked hint — "Click the viewer ›" —
 * slides out from behind the heading and slides back on the first viewer
 * click. The Experience screen follows, its heading and description pinned
 * to the top left with the skills icons — the same skillicons.dev set as
 * the live page's Skills screen — inline after the heading: they slide out
 * from behind the title, which masks them, once the screen scrolls into
 * view and slide back behind it on the way out. The live page's My Work
 * cards sit below the copy, fading up with the same in-view flag. New
 * screens slot in as sections inside the snap scroller, exactly as on
 * the live page.
 */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { createPlasmaHero } from "@/components/home-v2/plasma-hero-engine";
import { FADE_INITIAL, fadeUp } from "@/components/motion";
import { ExampleList, ProjectList } from "@/components/home/my-work-section";
import { SKILLS } from "@/components/home/skills-section";

/** Scroll depth at which the Experience screen counts as "in view", as a
 *  fraction of the screen height: the scroller is more than halfway to it.
 *  With only two screens there is no screen after it, so no upper bound. */
const EXPERIENCE_IN_VIEW_FRACTION = 0.5;

export function HomeV2() {
  const modelRef = useRef<HTMLDivElement>(null);
  // True while the viewer is loading a model the user is waiting on (the
  // initial model, or a click-driven swap into a not-yet-prefetched model).
  const [loading, setLoading] = useState(true);
  // True until the first click on the model viewer — drives the masked
  // "click the viewer" hint that slides out from behind the heading and
  // slides back once the visitor has clicked the box.
  const [hintVisible, setHintVisible] = useState(true);
  // True while the Experience screen is at least half scrolled into view —
  // drives the skills icons' masked slide out from behind its title.
  const [experienceInView, setExperienceInView] = useState(false);
  const scrollerRef = useRef<HTMLElement>(null);

  // Mount the plasma viewer into the hero's right column; the engine owns
  // the canvas and cleans up after itself on unmount.
  useEffect(() => {
    const container = modelRef.current;
    if (!container) return;
    const engine = createPlasmaHero(container, {
      onError: (message) => console.error(`[home-v2] ${message}`),
      onLoadingChange: setLoading,
    });
    return () => engine.dispose();
  }, []);

  // Track the snap scroller's scroll depth to drive the Experience screen's
  // masked icon reveal (same pattern as the live page's screen thresholds).
  // While the hero owns the view, scrollTop stays 0, so attaching the
  // listener on mount is harmless.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      const depth = el.scrollTop;
      const screenHeight = window.innerHeight;
      setExperienceInView(
        depth >= screenHeight * EXPERIENCE_IN_VIEW_FRACTION,
      );
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  return (
    // Same snap-scroller shell as the live page: full-viewport screens
    // snap-start aligned, scrollbar hidden. `tabIndex` keeps the container
    // keyboard-scrollable once more screens arrive. The body supplies the
    // #0a0a0a background.
    <main
      ref={scrollerRef}
      tabIndex={0}
      className="no-scrollbar outline-none h-dvh overscroll-none snap-y snap-mandatory overflow-y-auto"
    >
      <section className="relative flex h-dvh snap-start flex-col overflow-y-auto">
        <div className="m-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-6 py-10 md:grid-cols-2 md:gap-6">
          {/* Left column: the intro copy. */}
          <div className="text-center md:text-left">
            {/* Heading row: the `h1` stays untouched and semantic; the masked
                hint is a sibling clipped in an `overflow-hidden` box that sits
                right after the heading. Its inner span starts hidden behind
                the heading's edge (`x: -110%`, clipped away) and slides right
                into view — reading as text pulled out from behind the title.
                Baseline-aligned so the tiny hint sits on the heading's
                baseline; `flex-wrap` lets it drop to its own line on narrow
                screens, and `justify-*` mirrors the column's center/left
                alignment. */}
            <div className="flex flex-wrap items-baseline justify-center gap-x-1 md:justify-start">
              <h1 className="text-4xl font-semibold text-white sm:text-5xl">
                Hi, I&apos;m tnuser.
              </h1>
              {/* Mask: a static `overflow-hidden` box that clips the slide. It
                  stays mounted so the reveal reads as text emerging from
                  behind the heading; its inner span is the only animated piece
                  and is a direct child of `AnimatePresence`, so the exit
                  (slide-back) plays. Once the inner span unmounts the box is
                  empty (zero-size) — no gap lingers after the heading. */}
              <span className="overflow-hidden">
                <AnimatePresence>
                  {hintVisible && (
                    // Reveal: hidden -> visible after a 1s delay so the hint
                    // doesn't compete with the initial model load. Exit (first
                    // viewer click) slides it back behind the heading with no
                    // delay, then unmounts.
                    <motion.span
                      initial={{ x: "-110%" }}
                      animate={{
                        x: 0,
                        transition: { delay: 1, duration: 0.5, ease: "easeOut" },
                      }}
                      exit={{
                        x: "-110%",
                        transition: { duration: 0.5, ease: "easeIn" },
                      }}
                      className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-neutral-500"
                    >
                      Click the viewer
                      <svg
                        aria-hidden
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </div>
            <p className="mx-auto mt-4 max-w-xl text-lg text-neutral-400 md:mx-0">
              I&apos;m a part-time full-stack software developer with
              experience building scalable infrastructure and high-quality
              backend systems.
            </p>
          </div>

          {/* Right column: the plasma model. The engine appends a canvas
              that fills this box; sizing is container-driven. While a
              user-facing load is in flight, a minimal spinner + label
              overlays it — styled after the live page's scroll hint and
              revealed with the shared fade-up preset. `pointer-events-none`
              keeps clicks on the model working during a load. */}
          <div className="flex justify-center">
            <div
              ref={modelRef}
              // The engine's canvas click listener does not stop propagation,
              // so a click anywhere on the viewer bubbles up here and dismisses
              // the hint (its first job is done once the box is clicked).
              onClick={() => setHintVisible(false)}
              className="relative aspect-square w-full max-w-[520px] [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:cursor-pointer"
            >
              <AnimatePresence>
                {loading && (
                  <motion.div
                    key="model-loading"
                    role="status"
                    initial={FADE_INITIAL}
                    {...fadeUp(true, 0, 0.4)}
                    exit={{ opacity: 0, transition: { duration: 0.3, ease: "easeIn" } }}
                    className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3"
                  >
                    <div
                      aria-hidden
                      className="h-7 w-7 animate-spin rounded-full border border-neutral-800 border-t-neutral-300"
                    />
                    <span className="text-[10px] uppercase tracking-widest text-neutral-500">
                      loading
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Experience screen: heading + description pinned to the top left.
          The `max-w-6xl px-6` wrapper matches the hero's, so the text's
          left edge lines up with the hero copy's on wide screens. */}
      <section className="relative flex h-dvh snap-start flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-6 pt-10">
          {/* Heading row: the `h2` stays untouched and semantic; the skills
              icons sit inline after it. `flex-wrap` drops the mask box to
              its own line below the heading on narrow viewports, where the
              mask line simply becomes that row's left edge. */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <h2 className="text-3xl font-semibold text-white sm:text-4xl">
              Experience
            </h2>
            {/* Mask: a static `overflow-hidden` box right after the heading,
                exactly like the hero's hint — its left edge is the line the
                icons emerge from, so the title reads as the thing hiding
                them. It stays mounted and keeps the icons' layout size
                (transforms don't affect layout), so the reveal never shifts
                the description below; the inner row is the only animated
                piece, sliding right as one unit: each icon surfaces at the
                title's edge and glides into its slot, left to right. */}
            <div className="overflow-hidden">
              <motion.ul
                initial={{ x: "-110%" }}
                animate={experienceInView ? { x: 0 } : { x: "-110%" }}
                transition={
                  experienceInView
                    ? { delay: 0.2, duration: 0.6, ease: "easeOut" }
                    : { duration: 0.4, ease: "easeIn" }
                }
                className="flex flex-wrap items-center gap-3"
              >
                {SKILLS.map((skill) => (
                  <li key={skill.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://skillicons.dev/icons?i=${skill.id}&theme=dark`}
                      alt={skill.label}
                      width={48}
                      height={48}
                    />
                  </li>
                ))}
              </motion.ul>
            </div>
          </div>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-neutral-400 sm:text-lg">
            Skills, software, and expertise developed through years of
            hands-on experience, continuous learning, and trial and error.
            Proven across multiple projects, platforms, and businesses.
          </p>
          {/* The work cards, shared with the live page's My Work screen:
              left-aligned under the copy; the list carries its own fade-up
              stagger, driven by the same in-view flag as the icons. */}
          <ProjectList inView={experienceInView} />
          {/* Faint divider between the project cards and the examples list:
              hairline — "Examples" — hairline, matching the cards' width. */}
          <div className="mt-8 flex w-full max-w-2xl items-center gap-3">
            <span className="h-px flex-1 bg-white/10" />
            <span className="text-xs font-medium uppercase tracking-widest text-neutral-500">
              Examples
            </span>
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <ExampleList inView={experienceInView} />
        </div>
      </section>
    </main>
  );
}
