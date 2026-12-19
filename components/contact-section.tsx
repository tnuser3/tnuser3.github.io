"use client";

/**
 * ContactSection — the final snap screen: how to get in touch. The copy
 * and email stagger-fade in when the screen scrolls into view (`inView`)
 * and fade back out when the user scrolls away.
 */

import { motion } from "framer-motion";
import { Screen } from "@/components/screen";
import { fadeUp } from "@/components/motion";

export function ContactSection({ inView }: { inView: boolean }) {
  return (
    <Screen>
      {/* Faint black panel easing the copy off the dithered background;
          this screen is only reachable after the wave phase, so it is
          always on. The email is inside the panel so it doesn't cut
          mid-block. */}
      <div className="text-backdrop text-backdrop-on flex flex-col items-center">
        <motion.h2
          initial={false}
          {...fadeUp(inView, 0.4)}
          className="text-2xl font-semibold text-white"
        >
          Contact
        </motion.h2>
        <motion.p
          initial={false}
          {...fadeUp(inView, 0.45)}
          className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-400"
        >
          Have a project in mind or need technical assistance? Reach out for
          inquiries regarding website and backend development, server
          infrastructure, troubleshooting, or general technical consulting.
        </motion.p>
        <motion.a
          initial={false}
          {...fadeUp(inView, 0.5)}
          href="mailto:kmantnuser@gmail.com"
          className="mt-6 text-sm text-neutral-300 underline decoration-neutral-600 underline-offset-4 transition-colors hover:text-white hover:decoration-neutral-400"
        >
          kmantnuser@gmail.com
        </motion.a>
      </div>
    </Screen>
  );
}
