"use client";

/**
 * WavingHandDemo — full-page demonstration for the waving-hand SVG.
 *
 * Sequence (plays once per page load):
 *   1. the hand rises into the center quickly,
 *   2. waves once — rotating up and dipping slightly back down, pivoting
 *      from the image's bottom-right corner,
 *   3. exits by shooting up out of the frame quickly, and never returns,
 *   4. once the hand is gone, an intro — "Hi, I'm tnuser." plus a short
 *      description — fades in,
 *   5. after a 2s hold the intro shrinks to the top of the page; the
 *      area beneath is reserved for content to come.
 *
 * Black theme: the page is near-black and the hand is filled white, so it
 * stands out on the dark background. Clicking the hand skips the rest of
 * the wave and exits immediately. `MotionConfig reducedMotion="user"`
 * collapses the motion for visitors who prefer reduced motion.
 */

import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { WavingHandSvg } from "@/components/waving-hand-svg";

/** Duration of the single wave cycle, in seconds. */
const WAVE_DURATION_S = 2;

/** Delay before the intro fade-in begins, in seconds — just past the
 *  hand's 0.4s exit so the two never visibly overlap. */
const INTRO_FADE_DELAY_S = 0.45;

/** How long the centered intro holds before shrinking to the top, in
 *  seconds — measured from when the intro starts fading in. */
const INTRO_HOLD_S = 2;

/** Skills revealed beneath the compacted intro. Icons are served as 48px
 *  SVGs by skillicons.dev; order is the display order. */
const SKILLS: { id: string; label: string }[] = [
  { id: "nodejs", label: "Node.js" },
  { id: "php", label: "PHP" },
  { id: "dotnet", label: ".NET" },
  { id: "postgres", label: "PostgreSQL" },
  { id: "linux", label: "Linux" },
  { id: "js", label: "JavaScript" },
  { id: "cs", label: "C#" },
  { id: "react", label: "React" },
  { id: "ts", label: "TypeScript" },
  { id: "nextjs", label: "Next.js" },
];

/** Shared enter animation for the intro copy; `delay` staggers each line. */
function introTransition(delay: number) {
  return {
    opacity: { delay, duration: 0.8, ease: "easeOut" as const },
    y: { delay, duration: 0.8, ease: "easeOut" as const },
    layout: { duration: 0.6, ease: "easeInOut" as const },
  };
}

export function WavingHandDemo() {
  const [visible, setVisible] = useState(true);
  // Once true, the intro has shrunk to the top of the page.
  const [compact, setCompact] = useState(false);

  // The wave plays exactly once; when its cycle elapses the hand exits and
  // never comes back (until the page is reloaded).
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), WAVE_DURATION_S * 1000);
    return () => clearTimeout(timer);
  }, []);

  // The intro holds centered for INTRO_HOLD_S — measured from when it
  // starts fading in, hence the fade delay offset — then compacts.
  useEffect(() => {
    if (visible) return;
    const timer = setTimeout(
      () => setCompact(true),
      (INTRO_HOLD_S + INTRO_FADE_DELAY_S) * 1000,
    );
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <MotionConfig reducedMotion="user">
      {/* overflow-hidden while the hand flies through the frame; scrollable
          once the intro takes over (tall content must stay reachable). */}
      <main
        className={`relative flex min-h-screen items-center justify-center bg-[#0a0a0a] ${
          visible ? "overflow-hidden" : "overflow-y-auto"
        }`}
      >
        <AnimatePresence>
          {visible && (
            <motion.div
              key="waving-hand"
              className="cursor-pointer select-none"
              initial={{ y: "110vh" }}
              animate={{ y: 0 }}
              exit={{ y: "-130vh", transition: { duration: 0.4, ease: "easeIn" } }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => setVisible(false)}
            >
              {/* Wave layer: one sweep — up, slight dip, settle — pivoting
                  from the image's bottom-right corner. */}
              <motion.div
                animate={{ rotate: [0, 15, -4, 0] }}
                transition={{ duration: WAVE_DURATION_S, ease: "easeInOut" }}
                style={{ transformOrigin: "100% 100%" }}
              >
                <WavingHandSvg fill="#ffffff" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Intro copy: fades in once the hand is gone. Gated on the same
            `visible` state as the hand's exit — whether the wave ran its
            course or the visitor clicked to skip — so it never visibly
            overlaps the hand. Absolutely positioned so it doesn't share
            flex flow with the exiting hand. When `compact` flips, the
            container tops out and the type scales down; `layout` on each
            element turns that into one smooth shrink-and-move. */}
        {!visible && (
          <div
            className={`absolute inset-0 flex flex-col items-center px-6 text-center ${
              compact ? "justify-start pt-10" : "justify-center"
            }`}
          >
            <motion.h1
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={introTransition(INTRO_FADE_DELAY_S)}
              className={`font-semibold text-white ${
                compact ? "text-xl sm:text-2xl" : "text-4xl sm:text-5xl"
              }`}
            >
              Hi, I&apos;m tnuser.
            </motion.h1>
            <motion.p
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={introTransition(INTRO_FADE_DELAY_S + 0.15)}
              className={`max-w-xl text-neutral-400 ${
                compact ? "mt-2 text-sm" : "mt-4 text-lg"
              }`}
            >
              I&apos;m a part-time full-stack software developer with
              experience building scalable infrastructure and high-quality
              backend systems.
            </motion.p>

            {/* Skills: rises in once the intro compacts; the icons stagger
                in just after the section lands. */}
            {compact && (
              <motion.section
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.35,
                  duration: 0.5,
                  ease: "easeOut",
                }}
                className="mt-10 w-full max-w-2xl"
              >
                <h2 className="text-2xl font-semibold text-white">Skills</h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                  Skills, Software, and experience after years of learning
                  from trial and error. These skills are demonstrated on
                  several projects and businesses.
                </p>
                <ul className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {SKILLS.map((skill, i) => (
                    <motion.li
                      key={skill.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: 0.55 + i * 0.07,
                        duration: 0.4,
                        ease: "easeOut",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://skillicons.dev/icons?i=${skill.id}&theme=dark`}
                        alt={skill.label}
                        width={48}
                        height={48}
                      />
                    </motion.li>
                  ))}
                </ul>
              </motion.section>
            )}
          </div>
        )}
      </main>
    </MotionConfig>
  );
}
