"use client";

import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { hero } from "@/site/content";
import Film from "./Film";
import { onLift } from "./ZipLoader";
import Magnet from "./Magnet";

// M346 speed trail: stacked text-shadows behind the moving line (to the right while it travels left ← or arrives from →)
const trail = (k: number) =>
  k <= 0.001
    ? "0 0 0 rgba(0,229,255,0), 0 0 0 rgba(0,229,255,0), 0 0 0 rgba(255,154,60,0)"
    : `${40 * k}px 0 ${6 * k}px rgba(0,229,255,${0.32 * k}), ${90 * k}px 0 ${10 * k}px rgba(0,229,255,${0.16 * k}), ${150 * k}px 0 ${14 * k}px rgba(255,154,60,${0.12 * k})`;

/** HR02 restyled: the locked night-street film full-bleed (anchored on the scooter, object-position right), the
 *  statement lower-left, a spec info bar. Motion M346: the lines shoot in from the right with a speed trail that
 *  collapses as they stop (on the loader's lift); scrolling, they leave to the left one by one with the trail growing
 *  again, while the film pushes in on the scooter (code, lesson 90). */
export default function HeroParked() {
  const root = useRef<HTMLElement>(null);
  const filmWrap = useRef<HTMLDivElement>(null);
  const lines = useRef<(HTMLSpanElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const rideIn = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const els = lines.current.filter(Boolean) as HTMLSpanElement[];
    const ctx = gsap.context(() => {
      gsap.set(els, { x: 320, opacity: 0, textShadow: trail(1) });
      gsap.set(bar.current, { y: 24, opacity: 0 });
    }, root);

    const off = onLift(() => {
      ctx.add(() => {
        // arrival: fast, then a hard confident stop (no bounce)
        els.forEach((el, i) => {
          const s = { k: 1 };
          gsap.fromTo(el, { x: 320, opacity: 0 }, { x: 0, opacity: 1, duration: 0.85, delay: 0.12 * i, ease: "expo.out" });
          gsap.to(s, { k: 0, duration: 0.85, delay: 0.12 * i, ease: "expo.out", onUpdate: () => (el.style.textShadow = trail(s.k)) });
        });
        gsap.to(bar.current, { y: 0, opacity: 1, duration: 0.7, delay: 0.45, ease: "expo.out" });

        // scroll (the hero is a 200vh pin): 0 → 0.45 the lines leave left with a trail while the film pushes in on the
        // scooter; 0.45 → 1 X4 zoom-through: the camera rushes past the scooter into the road and the ride's first frame
        // grows in from the vanishing point, ending exactly framed like the ride film's first frame (lesson 50)
        const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true } });
        tl.fromTo(filmWrap.current, { scale: 1, transformOrigin: "62% 60%" }, { scale: 1.14, ease: "none", duration: 0.45 }, 0)
          .to(filmWrap.current, { scale: 2.6, transformOrigin: "40% 58%", ease: "power2.in", duration: 0.55 }, 0.45)
          .fromTo(rideIn.current, { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, ease: "power1.inOut", duration: 0.4 }, 0.6);
        els.forEach((el, i) => {
          const s = { k: 0 };
          tl.fromTo(el, { x: 0, opacity: 1 }, { x: -900, opacity: 0, ease: "power2.in", duration: 0.3 }, 0.04 + i * 0.07);
          tl.fromTo(s, { k: 0 }, { k: 1, ease: "power2.in", duration: 0.3, onUpdate: () => (el.style.textShadow = trail(s.k)) }, 0.04 + i * 0.07);
        });
        tl.to(bar.current, { y: -30, opacity: 0, ease: "power1.in", duration: 0.25 }, 0.18);
      });
    });
    return () => {
      off();
      ctx.revert();
    };
  }, []);

  return (
    <section
      ref={root}
      id="top"
      className="relative h-[200svh] bg-bg"
      data-cursor="Ride"
      data-record-time="0"
      data-record-hold="1.8"
      data-record-label="Hero"
    >
      <div className="sticky top-0 h-[100svh] min-h-[760px] overflow-hidden">
      <div ref={filmWrap} className="absolute inset-0 will-change-transform">
        <Film {...hero.film} className="absolute inset-0 h-full w-full" position="82% 60%" dataAttr="hero" />
      </div>
      {/* the ride's first frame, grown in from the road (X4) — identical to the ride film's frame 0 */}
      <img ref={rideIn} src={hero.rideFirst} alt="" className="zp-ride-in pointer-events-none absolute inset-0 z-20 h-full w-full object-cover opacity-0" />
      {/* soft pool behind the text only (lesson 16): left + bottom */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_12%_78%,rgba(11,13,16,0.82),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-[linear-gradient(to_top,var(--bg),transparent)]" />

      <div className="relative z-10 flex h-full flex-col justify-end px-10 pb-10">
        <h1 className="zp-display text-[54px] leading-[1.1]">
          {hero.lines.map((l, i) => (
            <span key={l} ref={(n) => { lines.current[i] = n; }} className="zp-hero-line block w-max">{l}</span>
          ))}
        </h1>

        <div ref={bar} className="mt-12 grid grid-cols-[repeat(4,minmax(0,1fr))_auto] items-end gap-8 border-t border-line pt-6">
          {hero.bar.map((b) => (
            <div key={b.label}>
              <p className="zp-label">{b.label}</p>
              <p className="zp-num mt-3 text-[28px]">{b.value}</p>
            </div>
          ))}
          <Magnet>
            <a href="#test-ride" className="zp-btn" data-cursor="Book" data-hover data-press data-hero-cta>
              <span data-magnet-label className="flex items-center gap-3">
                {hero.cta}
                <span aria-hidden>→</span>
              </span>
            </a>
          </Magnet>
        </div>
      </div>
      </div>
    </section>
  );
}
