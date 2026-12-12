"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ACTIVE_BAND_ROOT_MARGIN, isAtPageBottom, pickActiveSection } from "../../lib/section-spy";

type Section = { id: string; label: string };

/** How long a click keeps its section selected while the smooth scroll passes the others. */
const CLICK_LOCK_MS = 1200;

/**
 * Sticky in-page index that follows the scroll: the section in view is marked
 * (blue bar, aria-current) and a click scrolls smoothly to its section.
 */
export function SectionIndex({ sections, label }: { sections: readonly Section[]; label: string }) {
  const [active, setActive] = useState<string | null>(null);
  const inBand = useRef(new Set<string>());
  const lockedUntil = useRef(0);

  useEffect(() => {
    const order = sections.map((s) => s.id);
    const elements = order
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    const update = () => {
      if (Date.now() < lockedUntil.current) return;
      const bottom = isAtPageBottom(window.scrollY, window.innerHeight, document.documentElement.scrollHeight);
      setActive((previous) => pickActiveSection(order, inBand.current, previous, bottom));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inBand.current.add(entry.target.id);
          else inBand.current.delete(entry.target.id);
        }
        update();
      },
      { rootMargin: ACTIVE_BAND_ROOT_MARGIN },
    );
    elements.forEach((el) => observer.observe(el));

    // The observer does not fire at the very end of the page; this catches it.
    const onScroll = () => {
      if (isAtPageBottom(window.scrollY, window.innerHeight, document.documentElement.scrollHeight)) update();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Arriving with a hash (#cores) marks that section right away.
    const hash = window.location.hash.slice(1);
    if (order.includes(hash)) setActive(hash);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [sections]);

  const onClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lockedUntil.current = Date.now() + (reduceMotion ? 0 : CLICK_LOCK_MS);
    setActive(id);
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
    // Move focus with the reader for keyboard and screen-reader users, without a second jump.
    target.focus({ preventScroll: true });
  };

  return (
    <nav aria-label={label} className="hidden lg:block lg:col-span-3">
      <ul className="sticky top-28 space-y-xs border-l border-outline-variant">
        {sections.map((section) => {
          const isActive = section.id === active;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                onClick={(event) => onClick(event, section.id)}
                aria-current={isActive ? "location" : undefined}
                className={`block -ml-px border-l-2 pl-md py-xs transition-colors ${
                  isActive
                    ? "border-primary text-on-surface font-semibold"
                    : "border-transparent text-on-surface-variant hover:text-on-surface hover:border-outline"
                }`}
              >
                {section.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
