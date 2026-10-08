"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";

/** Page-level flow: the S1 lane seam slides sideways with the scroll (the dashes travel like road markings under
 *  the wheels), and covered sections dim as the next one slides over them (X1 overlap pairs in Page). */
export default function FlowMotion() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const root = document.documentElement;
    const st = ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => root.style.setProperty("--lane-x", `${-(s.scroll() * 0.8) % 92}px`) });
    const ctx = gsap.context(() => {
      document.querySelectorAll<HTMLElement>("[data-overlap]").forEach((pair) => {
        const under = pair.querySelector<HTMLElement>("[data-under] .zp-dim");
        const over = pair.querySelector<HTMLElement>("[data-over]");
        if (!under || !over) return;
        gsap.fromTo(under, { opacity: 0 }, { opacity: 0.7, ease: "none", scrollTrigger: { trigger: over, start: "top bottom", end: "top top", scrub: true } });
      });
    });
    return () => {
      st.kill();
      ctx.revert();
    };
  }, []);
  return null;
}
