"use client";

import { Bebas_Neue } from "next/font/google";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { fadeUp } from "@/components/motion";

/**
 * About Us section for the Ironclad SF page: the company's history, its
 * leadership and staff, and its contact/office details — all fictional
 * placeholder content for the example.
 *
 * It's the fourth snap screen on the page, so it mounts offscreen and
 * replays the shared fade-up (the site's motion system) when it snaps into
 * view, exactly like Our Work. The content is taller than one viewport, so
 * the section scrolls internally (`overflow-y-auto`, home-v2's own pattern
 * for a content-heavy snap screen) — it's the last screen, so that inner
 * scroll never traps the page's snap.
 *
 * The layout mirrors Our Work's card language instead of a three-column
 * wall of text: a full-width history card with the milestones running two
 * across, then a natural-height row holding the leadership card (wider)
 * and the contact card side by side.
 *
 * Styling follows the Ironclad direction: charcoal surfaces, steel-gray
 * hairlines, a safety-orange accent, and Bebas Neue headings — with body
 * copy dropped back to the sans stack so long text stays legible.
 */

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
});

/** Intro copy under the section title. */
const INTRO =
  "Four decades of steel. Ironclad SF started as a two-man welding bench in the Bayview and grew into a full-service fabrication and construction outfit — the same crews, the same standard, and the same yard in South San Francisco.";

/** A single entry in the company timeline. */
type Milestone = { year: string; title: string; detail: string };

/** The company history, oldest first. All entries are fictional. */
const HISTORY: Milestone[] = [
  {
    year: "1987",
    title: "Founded in the Bayview",
    detail:
      "Marcus Reilly opens Ironclad as a two-man welding bench out of a borrowed garage in San Francisco's Bayview District.",
  },
  {
    year: "1994",
    title: "First structural job",
    detail:
      "The shop lands its first structural steel contract — a warehouse mezzanine — and brings on its first certified welders.",
  },
  {
    year: "2003",
    title: "The yard",
    detail:
      "Ironclad moves into its current 6-acre yard in South San Francisco, with a shop crane and a 24-hour dock.",
  },
  {
    year: "2011",
    title: "Certified",
    detail:
      "Passes ASME and AWS certification and formalizes a dedicated structural steel fabrication line.",
  },
  {
    year: "2012",
    title: "CNC and plasma",
    detail:
      "Adds CNC plasma and laser cutting cells, tightening tolerances across production runs.",
  },
  {
    year: "2019",
    title: "Oakland annex",
    detail:
      "Opens a machining and finishing annex in Oakland to keep East Bay jobs close.",
  },
  {
    year: "2024",
    title: "500th project",
    detail:
      "Delivers its 500th project and opens a second shift at the South San Francisco yard.",
  },
];

/** A member of the leadership / staff list. */
type Person = { name: string; role: string; since: string; email: string };

/** Leadership and key staff. All names and details are fictional. */
const LEADERS: Person[] = [
  {
    name: "Marcus D. Reilly",
    role: "Chief Executive Officer",
    since: "1987",
    email: "marcus@ironcladsf.com",
  },
  {
    name: "Dana K. Osei",
    role: "Chief Technical Officer",
    since: "2001",
    email: "dana@ironcladsf.com",
  },
  {
    name: "Priya N. Ramesh",
    role: "Chief Financial Officer",
    since: "2009",
    email: "priya@ironcladsf.com",
  },
  {
    name: "Thomas Halloway",
    role: "VP of Operations",
    since: "1998",
    email: "tom@ironcladsf.com",
  },
  {
    name: "Carlos M. Vega",
    role: "Director of Safety",
    since: "2005",
    email: "carlos@ironcladsf.com",
  },
  {
    name: "Rachel Nguyen",
    role: "Head of Estimating",
    since: "2016",
    email: "rachel@ironcladsf.com",
  },
];

/** Contact and office details. All values are fictional; phone numbers use
 *  the reserved 555 exchange, so nothing here routes to a real line. */
const CONTACT = {
  office: {
    label: "Head office & yard",
    value: "1450 Industrial Way, South San Francisco, CA 94080",
  },
  annex: {
    label: "Oakland annex",
    value: "218 Machine Row, Oakland, CA 94607",
  },
  main: "(415) 555-0142",
  quotes: "(415) 555-0188",
  oakland: "(510) 555-0110",
  info: "info@ironcladsf.com",
  quotesEmail: "quotes@ironcladsf.com",
  careers: "careers@ironcladsf.com",
  hours: "Mon–Fri · 7:00 – 17:00",
  license: "CA Contractor's License #C-8 1098422 (Structural Steel)",
} as const;

/** Build a dialable tel: link from a display phone string (digits only). */
const telHref = (display: string) => `tel:${display.replace(/\D/g, "")}`;

export function IroncladAbout() {
  // Reveal state for the staggered panels: true while the section overlaps
  // the viewport, so they replay their rise on every snap visit — the same
  // fade-up behavior as Our Work.
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  // Reveal observer: the section is the fourth snap screen, so it mounts
  // offscreen and only animates once it snaps into view.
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

  return (
    <section
      ref={sectionRef}
      id="about"
      className="no-scrollbar relative flex h-dvh snap-start flex-col overflow-y-auto bg-[#141414] pt-20"
    >
      {/* `pt-20` on the section (not the centered child) is the fixed nav's
          height: when this section's content overflows and top-aligns, the
          heading still starts below the opaque nav bar instead of under it. */}
      <div className="relative m-auto w-full px-6 pb-16">
        <div className={`${bebas.className} max-w-5xl`}>
          <h2 className="text-6xl leading-[0.95] tracking-[0.02em] text-white md:text-7xl">
            About Us
          </h2>
          <span aria-hidden className="mt-6 block h-1 w-14 bg-[#ff6a00]" />
          <p className="mt-6 max-w-xl text-lg leading-normal tracking-[0.04em] text-[#c7ccd4] md:text-xl">
            {INTRO}
          </p>
        </div>
        {/* Our History — full width so the milestones run two across and
            the card keeps a natural height instead of a page-tall column. */}
        <motion.div
          initial={false}
          {...fadeUp(inView, 0)}
          className="mt-10 border border-[#9ba3af]/25 bg-[#1a1a1a] p-6"
        >
          <HistoryPanel />
        </motion.div>
        {/* Leadership (wider) and contact side by side, each at its natural
            height — the same natural-height card row as Our Work. Stacks on
            phones. */}
        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
          <motion.div
            initial={false}
            {...fadeUp(inView, 0.1)}
            className="border border-[#9ba3af]/25 bg-[#1a1a1a] p-6 lg:col-span-3"
          >
            <LeadersPanel />
          </motion.div>
          <motion.div
            initial={false}
            {...fadeUp(inView, 0.2)}
            className="border border-[#9ba3af]/25 bg-[#1a1a1a] p-6 lg:col-span-2"
          >
            <ContactPanel />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/** Section subheading shared by every panel: Bebas, white, with the
 *  safety-orange hairline beneath it. */
function PanelHeading({ children }: { children: string }) {
  return (
    <>
      <h3 className={`${bebas.className} text-3xl leading-none tracking-[0.06em] text-white`}>
        {children}
      </h3>
      <span aria-hidden className="mt-4 block h-1 w-14 bg-[#ff6a00]" />
    </>
  );
}

/** Our History — the milestones run two across inside the full-width
 *  card; each entry pairs its year (Bebas, safety orange) with the
 *  milestone title and detail. */
function HistoryPanel() {
  return (
    <div>
      <PanelHeading>Our History</PanelHeading>
      <ol className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2">
        {HISTORY.map((m) => (
          <li key={m.year} className="flex gap-4">
            <div
              className={`${bebas.className} w-16 shrink-0 text-3xl leading-none text-[#ff6a00]`}
            >
              {m.year}
            </div>
            <div>
              <div className="font-sans text-sm font-semibold tracking-[0.04em] text-white">
                {m.title}
              </div>
              <p className="mt-1 font-sans text-sm leading-normal tracking-[0.02em] text-[#9ba3af]">
                {m.detail}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Leadership & Staff — a compact list of people: name and role on one
 *  line, tenure and email on the next, separated by hairline dividers. */
function LeadersPanel() {
  return (
    <div>
      <PanelHeading>Leadership &amp; Staff</PanelHeading>
      <ul className="mt-6 space-y-4">
        {LEADERS.map((person) => (
          <li
            key={person.email}
            className="border-t border-[#9ba3af]/20 pt-3 first:border-t-0 first:pt-0"
          >
            <div className="font-sans text-base leading-tight text-white">
              {person.name}
              <span className="text-[#c7ccd4]"> · {person.role}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-xs tracking-[0.06em] text-[#9ba3af]">
              <span>Since {person.since}</span>
              <a
                href={`mailto:${person.email}`}
                className="transition-colors hover:text-[#ff6a00]"
              >
                {person.email}
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Contact & Office — labeled rows for the yard, annex, phones, emails,
 *  hours, and license. */
function ContactPanel() {
  return (
    <div>
      <PanelHeading>Contact &amp; Office</PanelHeading>
      <dl className="mt-6 space-y-4 font-sans text-sm">
        <Row label="Head office &amp; yard">
          {CONTACT.office.value}
        </Row>
        <Row label="Oakland annex">{CONTACT.annex.value}</Row>
        <Row label="Main">
          <a
            href={telHref(CONTACT.main)}
            className="transition-colors hover:text-[#ff6a00]"
          >
            {CONTACT.main}
          </a>
        </Row>
        <Row label="Quotes">
          <a
            href={telHref(CONTACT.quotes)}
            className="transition-colors hover:text-[#ff6a00]"
          >
            {CONTACT.quotes}
          </a>
        </Row>
        <Row label="Oakland">
          <a
            href={telHref(CONTACT.oakland)}
            className="transition-colors hover:text-[#ff6a00]"
          >
            {CONTACT.oakland}
          </a>
        </Row>
        <Row label="Email">
          <a
            href={`mailto:${CONTACT.info}`}
            className="transition-colors hover:text-[#ff6a00]"
          >
            {CONTACT.info}
          </a>
        </Row>
        <Row label="Quotes">
          <a
            href={`mailto:${CONTACT.quotesEmail}`}
            className="transition-colors hover:text-[#ff6a00]"
          >
            {CONTACT.quotesEmail}
          </a>
        </Row>
        <Row label="Careers">
          <a
            href={`mailto:${CONTACT.careers}`}
            className="transition-colors hover:text-[#ff6a00]"
          >
            {CONTACT.careers}
          </a>
        </Row>
        <Row label="Hours">{CONTACT.hours}</Row>
        <Row label="License">{CONTACT.license}</Row>
      </dl>
    </div>
  );
}

/** One contact row: a steel-gray label on the left, the value on the right. */
function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <dt className="w-28 shrink-0 text-xs uppercase tracking-[0.14em] text-[#9ba3af]">
        {label}
      </dt>
      <dd className="text-[#c7ccd4]">{children}</dd>
    </div>
  );
}
