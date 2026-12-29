import type { Metadata } from "next";
import { Bebas_Neue } from "next/font/google";
import { IroncladNav } from "@/components/ironclad/ironclad-nav";

/**
 * Contact / quote-request page for the Ironclad SF example. Shares the
 * Ironclad nav (fixed to the viewport; the page's top padding keeps its
 * content clear of the bar) and the industrial palette.
 *
 * The form is a visual placeholder — plain HTML, no action or handler.
 */

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Request a Quote — Ironclad SF",
  description:
    "Tell Ironclad SF about your project and request a quote — structural fabrication, welding, cutting, machining, installation, and finishing work.",
  openGraph: {
    title: "Request a Quote — Ironclad SF",
    description:
      "Request a quote from Ironclad SF for structural fabrication, welding, cutting, machining, installation, and finishing work.",
    type: "website",
  },
};

const inputClasses =
  "w-full border border-[#9ba3af]/40 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-[#9ba3af]/60 focus:border-[#ff6a00] focus:outline-none";

export default function IroncladContactPage() {
  return (
    <div className="relative min-h-screen">
      <IroncladNav />
      <main
        className={`${bebas.className} mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 pb-16 pt-24`}
      >
        <h1 className="text-5xl leading-none tracking-[0.08em] text-white">
          Request a Quote
        </h1>
        <p className="mt-3 font-sans text-sm text-[#9ba3af]">
          Tell us about your project and we&apos;ll get back to you.
        </p>
        <form className="mt-8 space-y-4 font-sans" action="#">
          <input
            aria-label="Name"
            name="name"
            placeholder="Name"
            className={inputClasses}
          />
          <input
            aria-label="Email"
            name="email"
            type="email"
            placeholder="Email"
            className={inputClasses}
          />
          <textarea
            aria-label="Project details"
            name="details"
            rows={4}
            placeholder="Project details"
            className={inputClasses}
          />
          <button
            type="submit"
            className="w-full bg-[#ff6a00] px-4 py-3 text-sm leading-none tracking-[0.14em] text-[#141414] transition-colors hover:bg-[#ff8a2b]"
          >
            Submit Request
          </button>
        </form>
      </main>
    </div>
  );
}
