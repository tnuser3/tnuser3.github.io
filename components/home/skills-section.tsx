"use client";

/**
 * SkillsSection — the second snap screen: the skills grid. The icons
 * stagger-fade in when the screen scrolls into view (`inView`) and fade
 * back out when the user scrolls away. Icons are served as 48px SVGs
 * by skillicons.dev, in display order. The list is exported: HomeV2's
 * Experience screen renders the same icons.
 */

import { motion } from "framer-motion";
import { Screen } from "@/components/screen";
import { fadeUp } from "@/components/motion";

export const SKILLS: { id: string; label: string }[] = [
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

export function SkillsSection({ inView }: { inView: boolean }) {
  return (
    <Screen>
      {/* Faint black panel easing the copy off the dithered background;
          this screen is only reachable after the wave phase, so it is
          always on. */}
      <div className="text-backdrop text-backdrop-on flex flex-col items-center">
        <h2 className="text-2xl font-semibold text-white">Skills</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-400">
          Skills, software, and expertise developed through years of hands-on
          experience, continuous learning, and trial and error. Proven across
          multiple projects, platforms, and businesses.
        </p>
      </div>
      <ul className="mt-6 flex max-w-2xl flex-wrap items-center justify-center gap-3">
        {SKILLS.map((skill, i) => (
          <motion.li key={skill.id} initial={false} {...fadeUp(inView, 0.4 + i * 0.05)}>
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
    </Screen>
  );
}
