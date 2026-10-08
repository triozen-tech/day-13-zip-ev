"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";
import { testRide } from "@/site/content";
import Magnet from "./Magnet";

const RINGS = 7;

/** CT08 restyled: a CSS 3D tunnel whose walls are rings of Bengaluru area names; the CTA card holds still at
 *  the vanishing point. Round 3: the scroll moves the camera forward so the rings rush past (M297, ~150vh pin). */
const SPACING = 520;
const TRAVEL = SPACING * 4; // the camera rides four rings forward over the pin

export default function TestRideTunnel() {
  const areas = testRide.areas;
  const root = useRef<HTMLElement>(null);
  const tunnel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let p = 0;
    let raf = 0;
    const st = ScrollTrigger.create({ trigger: root.current, start: "top bottom", end: "bottom bottom", onUpdate: (s) => (p = s.progress) });
    const rings = Array.from(tunnel.current!.querySelectorAll<HTMLElement>(".zp-ring"));
    let visible = false;
    const vis = ScrollTrigger.create({ trigger: root.current, start: "top bottom", end: "bottom top", onToggle: (s) => (visible = s.isActive) });
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible) return; // paused off screen
      const shift = p * TRAVEL + ((now / 1000) * 14) % SPACING; // scroll rides forward, a slow drive on the clock keeps it alive
      rings.forEach((r, k) => {
        // rings wrap round, so the tunnel never runs out
        let u = -k * SPACING + shift;
        u = ((((u + SPACING * 6.5) % (SPACING * 7)) + SPACING * 7) % (SPACING * 7)) - SPACING * 6.5;
        const z = u + 260;
        const fadeNear = Math.min(1, Math.max(0, (560 - z) / 300)); // gone before it reaches the lens
        const fadeFar = Math.min(1, Math.max(0, (z + SPACING * 6) / SPACING));
        r.style.transform = `translate(-50%,-50%) translateZ(${z}px)`;
        r.style.opacity = String(fadeNear * fadeFar * Math.min(1, Math.max(0, (p - 0.04) / 0.22)));
      });
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      st.kill();
      vis.kill();
    };
  }, []);
  return (
    <section ref={root} id="test-ride" className="relative h-[200vh] bg-bg" data-record-time="1.4" data-record-label="Test ride">
      <div className="sticky top-0 h-[100svh] min-h-[760px] overflow-hidden">
      <div className="absolute inset-0 [perspective:700px] [perspective-origin:50%_50%]">
        <div ref={tunnel} className="zp-tunnel absolute inset-0 [transform-style:preserve-3d]">
          {Array.from({ length: RINGS }, (_, k) => {
            const z = -k * 520 + 260;
            const pick = (o: number) => areas[(k * 3 + o) % areas.length];
            return (
              <div
                key={k}
                className="zp-ring absolute left-1/2 top-1/2 h-[900px] w-[1440px] border border-[color-mix(in_srgb,var(--cyan)_22%,transparent)]"
                style={{ transform: `translate(-50%,-50%) translateZ(${z}px)` }}
              >
                {k !== 2 && (
                  <>
                    <span className="zp-display absolute left-[6%] top-4 whitespace-nowrap text-[40px] text-fg/55">{pick(0)}</span>
                    <span className="zp-display absolute bottom-4 right-[6%] whitespace-nowrap text-[40px] text-fg/55">{pick(1)}</span>
                  </>
                )}
                <span className="zp-display absolute left-4 top-1/2 origin-left -translate-y-1/2 whitespace-nowrap text-[40px] text-fg/40 [writing-mode:vertical-rl] rotate-180">{pick(2)}</span>
                <span className="zp-display absolute right-4 top-1/2 -translate-y-1/2 whitespace-nowrap text-[40px] text-fg/40 [writing-mode:vertical-rl]">{pick(3)}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(40%_40%_at_50%_50%,var(--bg)_30%,transparent_80%)]" />

      <div className="relative z-10 grid h-full place-items-center">
        <div className="w-[560px] border border-line bg-surface p-9">
          <div className="flex gap-3">
            {testRide.meta.map((m) => (
              <span key={m} className="zp-label rounded-full border border-line px-3 py-1.5 text-fg/80">{m}</span>
            ))}
          </div>
          <h2 className="zp-display mt-7 text-[32px]">
            {testRide.title.map((l) => (
              <span key={l} className="block">{l}</span>
            ))}
          </h2>
          <p className="zp-body mt-4">{testRide.body}</p>
          <Magnet className="mt-8">
            <button type="button" className="zp-btn" data-cursor="Book" data-hover data-press data-book>
              <span data-magnet-label className="flex items-center gap-3">
                {testRide.cta}
                <span aria-hidden>→</span>
              </span>
            </button>
          </Magnet>
        </div>
      </div>
      </div>
      <div className="absolute bottom-0 left-0 h-px w-px" data-record-time="2.0" data-record-align="bottom" data-record-label="Test ride end" />
    </section>
  );
}
