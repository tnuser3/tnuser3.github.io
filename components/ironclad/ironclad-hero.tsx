"use client";

import { Bebas_Neue } from "next/font/google";
import { LazyVideo } from "@/components/ironclad/lazy-video";
import { IroncladNav, QUOTE_REQUEST_HREF } from "@/components/ironclad/ironclad-nav";

/**
 * Hero for the Ironclad SF example page: a looping background video, with
 * the Ironclad nav overlaid on top and the title + description lockup
 * aligned to the left side. Title and copy are set in Bebas Neue to match
 * the nav.
 */

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
});

export function IroncladHero() {
  return (
    <section className="relative h-dvh snap-start overflow-hidden">
      <LazyVideo
        src="/examples/ironclad/cnc_fabrication.mp4"
        className="h-full w-full scale-[1.03] object-cover blur-[4px]"
      />
      <div className="absolute inset-0 bg-black/35" aria-hidden />
      <div className="relative flex h-full items-center px-6">
        <div className={`${bebas.className} max-w-2xl`}>
          <h1 className="text-6xl leading-[0.95] tracking-[0.02em] text-white drop-shadow-lg md:text-7xl">
            <span className="block">Built Right.</span>
            <span className="block">Built to Last.</span>
          </h1>
          <span
            aria-hidden
            className="mt-6 block h-1 w-14 bg-[#ff6a00] drop-shadow-lg"
          />
          <p className="mt-6 max-w-lg text-lg leading-normal tracking-[0.04em] text-[#c7ccd4] drop-shadow-lg md:text-xl">
            Built on hard work, precision, and a commitment to quality. We
            provide dependable steel fabrication and construction solutions
            designed to stand the test of time.
          </p>
          <a
            href={QUOTE_REQUEST_HREF}
            className="mt-8 inline-block bg-[#ff6a00] px-8 py-3 text-lg leading-none tracking-[0.14em] text-[#141414] transition-colors hover:bg-[#ff8a2b]"
          >
            Request a Quote
          </a>
        </div>
      </div>
      <IroncladNav />
    </section>
  );
}
