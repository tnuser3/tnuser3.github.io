"use client";

/**
 * The landing sequence.
 *
 * The hand and intro copy fade in together, the hand waves once, then
 * exits upward while the copy glides to center and shrinks to its compact
 * scale; only then does scrolling unlock. The page is a four-screen snap
 * scroller (intro → skills → my work → contact).
 *
 * Clicking the hand skips straight to the exit. `MotionConfig
 * reducedMotion="user"` collapses the motion for reduced-motion visitors.
 */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { DitheringBackground } from "@/components/home/dithering-background";
import { Screen } from "@/components/screen";
import { LiquidGlassHand } from "@/components/home/liquid-glass-hand";
import { SkillsSection } from "@/components/home/skills-section";
import { MyWorkSection } from "@/components/home/my-work-section";
import { ContactSection } from "@/components/home/contact-section";
import { FADE_INITIAL, fadeUp } from "@/components/motion";

/** Duration of the single wave cycle, in seconds. */
const WAVE_DURATION_S = 2;

/** How long `.smooth-compact` takes to shrink the copy. Scrolling stays
 *  locked until the shrink settles, so neither animation can be
 *  interrupted mid-flight. */
const SHRINK_DURATION_MS = 600;

/** Scroll depths at which the skills, work and contact screens count as
 *  "in view", as fractions of the screen height: a screen is in view once the
 *  scroller is more than halfway to it and before the user is more than
 *  halfway to the screen after it (so its content fades back out once
 *  they scroll past). */
const SKILLS_IN_VIEW_FRACTION = 0.5;
const WORK_IN_VIEW_FRACTION = 1.5;
const CONTACT_IN_VIEW_FRACTION = 2.5;

/** ScrollHint — the subtle "scroll" chevron at the bottom of the intro
 *  screen, telling visitors there's another screen below. Fades in when
 *  `visible` flips true, fades out when it flips false (and can fade back
 *  in again — the page owns the visibility logic). */
function ScrollHint({ visible }: { visible: boolean }) {
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-6 flex flex-col items-center gap-1"
      initial={{ opacity: 0 }}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{
        duration: 0.5,
        ease: "easeOut",
        delay: visible ? 0.3 : 0,
      }}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-neutral-400"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
      <span className="text-[10px] uppercase tracking-widest text-neutral-500">
        scroll
      </span>
    </motion.div>
  );
}

export default function Home() {
  const [visible, setVisible] = useState(true);
  // Once true, the copy has shrunk to its compact size.
  const [compact, setCompact] = useState(false);
  // Once true, scrolling is unlocked and the scroll hint shows.
  const [unlocked, setUnlocked] = useState(false);
  // True once the user has scrolled away from the intro screen.
  const [scrolled, setScrolled] = useState(false);
  // True while the skills screen is at least half visible — drives the
  // icon stagger.
  const [skillsInView, setSkillsInView] = useState(false);
  // True while the my-work screen is half visible — drives its stagger.
  const [workInView, setWorkInView] = useState(false);
  // True while the contact screen is at least half visible — drives its
  // stagger.
  const [contactInView, setContactInView] = useState(false);
  const scrollerRef = useRef<HTMLElement>(null);

  // The wave plays exactly once; when its cycle elapses the hand exits
  // for good.
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), WAVE_DURATION_S * 1000);
    return () => clearTimeout(timer);
  }, []);

  // Scrolling unlocks only after the exit AND the shrink have both
  // finished.
  useEffect(() => {
    if (!compact) return;
    const timer = setTimeout(() => setUnlocked(true), SHRINK_DURATION_MS);
    return () => clearTimeout(timer);
  }, [compact]);

  // Track the snap scroller's scroll depth to drive the screens'
  // animations. While scroll is locked, scrollTop stays 0, so attaching
  // the listener on mount is harmless.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      const depth = el.scrollTop;
      const screenHeight = window.innerHeight;
      setScrolled(depth > 8);
      setSkillsInView(
        depth >= screenHeight * SKILLS_IN_VIEW_FRACTION &&
          depth < screenHeight * WORK_IN_VIEW_FRACTION,
      );
      setWorkInView(
        depth >= screenHeight * WORK_IN_VIEW_FRACTION &&
          depth < screenHeight * CONTACT_IN_VIEW_FRACTION,
      );
      setContactInView(depth >= screenHeight * CONTACT_IN_VIEW_FRACTION);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <DitheringBackground />
      <MotionConfig reducedMotion="user">
        {/* Snap scroller: each screen is exactly one viewport tall and
            snap-start aligned, so even a small scroll glides to the next
            screen. The scrollbar is hidden — one appearing after the shrink
            would shift the centered copy; `tabIndex` keeps the container
            keyboard-scrollable. */}
        <main
          ref={scrollerRef}
          tabIndex={0}
          className={`no-scrollbar outline-none h-dvh overscroll-none snap-y snap-mandatory bg-[#0a0a0a]/70 ${
            unlocked ? "overflow-y-auto" : "overflow-y-hidden"
          }`}
        >
          {/* Intro screen: hand + copy, with the scroll hint pinned to the
              bottom edge. */}
          <Screen footer={<ScrollHint visible={unlocked && !scrolled} />}>
            <AnimatePresence
              // Compaction starts the instant the hand is gone, so the
              // copy glides to center and shrinks in one continuous motion.
              onExitComplete={() => setCompact(true)}
            >
              {visible && (
                <motion.div
                  key="waving-hand"
                  className="mb-6 cursor-pointer select-none"
                  initial={FADE_INITIAL}
                  {...fadeUp(true, 0, 0.8)}
                  // Exit: shoot up out of the frame while the hand's layout
                  // space collapses. The margin ends at exactly
                  // -(200px box + 24px mb-6 gap); landing past that makes
                  // the copy snap when the element unmounts.
                  exit={{
                    y: "-130vh",
                    marginBottom: -200,
                    transition: { duration: 0.4, ease: "easeIn" },
                  }}
                  onClick={() => setVisible(false)}
                >
                  {/* One sweep — up, slight dip, settle — pivoting from the
                      image's bottom-right corner. */}
                  <motion.div
                    animate={{ rotate: [0, 15, -4, 0] }}
                    transition={{ duration: WAVE_DURATION_S, ease: "easeInOut" }}
                    style={{ transformOrigin: "100% 100%" }}
                  >
                    <LiquidGlassHand size={200} />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Intro copy: fades in with the hand and stays after it exits;
                `compact` scales the type down via a real font-size
                transition (`.smooth-compact`) while the flex stack keeps it
                centered. The wrapper's backdrop (`.text-backdrop`) fades in
                once the wave phase ends (`compact`), easing the copy off the
                dithered background. */}
            <div
              className={`text-backdrop flex flex-col items-center ${
                compact ? "text-backdrop-on" : ""
              }`}
            >
              <motion.h1
                initial={FADE_INITIAL}
                {...fadeUp(true, 0, 0.8)}
                className={`smooth-compact font-semibold text-white ${
                  compact ? "text-xl sm:text-2xl" : "text-4xl sm:text-5xl"
                }`}
              >
                Hi, I&apos;m tnuser.
              </motion.h1>
              <motion.p
                initial={FADE_INITIAL}
                {...fadeUp(true, 0.15, 0.8)}
                className={`smooth-compact max-w-xl text-neutral-400 ${
                  compact ? "mt-2 text-sm" : "mt-4 text-lg"
                }`}
              >
                I&apos;m a part-time full-stack software developer with
                experience building scalable infrastructure and high-quality
                backend systems.
              </motion.p>
            </div>
          </Screen>

          {/* Skills screen: slides in from below as the intro slides out. */}
          <SkillsSection inView={skillsInView} />

          {/* My Work screen: the liquid-glass project list. */}
          <MyWorkSection inView={workInView} />

          {/* Contact screen: the final screen of the sequence. */}
          <ContactSection inView={contactInView} />
        </main>
      </MotionConfig>
    </>
  );
}
