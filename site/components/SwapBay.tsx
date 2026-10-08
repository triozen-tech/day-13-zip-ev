"use client";

import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";

/** Features tab 3 · the 90-second swap, from two pixel-aligned stills (B4a closed, B4b open, shift ≤ 0.12 px).
 *  Code motion (DESIGN.md): the open still is revealed over the closed one by a soft bottom-up mask while cyan light
 *  rises out of the bay; the charge fills 0 → 100 % with a glow pulse on the battery strip; then it reverses (loop).
 *  Light is only added (screen blend), never subtracted (lesson 72). Plays while `active`; static = open + charged. */
export default function SwapBay({ closed, open, active }: { closed: string; open: string; active: boolean }) {
  const top = useRef<HTMLImageElement>(null);
  const bay = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const st = { r: -20, glow: 0, charge: 0 };
    const render = () => {
      const r = st.r;
      top.current!.style.maskImage = `linear-gradient(to top, #000 ${r}%, transparent ${r + 18}%)`;
      top.current!.style.webkitMaskImage = top.current!.style.maskImage;
      bay.current!.style.opacity = String(st.glow);
      bay.current!.style.transform = `translateY(${(1 - st.glow) * 40}px)`;
      strip.current!.style.opacity = String(st.charge > 0 ? 0.35 + 0.65 * Math.abs(Math.sin(st.charge * Math.PI * 3)) * st.glow : 0);
      bar.current!.style.width = `${st.charge * 100}%`;
      pct.current!.textContent = String(Math.round(st.charge * 100));
      hud.current!.style.opacity = String(st.glow);
    };
    render();
    const t = gsap.timeline({ repeat: -1, paused: true, onUpdate: render });
    t.to(st, { duration: 0.15 }) // closed, a short beat
      .to(st, { r: 110, duration: 1.1, ease: "power2.inOut" })
      .to(st, { glow: 1, duration: 0.9, ease: "power2.out" }, "<0.2")
      .to(st, { charge: 1, duration: 1.4, ease: "none" }, ">-0.2")
      .to(st, { duration: 0.5 })
      .to(st, { glow: 0, duration: 0.6, ease: "power2.in" })
      .to(st, { r: -20, duration: 1.0, ease: "power2.inOut" }, "<0.1")
      .set(st, { charge: 0 });
    tl.current = t;
    return () => {
      t.kill();
    };
  }, []);

  useEffect(() => {
    const t = tl.current;
    if (!t) return;
    if (active) t.play();
    else t.pause();
  }, [active]);

  return (
    <div className="zp-push absolute inset-0">
      <img src={closed} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "40% 50%" }} />
      <img ref={top} src={open} alt="Battery pack lifted out of the floor" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "40% 50%" }} />
      {/* cyan light rising out of the bay (added light only) */}
      <div ref={bay} className="pointer-events-none absolute left-[22%] top-[24%] h-[56%] w-[46%] mix-blend-screen [background:radial-gradient(closest-side,rgba(0,229,255,0.38),transparent_75%)]" />
      <div ref={strip} className="pointer-events-none absolute left-[40%] top-[34%] h-[14%] w-[26%] mix-blend-screen [background:radial-gradient(closest-side,rgba(160,250,255,0.55),transparent_70%)]" />
      {/* charge HUD */}
      <div ref={hud} className="absolute bottom-4 right-4 w-[220px] bg-bg/85 px-4 py-3">
        <div className="flex items-baseline justify-between">
          <span className="zp-label">Charging</span>
          <span className="zp-num text-[20px]">
            <span ref={pct}>100</span>
            <span className="ml-1 font-body text-[13px] text-muted">%</span>
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full bg-line">
          <div ref={bar} className="h-full bg-accent" style={{ width: "100%" }} />
        </div>
      </div>
    </div>
  );
}
