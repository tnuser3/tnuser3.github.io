import type { Metadata } from "next";
import { IroncladHero } from "@/components/ironclad/ironclad-hero";
import { IroncladServices } from "@/components/ironclad/ironclad-services";
import { IroncladWork } from "@/components/ironclad/ironclad-work";
import { IroncladAbout } from "@/components/ironclad/ironclad-about";

export const metadata: Metadata = {
  title: "Ironclad SF — Steel and Fabrication",
  description:
    "Built right, built to last. Ironclad SF delivers dependable steel fabrication and construction — structural fabrication, welding, cutting, machining, installation, and finishing.",
  openGraph: {
    title: "Ironclad SF — Steel and Fabrication",
    description:
      "Built right, built to last. Dependable steel fabrication and construction: structural fabrication, welding, cutting, machining, installation, and finishing.",
    type: "website",
  },
};

export default function IroncladSfPage() {
  return (
    // Snap scroller, matching home-v2: each section is one viewport tall
    // and snaps into place. A section whose content runs taller than the
    // viewport scrolls internally (`overflow-y-auto`, home-v2's own
    // pattern) instead of breaking the snap. `tabIndex` keeps the
    // container keyboard-scrollable with the scrollbar hidden.
    <main
      tabIndex={0}
      className="no-scrollbar outline-none h-dvh overscroll-none snap-y snap-mandatory overflow-y-auto"
    >
      <IroncladHero />
      <IroncladServices />
      <IroncladWork />
      <IroncladAbout />
    </main>
  );
}
