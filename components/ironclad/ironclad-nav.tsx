import { Bebas_Neue } from "next/font/google";

/**
 * Industrial top bar for the Ironclad SF page: chest-armor brand mark,
 * IRONCLAD wordmark with a "steel and fabrication" tagline, and page
 * links — all in Bebas Neue.
 * The whole nav inherits Bebas via `bebas.className` on the header; the font
 * ships only in weight 400, which is all a wordmark needs.
 *
 * Palette follows the Ironclad direction: dark charcoal bar, steel-gray
 * hairlines, safety-orange accent. Colors are inlined as Tailwind
 * arbitrary values since they're specific to this example page.
 *
 * The bar is fully opaque — a translucent blurred bar over the already
 * blurred hero video reads as mushy.
 *
 * Links are visual placeholders (href="#") — the Services and Our Work pages don't exist yet; About jumps to its section.
 */

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
});

/** The Ironclad mini-site's home route — the wordmark links here too. */
export const HOME_HREF = "/examples/ironclad_SF";

/** CTA target — lives under the ironclad example scope. */
export const QUOTE_REQUEST_HREF = "/examples/ironclad_SF/contact";

const NAV_LINKS = [
  { label: "Home", href: HOME_HREF },
  { label: "Services", href: "#" },
  { label: "Our Work", href: "#" },
  { label: "About Us", href: `${HOME_HREF}#about` },
] as const;

export function IroncladNav() {
  return (
    <header
      className={`${bebas.className} fixed inset-x-0 top-0 z-20 border-b border-[#9ba3af]/25 bg-[#1a1a1a]`}
    >
      <div className="flex h-20 items-center justify-between px-6">
        <div className="flex items-center gap-5">
          {/* Brand mark: chest-armor icon (inlined from
              public/examples/ironclad/chest-armor.svg, recolored via
              currentColor so it reads on the dark bar). */}
          <span
            aria-hidden
            className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#9ba3af]/40 bg-black/30"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 512 512"
              fill="currentColor"
              aria-hidden="true"
              focusable="false"
              className="text-[#ff6a00]"
            >
              <path d="M156.7 25.83L89 39.38c-.1 58.57-1.74 119.32-43.49 167.22C104.4 246.5 189 260.7 247 248.8v-99L108.3 88.22l7.4-16.44L256 134.2l140.3-62.42 7.4 16.44L265 149.8v99c58 11.9 142.6-2.3 201.5-42.2-41.8-47.9-43.4-108.65-43.5-167.22l-67.7-13.55c-12.9 13.88-20.6 28.15-32.9 40.53C308.9 79.78 289.5 89 256 89c-33.5 0-52.9-9.22-66.4-22.64-12.3-12.38-20-26.65-32.9-40.53zM53.88 232.9C75.96 281 96.07 336.6 102.7 392.8l65 22.8c4.2-52.7 28.2-104 63.7-146.1-55.1 6.3-122.7-5.8-177.52-36.6zm404.22 0c-54.8 30.8-122.4 42.9-177.5 36.6 35.5 42.1 59.5 93.4 63.7 146.1l65.2-22.9c6.6-56.8 26.6-111.8 48.6-159.8zM256 269c-40.5 43.1-67.7 97.9-70.7 152.7l61.7 21.6V336h18v107.3l61.7-21.6c-3.1-54.8-30.2-109.6-70.7-152.7zm151.7 143.4L297 451.1v18.8l110.2-44.1c.1-4.5.3-8.9.5-13.4zm-303.3.1c.3 4.5.4 8.9.5 13.4l110.1 44v-18.7l-110.6-38.7zM279 457.4l-23 8.1-23-8v19.6l23 9.2 23-9.2v-19.7z" />
            </svg>
          </span>
          <a
            href={HOME_HREF}
            className="text-[28px] leading-none tracking-[0.22em] text-white transition-opacity hover:opacity-80"
          >
            IRONCLAD
          </a>
          <span
            aria-hidden
            className="hidden h-7 w-px bg-[#9ba3af]/40 sm:block"
          />
          <span className="hidden text-sm leading-none tracking-[0.18em] text-[#9ba3af] sm:block">
            steel and fabrication
          </span>
        </div>
        <div className="flex items-center gap-8 lg:gap-10">
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-8 lg:gap-10">
              {NAV_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-lg tracking-[0.14em] text-[#9ba3af] transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <a
            href={QUOTE_REQUEST_HREF}
            className="bg-[#ff6a00] px-5 py-2.5 text-base leading-none tracking-[0.14em] text-[#141414] transition-colors hover:bg-[#ff8a2b]"
          >
            Request a Quote
          </a>
        </div>
      </div>
    </header>
  );
}
