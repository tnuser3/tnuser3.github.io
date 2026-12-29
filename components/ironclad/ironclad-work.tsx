"use client";

import { Bebas_Neue } from "next/font/google";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { fadeUp } from "@/components/motion";

/**
 * Our Work section for the Ironclad SF page: a 1×2 grid of project cards —
 * each with a photo, title, and description. A project with more than one
 * photo slides to the next photo every second and wraps back to the first
 * at the end; chevron buttons cycle manually, and clicking a loaded photo
 * opens it in a larger lightbox view (×, Esc, or click-outside to close).
 * The auto-advance pauses while the card is hovered or focused and while
 * its lightbox is open, so photos never move under an interaction. Cards
 * rise in with a stagger (the site's shared fade-up system) each time the
 * section snaps into view. Card styling follows the Services detail card:
 * dark charcoal surface, steel-gray hairline, safety-orange accent.
 */

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
});

/** Intro copy under the section title. */
const INTRO =
  "A look at recent projects from the shop and the field — fabricated in our yard, set by our crews, built to carry the load.";

type Project = {
  name: string;
  description: string;
  images: string[];
};

/** The featured projects shown in this section — names, copy, and image
 *  paths live here. Image files live under public/examples/ironclad/
 *  (one folder per project). */
const PROJECTS: Project[] = [
  {
    name: "Golden Gate Bridge",
    description:
      "One of the most recognizable engineering achievements in American history. The Golden Gate Bridge brought together massive steel fabrication, precision engineering, and complex structural assembly to create an iconic suspension bridge spanning San Francisco Bay.",
    images: [
      "/examples/ironclad/ggb/goldengateconstruction.jpg",
      "/examples/ironclad/ggb/goldengatetowers.jpg",
      "/examples/ironclad/ggb/goldengatewires.jpg",
    ],
  },
  {
    name: "Millau Viaduct",
    description:
      "Spanning the Tarn Valley in southern France, the Millau Viaduct stands as an extraordinary achievement in structural engineering. Featuring a massive prefabricated steel deck, seven cable-stayed pylons, and precision-engineered assemblies, the project demonstrates what modern steel construction can accomplish.",
    images: [
      "/examples/ironclad/millau/millau.jpg",
      "/examples/ironclad/millau/millauc.jpg",
      "/examples/ironclad/millau/millaupylon.jpg",
    ],
  },
  {
    name: "Walt Disney Concert Hall",
    description:
      "Designed by Frank Gehry, the Walt Disney Concert Hall showcases the possibilities of modern steel fabrication. Its sweeping architectural forms combine an intricate structural steel framework with thousands of individually shaped stainless-steel panels, creating one of the most recognizable architectural landmarks in Los Angeles.",
    images: [
      "/examples/ironclad/disney/disneyconcerthall.jpg",
      "/examples/ironclad/disney/disneyconcertpannels.jpg",
      "/examples/ironclad/disney/disneyconcertsteel.jpg",
    ],
  },
  {
    name: "Sears Tower (Willis Tower)",
    description:
      "Once the tallest building in the world, Willis Tower revolutionized skyscraper construction through its pioneering bundled-tube structural system. Its interconnected steel-framed towers work together to support the immense structure, demonstrating the importance of precision engineering, fabrication, and large-scale steel erection.",
    images: [
      "/examples/ironclad/sears/searstower.jpg",
      "/examples/ironclad/sears/searstowerconstruction.jpg",
      "/examples/ironclad/sears/searstowersteal.jpg",
    ],
  },
];

/** The photo shown in the lightbox, if any. */
type Lightbox = { project: Project; index: number };

/** How often the cards auto-advance to the next photo. */
const AUTO_ADVANCE_MS = 3700;

export function IroncladWork() {
  const [lightbox, setLightbox] = useState<Lightbox | null>(null);
  // Reveal state for the card stagger: true while the section overlaps
  // the viewport, so the cards replay their rise on every snap visit —
  // the same fade-up behavior as the home page's sections.
  const [inView, setInView] = useState(false);
  // Photo srcs that failed to load (e.g. placeholder files not added yet) —
  // those slides show a neutral block and can't open the lightbox.
  const [failedSrcs, setFailedSrcs] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const sectionRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const markFailed = useCallback((src: string) => {
    setFailedSrcs((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }, []);

  // Reveal observer: track whether the section is actually in the
  // viewport (it is the third snap screen, so it mounts offscreen).
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // While the lightbox is open: move focus into the dialog, close on Esc,
  // and lock the page's snap scroller (the section's parent) so the page
  // can't scroll behind the overlay. Focus returns to the trigger on close.
  useEffect(() => {
    if (!lightbox) return;
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    // Lock the page's snap scroller (the <main> that hosts this section)
    // while the lightbox is open. Queried fresh here rather than derived
    // from sectionRef so no element read in one effect is mutated by
    // another (react-hooks/immutability).
    const scroller = document.querySelector<HTMLElement>("main");
    const prevOverflow = scroller?.style.overflow ?? "";
    if (scroller) scroller.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (scroller) scroller.style.overflow = prevOverflow;
      previous?.focus();
    };
  }, [lightbox]);

  return (
    <section
      ref={sectionRef}
      className="no-scrollbar relative flex h-dvh snap-start flex-col overflow-y-auto bg-[#141414] pt-20"
    >
      {/* `pt-20` on the section (not the centered child) is the fixed nav's
          height: if the content ever top-aligns (overflowing the screen on
          short viewports), the heading still starts below the opaque nav.
          The child keeps only a bottom pad, so the whole screen stays within
          one viewport — 80 (nav) + content + 40 (bottom) < viewport height. */}
      <div className="relative m-auto w-full px-6 pb-10">
        <div className={`${bebas.className} max-w-5xl`}>
          <h2 className="text-6xl leading-[0.95] tracking-[0.02em] text-white md:text-7xl">
            Our Work
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-normal tracking-[0.04em] text-[#c7ccd4] md:text-xl">
            {INTRO}
          </p>
        </div>
        {/* The gallery spans the full page width (to the right edge,
            inside the shared 24px gutter) — only the header above is
            width-capped. Four columns on large screens keep the cards
            from ballooning; two on tablets, one on phones. The card
            pieces (16:10 photo, clamped description, tight spacing) are
            sized so the whole section fits one viewport on desktop —
            a taller section here would scroll internally and fight the
            page's snap. */}
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {PROJECTS.map((project, index) => (
            <ProjectCard
              // Name alone can collide (two projects may share a title),
              // so the position is appended to keep keys unique.
              key={`${project.name}-${index}`}
              project={project}
              failedSrcs={failedSrcs}
              onFail={markFailed}
              onOpen={(index) => setLightbox({ project, index })}
              lightboxOpen={lightbox?.project === project}
              inView={inView}
              index={index}
            />
          ))}
        </div>
      </div>

      {lightbox && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`${lightbox.project.name} — photo ${lightbox.index + 1} of ${lightbox.project.images.length}`}
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-6 outline-none"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.project.images[lightbox.index]}
            alt={`${lightbox.project.name}, photo ${lightbox.index + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full border border-[#9ba3af]/25 object-contain"
          />
          <button
            type="button"
            aria-label="Close enlarged view"
            onClick={() => setLightbox(null)}
            className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center border border-[#9ba3af]/40 bg-[#1a1a1a] text-white transition-colors hover:border-[#ff6a00] hover:text-[#ff6a00]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}

/** ProjectCard — one Our Work card: a photo deck on top (slides to the
 *  next photo every AUTO_ADVANCE_MS, wrapping at the ends), title, orange
 *  hairline, and description below. A project with more than one photo
 *  also gets chevron buttons for manual cycling. The card rises in with
 *  the shared fade-up when the section enters the viewport, staggered by
 *  its position. The deck is a translating flex track — the transform
 *  transition is the slide. */
function ProjectCard({
  project,
  failedSrcs,
  onFail,
  onOpen,
  lightboxOpen,
  inView,
  index,
}: {
  project: Project;
  failedSrcs: ReadonlySet<string>;
  onFail: (src: string) => void;
  onOpen: (index: number) => void;
  lightboxOpen: boolean;
  inView: boolean;
  index: number;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const hasMany = project.images.length > 1;
  const paused = hovered || focused || lightboxOpen;

  // Auto-advance: next photo every second, wrapping back to the first at
  // the end. Paused while the card is hovered/focused or its lightbox is
  // open. The interval also restarts on every change (imageIndex dep), so
  // a manual cycle always gets a full second before the next auto-slide.
  useEffect(() => {
    if (!hasMany || paused) return;
    const id = setInterval(() => {
      setImageIndex((prev) => (prev + 1) % project.images.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(id);
  }, [hasMany, paused, project.images.length, imageIndex]);

  /** Cycle manually to the previous or next photo, wrapping at the ends. */
  const cycle = (delta: number) => {
    setImageIndex(
      (prev) => (prev + delta + project.images.length) % project.images.length,
    );
  };

  // Images rendered on the server can 404 before hydration attaches the
  // onError handler (the error event doesn't bubble and never re-fires),
  // so the callback ref re-checks completeness once the client owns the
  // element: an img that finished loading broken (complete, naturalWidth
  // 0) counts as failed too. onError covers failures after hydration.
  const checkImg = (src: string) => (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth === 0) onFail(src);
  };

  return (
    <motion.article
      initial={false}
      {...fadeUp(inView, index * 0.1)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className="border border-[#9ba3af]/25 bg-[#1a1a1a]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#141414]">
        {/* Sliding track: one full-width slide per photo, translated to the
            current one. Off-screen slides aren't focusable. */}
        <div
          className="flex h-full w-full transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${imageIndex * 100}%)` }}
        >
          {project.images.map((imageSrc, i) => (
            <div key={imageSrc} className="relative h-full w-full shrink-0">
              {failedSrcs.has(imageSrc) ? (
                <div
                  aria-hidden
                  className="flex h-full w-full items-center justify-center"
                >
                  <span className="h-3.5 w-3.5 bg-[#ff6a00]/40" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpen(i)}
                  tabIndex={i === imageIndex ? 0 : -1}
                  aria-label={`View ${project.name} photo ${i + 1} of ${project.images.length} in a larger view`}
                  className="block h-full w-full cursor-zoom-in"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={checkImg(imageSrc)}
                    src={imageSrc}
                    alt={`${project.name}, photo ${i + 1} of ${project.images.length}`}
                    loading="eager"
                    decoding="async"
                    onError={() => onFail(imageSrc)}
                    className="h-full w-full object-cover"
                  />
                </button>
              )}
            </div>
          ))}
        </div>
        {hasMany && (
          <>
            <button
              type="button"
              onClick={() => cycle(-1)}
              aria-label={`${project.name} — previous photo`}
              className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-[#9ba3af]/40 bg-[#141414]/70 text-[#c7ccd4] transition-colors hover:border-[#ff6a00] hover:text-white"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => cycle(1)}
              aria-label={`${project.name} — next photo`}
              className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-[#9ba3af]/40 bg-[#141414]/70 text-[#c7ccd4] transition-colors hover:border-[#ff6a00] hover:text-white"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </>
        )}
      </div>
      <div className="p-5">
        <h3 className="text-xl leading-snug tracking-[0.08em] text-white">
          {project.name}
        </h3>
        <span aria-hidden className="mt-3 block h-1 w-14 bg-[#ff6a00]" />
        <p className="mt-3 line-clamp-4 text-sm leading-normal tracking-[0.04em] text-[#c7ccd4]">
          {project.description}
        </p>
      </div>
    </motion.article>
  );
}
