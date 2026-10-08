"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";

/** X49 · diagonal speed slats: as the section arrives, a band of slanted graphite slats with cyan edges sweeps
 *  across the screen (on the clock, ~0.95 s) like a blind snapping past, then clears. Light/graphite only, no blank frame. */
export default function Stripes() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = root.current!;
    const band = el.firstElementChild as HTMLElement;
    // plays on the clock once the section is arriving (a scroll-scrub inside the sticky overlap measured wrong)
    gsap.set(band, { x: 0, xPercent: -110, visibility: "visible" });
    const st = ScrollTrigger.create({
      trigger: el.parentElement,
      start: "top 70%",
      onEnter: () => gsap.fromTo(band, { x: 0, xPercent: -130 }, { x: 0, xPercent: 130, duration: 0.95, ease: "power2.inOut" }),
      onLeaveBack: () => gsap.set(band, { x: 0, xPercent: -130 }),
    });
    return () => st.kill();
  }, []);
  return (
    <div ref={root} className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden>
      <div className="absolute inset-y-[-20%] left-0 w-full" style={{ visibility: "hidden" }}>
        <div className="flex h-full -skew-x-[24deg] gap-[18px]">
          {Array.from({ length: 14 }, (_, i) => (
            <div
              key={i}
              className="h-full flex-1 border-r border-[color-mix(in_srgb,var(--cyan)_45%,transparent)] bg-[#14181D]"
              style={{ opacity: 0.55 + 0.4 * Math.sin(i * 1.7) ** 2 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
