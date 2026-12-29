"use client";

import { useState } from "react";
import { Bebas_Neue } from "next/font/google";
import { LazyVideo } from "@/components/ironclad/lazy-video";

/**
 * Services section for the Ironclad SF page: a background video that follows
 * the selected service (same treatment as the hero — slight blur, dim, and
 * lazy-loaded/crossfaded by the shared LazyVideo system), an intro, a button
 * array of services, and a detail card.
 */

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
});

/** Intro copy under the section title. */
const INTRO =
  "We've got your back. Whether it's welding, processing, machining, forming, or custom fabrication, you can count on us to get the job done right. From the smallest components to the largest projects, we're here to deliver quality workmanship you can rely on.";

/** The service buttons, their card copy, and each one's background video.
 *  Descriptions are drafted placeholder text. */
const SERVICES = [
  {
    name: "Structural Fabrication",
    video: "/examples/ironclad/wheel-cuttong.mp4",
    description:
      "Beams, columns, trusses, and complete structural packages, fabricated to spec and built to carry the load. From single members to full frameworks, every weld and connection is held to code.",
  },
  {
    name: "Welding",
    video: "/examples/ironclad/welding.mp4",
    description:
      "Certified welders, every process: MIG, TIG, and flux-core across structural and ornamental work. Strong, clean welds you can inspect and trust.",
  },
  {
    name: "Cutting",
    video: "/examples/ironclad/plasma_cutting.mov",
    description:
      "Plasma, oxy-fuel, and saw cutting sized to your drawings. Clean edges, tight tolerances, and material handled with care from stock to finished piece.",
  },
  {
    name: "Machining",
    video: "/examples/ironclad/machining.mov",
    description:
      "Precision milling and turning for components that have to fit right the first time. One-offs or production runs, held to the tolerance your part demands.",
  },
  {
    name: "Miscellaneous",
    video: "/examples/ironclad/custom.mov",
    description:
      "Repairs, modifications, brackets, plates, and the odd jobs that don't fit a category. If it's steel, bring it to us — we'll figure out how to get it done.",
  },
  {
    name: "Installation",
    video: "/examples/ironclad/installation.mp4",
    description:
      "Our crews set, align, and anchor steel on site — from single pieces to complete builds. Careful rigging, precise fit-up, and a final weld or bolt-up you can stand behind.",
  },
  {
    name: "Finishing",
    video: "/examples/ironclad/finishing.mp4",
    description:
      "Grinding, blasting, priming, and painting that protect the work and make it look the part. Finished to your spec — mill finish, primer, or a topcoat ready for the elements.",
  },
] as const;

/** Every service's video, in one stable array, for LazyVideo's prefetch. */
const SERVICE_VIDEOS = SERVICES.map((service) => service.video);

export function IroncladServices() {
  const [selectedName, setSelectedName] = useState<string>(SERVICES[0].name);
  const service =
    SERVICES.find((item) => item.name === selectedName) ?? SERVICES[0];

  return (
    <section className="no-scrollbar relative flex h-dvh snap-start flex-col overflow-y-auto">
      <LazyVideo
        src={service.video}
        preloads={SERVICE_VIDEOS}
        className="h-full w-full scale-[1.03] object-cover blur-[4px]"
      />
      <div className="absolute inset-0 bg-black/35" aria-hidden />
      <div className="relative m-auto w-full px-6 py-24">
        <div className={`${bebas.className} w-full max-w-3xl`}>
          <h2 className="text-6xl leading-[0.95] tracking-[0.02em] text-white drop-shadow-lg md:text-7xl">
            Services
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-normal tracking-[0.04em] text-[#c7ccd4] drop-shadow-lg md:text-xl">
            {INTRO}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {SERVICES.map((item) => {
              const isSelected = item.name === selectedName;
              return (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedName(item.name)}
                  className={`border px-5 py-2.5 text-base leading-none tracking-[0.14em] transition-colors ${
                    isSelected
                      ? "border-[#ff6a00] bg-[#ff6a00]/10 text-white"
                      : "border-[#9ba3af]/40 text-[#9ba3af] hover:border-[#9ba3af] hover:text-white"
                  }`}
                >
                  {item.name}
                </button>
              );
            })}
          </div>
          <div
            aria-live="polite"
            className="mt-8 border border-[#9ba3af]/25 bg-[#1a1a1a] p-8"
          >
            <h3 className="text-3xl leading-none tracking-[0.08em] text-white">
              {service.name}
            </h3>
            <span aria-hidden className="mt-4 block h-1 w-14 bg-[#ff6a00]" />
            <p className="mt-4 max-w-xl text-lg leading-normal tracking-[0.04em] text-[#c7ccd4]">
              {service.description}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
