/**
 * Screen — one snap screen of the page's vertical scroller: exactly one
 * viewport tall and snap-start aligned, with its content centered via
 * `m-auto`. The internal `overflow-y-auto` keeps taller-than-screen
 * content scrollable on short viewports.
 *
 * `footer` renders inside the section but outside the centered block —
 * for absolutely-positioned extras like the scroll hint.
 */

import type { ReactNode } from "react";

export function Screen({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="no-scrollbar relative flex h-dvh snap-start flex-col overflow-y-auto">
      <div className="m-auto flex flex-col items-center px-6 py-10 text-center">
        {children}
      </div>
      {footer}
    </section>
  );
}
