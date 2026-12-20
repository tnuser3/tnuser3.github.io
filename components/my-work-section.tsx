"use client";

/**
 * MyWorkSection — the project-list snap screen: liquid-glass cards with
 * the project's image far left and an action that opens its link.
 */

import { motion } from "framer-motion";
import { Screen } from "@/components/screen";
import { fadeUp } from "@/components/motion";

type Project = {
  id: string;
  title: string;
  description: string;
  image: string;
  href: string;
};

const PROJECTS: Project[] = [
  {
    id: "qyzar",
    title: "Qyzar",
    description:
      "Large-scale marketplace — full frontend and backend built with Next.js, Express, WebSockets, and PostgreSQL.",
    image: "/qyzar.png",
    href: "https://qyzar.us",
  },
];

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
      <ul className="mt-6 flex w-full max-w-2xl flex-col gap-3">
        {PROJECTS.map((project, i) => (
          <motion.li key={project.id} initial={false} {...fadeUp(inView, 0.5 + i * 0.1)}>
            <div className="glass-card flex items-center gap-4 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.image}
                alt={project.title}
                width={56}
                height={56}
                loading="lazy"
                decoding="async"
                className="h-14 w-14 shrink-0 rounded-lg object-cover [corner-shape:squircle]"
              />
              <div className="min-w-0 flex-1 text-left">
                <h3 className="text-sm font-semibold text-white">{project.title}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">
                  {project.description}
                </p>
              </div>
              <a
                href={project.href}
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
        ))}
      </ul>
    </Screen>
  );
}
