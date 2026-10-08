"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { OUTLINE_PATHS, OUTLINE_VIEW } from "./outline";

/** I14 · Product outline draws as progress. The scooter's side outline (traced from M2) draws in cyan with the
 *  load (hero film ready + a fixed minimum so every device gets the same ~2.4 s), fills, the headlight flares and a
 *  horizontal headlight beam sweeps the screen open. Fires `zip:lift` as the sweep starts (lesson 80) so the hero
 *  intro plays on the loader's last frames (lesson 4). CSS moves from the first paint (lesson 11). */

export const LIFT_EVENT = "zip:lift";
let lifted = false;
export const hasLifted = () => lifted;
export function onLift(fn: () => void) {
  if (lifted) {
    fn();
    return () => {};
  }
  window.addEventListener(LIFT_EVENT, fn, { once: true });
  return () => window.removeEventListener(LIFT_EVENT, fn);
}

const MIN_DRAW = 1.6; // s of drawing, at least
const MAX_WAIT = 6; // s, never wait longer for the film
const HEAD = { x: 144, y: 213 }; // headlight in outline coords
const WHEELS = [
  { x: 115, y: 415, r: 74 },
  { x: 679, y: 412, r: 74 },
];

export default function ZipLoader() {
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const stroke = useRef<SVGGElement>(null);
  const fill = useRef<SVGGElement>(null);
  const flare = useRef<SVGCircleElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const beam = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const finish = () => {
      lifted = true;
      window.dispatchEvent(new Event(LIFT_EVENT));
    };
    if (prefersReducedMotion()) {
      finish();
      setGone(true);
      return;
    }
    const el = root.current!;
    const lines = stroke.current!;
    // take over from the first-paint CSS draw without a jump (lesson 45)
    const cur = parseFloat(getComputedStyle(lines).strokeDashoffset || "1") || 1;
    lines.style.animation = "none";
    lines.style.strokeDashoffset = String(cur);

    let filmReady = false;
    const film = document.querySelector<HTMLVideoElement>("[data-hero-film]");
    const markReady = () => (filmReady = true);
    if (!film || film.readyState >= 3) filmReady = true;
    else {
      film.addEventListener("canplaythrough", markReady, { once: true });
      film.addEventListener("canplay", markReady, { once: true });
    }

    const start = performance.now();
    let shown = 1 - cur;
    let raf = 0;
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const timeP = Math.min(1, t / MIN_DRAW);
      // the bar follows time, but holds at 92 % until the film can play (or the max wait passes)
      const target = filmReady || t > MAX_WAIT ? timeP : Math.min(timeP, 0.92);
      shown += (target - shown) * 0.18;
      if (target >= 1 && shown > 0.995) shown = 1;
      lines.style.strokeDashoffset = String(1 - shown);
      if (pct.current) pct.current.textContent = String(Math.round(shown * 100));
      if (glow.current) glow.current.style.opacity = String(0.25 + 0.75 * shown);
      if (shown < 1) raf = requestAnimationFrame(tick);
      else exit();
    };
    raf = requestAnimationFrame(tick);

    let tl: gsap.core.Timeline | null = null;
    const exit = () => {
      tl = gsap.timeline({ onComplete: () => setGone(true) });
      tl.to(fill.current, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0)
        .fromTo(flare.current, { attr: { r: 4 }, opacity: 0.2 }, { attr: { r: 46 }, opacity: 1, duration: 0.35, ease: "expo.out" }, 0.1)
        .add(finish, 0.38)
        // the beam: a bright vertical band sweeps left → right and the page appears behind it
        .fromTo(el, { clipPath: "inset(0 0 0 0%)" }, { clipPath: "inset(0 0 0 100%)", duration: 0.7, ease: "power2.inOut" }, 0.38)
        .fromTo(beam.current, { xPercent: -100, left: "0%" }, { left: "100%", duration: 0.7, ease: "power2.inOut" }, 0.38);
    };

    return () => {
      cancelAnimationFrame(raf);
      tl?.kill();
      film?.removeEventListener("canplaythrough", markReady);
      film?.removeEventListener("canplay", markReady);
    };
  }, []);

  if (gone) return null;
  return (
    <div ref={root} data-loader className="zp-loader fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-bg" aria-hidden>
      {/* coarse life from the first paint (lessons 11, 55, 70): a broad soft light band sweeps behind the outline,
          and a cool glow under the scooter grows with the charge */}
      <div className="zp-loader-band pointer-events-none absolute inset-y-0 left-0 w-[420px]" />
      <div ref={glow} className="zp-loader-glow pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[1100px] -translate-x-1/2 -translate-y-1/2" />
      <div className="relative w-[720px]">
        <svg viewBox={`0 0 ${OUTLINE_VIEW.w} ${OUTLINE_VIEW.h}`} className="block w-full overflow-visible">
          <g ref={fill} opacity="0">
            {OUTLINE_PATHS.map((d, i) => (
              <path key={i} d={d} fill="#1A1F25" />
            ))}
            {WHEELS.map((w, i) => (
              <circle key={i} cx={w.x} cy={w.y} r={w.r} fill="none" stroke="#2A3139" strokeWidth="3" />
            ))}
          </g>
          <g ref={stroke} className="zp-loader-draw" fill="none" stroke="var(--cyan)" strokeWidth="2" strokeLinejoin="round" style={{ strokeDasharray: 1, strokeDashoffset: 1 }}>
            {OUTLINE_PATHS.map((d, i) => (
              <path key={i} d={d} pathLength={1} />
            ))}
            {WHEELS.map((w, i) => (
              <circle key={i} cx={w.x} cy={w.y} r={w.r} pathLength={1} />
            ))}
          </g>
          <circle ref={flare} cx={HEAD.x} cy={HEAD.y} r="4" fill="url(#zp-flare)" opacity="0.2" />
          <defs>
            <radialGradient id="zp-flare">
              <stop offset="0%" stopColor="#E8FDFF" />
              <stop offset="35%" stopColor="#00E5FF" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#00E5FF" stopOpacity="0" />
            </radialGradient>
          </defs>
        </svg>
        <p className="mt-10 flex items-baseline justify-center gap-3 text-muted">
          <span className="zp-label">Charging</span>
          <span className="zp-num text-[22px] text-fg">
            <span ref={pct}>0</span>
            <span className="ml-1 font-body text-[14px] text-muted">%</span>
          </span>
        </p>
      </div>
      <div ref={beam} className="pointer-events-none absolute inset-y-0 w-[180px] bg-[linear-gradient(90deg,transparent,rgba(0,229,255,0.35)_60%,#E8FDFF_92%,transparent)]" style={{ left: "-200px" }} />
    </div>
  );
}
