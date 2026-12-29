"use client";

/**
 * MyWorkSection — the project-list snap screen: liquid-glass cards with
 * the project's image far left and an action that opens its link. The
 * list itself is exported as `ProjectList`, shared with HomeV2's
 * experience screen. A parallel `ExampleList` renders the example sites
 * (currently the Ironclad demo), which HomeV2 places directly below the
 * project cards. Both lists share the same `GlassCardRow`.
 */

import { motion } from "framer-motion";
import { Screen } from "@/components/screen";
import { fadeUp } from "@/components/motion";

type CardItem = {
  id: string;
  title: string;
  description: string;
  image?: string;
  href: string;
};

const PROJECTS: CardItem[] = [
  {
    id: "qyzar",
    title: "Qyzar",
    description:
      "Large-scale marketplace — full frontend and backend built with Next.js, Express, WebSockets, and PostgreSQL. At its peak making $10k+ in monthly revenue, Qyzar was a full-stack project I built and ran for over 3 years.",
    image: "/qyzar.png",
    href: "https://qyzar.us",
  },
];

// The example sites, rendered by HomeV2 below the project cards. The
// Ironclad entry points at the in-repo example (/examples/ironclad) and
// uses the site's brand mark (the nav bar's chest-armor icon, recolored
// orange — see public/examples/ironclad/chest-armor-orange.svg) as the
// thumbnail.
const EXAMPLES: CardItem[] = [
  {
    id: "ironclad",
    title: "Ironclad",
    description:
      "Single-page site for a fictional steel fabricator — snap-scrolling screens, looping video backgrounds, and a project gallery with a lightbox.",
    image: "/examples/ironclad/chest-armor-orange.svg",
    href: "/examples/ironclad",
  },
];

/** GlassCardRow — one liquid-glass card: an image far left (or a neutral
 *  gradient block while the item has no image yet), the title and
 *  description in the middle, and a "Visit" action far right. Shared by
 *  ProjectList and ExampleList; the row stagger-fades in with `inView`. */
function GlassCardRow({
  item,
  inView,
  index,
}: {
  item: CardItem;
  inView: boolean;
  index: number;
}) {
  return (
    <motion.li initial={false} {...fadeUp(inView, 0.5 + index * 0.1)}>
      <div className="glass-card flex items-center gap-4 p-3">
        {item.image ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.image}
            alt={item.title}
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
            className="h-14 w-14 shrink-0 rounded-lg object-cover [corner-shape:squircle]"
          />
        ) : (
          <div className="h-14 w-14 shrink-0 rounded-lg bg-gradient-to-br from-white/10 to-white/5 [corner-shape:squircle]" />
        )}
        <div className="min-w-0 flex-1 text-left">
          <h3 className="text-sm font-semibold text-white">{item.title}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">
            {item.description}
          </p>
        </div>
        <a
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white"
        >
          Visit
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M7 17 17 7" />
            <path d="M7 7h10v10" />
          </svg>
        </a>
      </div>
    </motion.li>
  );
}

/** ProjectList — the liquid-glass project cards: one row per project,
 *  image far left, an action that opens its link. The cards stagger-fade
 *  in when `inView` flips true (0.5s + 0.1s per row) and fade back out
 *  when it flips false. Shared by the my-work snap screen and HomeV2's
 *  experience screen. */
export function ProjectList({ inView }: { inView: boolean }) {
  return (
    <ul className="mt-6 flex w-full max-w-2xl flex-col gap-3">
      {PROJECTS.map((project, i) => (
        <GlassCardRow
          key={project.id}
          item={project}
          inView={inView}
          index={i}
        />
      ))}
    </ul>
  );
}

/** ExampleList — mirrors ProjectList for the example sites, placed by
 *  HomeV2 directly below the project cards. Same glass-card layout and
 *  fade-up stagger as the project cards. */
export function ExampleList({ inView }: { inView: boolean }) {
  return (
    <ul className="mt-6 flex w-full max-w-2xl flex-col gap-3">
      {EXAMPLES.map((example, i) => (
        <GlassCardRow
          key={example.id}
          item={example}
          inView={inView}
          index={i}
        />
      ))}
    </ul>
  );
}

export function MyWorkSection({ inView }: { inView: boolean }) {
  return (
    <Screen>
      <div className="text-backdrop text-backdrop-on flex flex-col items-center">
        <h2 className="text-2xl font-semibold text-white">My Work</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-400">
          A selection of projects I&apos;ve built end to end — from the
          backend infrastructure up through the interface.
        </p>
      </div>
      <ProjectList inView={inView} />
    </Screen>
  );
}
