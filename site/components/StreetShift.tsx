"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";
import { street } from "@/site/content";

// Road geometry in the A3/A4 photo (fractions): the road runs from a vanishing point at the left edge into the
// right-hand foreground. Lanes end on the right edge at these heights. The scooter box is excluded (trails pass behind).
const VP = { x: -0.02, y: 0.675 };
const LANES = [
  { end: 0.8, dir: -1, color: "255,160,70" }, // far lane, tail lights going away (amber)
  { end: 0.88, dir: -1, color: "255,140,60" },
  { end: 0.97, dir: 1, color: "120,235,255" }, // near lanes, headlights coming toward us (cyan-white)
  { end: 1.06, dir: 1, color: "200,248,255" },
];
const SCOOTER = { x0: 0.575, y0: 0.46, x1: 0.905, y1: 0.87 };

/** SY17 restyled · M607 long-exposure light trails. As the section arrives, the night photo (A4, pixel-aligned with
 *  A3) is revealed from the sky down through a feathered mask (code, lesson 91); as night lands, light trails race
 *  along the road lanes in perspective: amber tail lights away, cyan headlights toward us, with glow, leaving faint
 *  exposure lines. Trails run on the clock (never frozen). Static = night. */
export default function StreetShift() {
  const root = useRef<HTMLElement>(null);
  const night = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glint = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = root.current!;
    const cv = canvas.current!;
    const ctx2 = cv.getContext("2d")!;
    const st = { night: 0 };
    let inView = false;
    let raf = 0;
    const setMask = (r: number) => {
      const m = `linear-gradient(to bottom, #000 ${r}%, transparent ${r + 28}%)`;
      night.current!.style.maskImage = m;
      night.current!.style.webkitMaskImage = m;
    };
    setMask(-30);
    // arrives in DAY (a warm sunlight glint sweeps the street so the hold is alive), then the night comes down from
    // the sky on screen, then the trails start (they follow st.night)
    let tl: gsap.core.Timeline | null = null;
    const play = () => {
      tl?.kill();
      tl = gsap.timeline();
      tl.fromTo(glint.current, { xPercent: -100, opacity: 0 }, { xPercent: 220, opacity: 1, duration: 0.85, ease: "none" }, 0)
        .to(glint.current, { opacity: 0, duration: 0.2 }, 0.65)
        .to(st, { night: 1, duration: 1.1, ease: "power1.inOut", onUpdate: () => setMask(-30 + 160 * st.night) }, 0.75);
    };
    const reset = () => {
      tl?.kill();
      st.night = 0;
      setMask(-30);
    };
    // starts while the street is still arriving, so ~1 s of day is on screen before the night comes down
    const go = ScrollTrigger.create({ trigger: el, start: "top 45%", onEnter: play, onLeaveBack: reset });
    const vis = ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onToggle: (s) => (inView = s.isActive) });

    const fit = () => {
      const dpr = 1; // cheap on purpose: trails are soft light, and a big canvas stalled the frame (lesson 59)
      cv.width = cv.clientWidth * dpr;
      cv.height = cv.clientHeight * dpr;
      ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    window.addEventListener("resize", fit);
    // each lane carries a few cars at staggered phases
    const cars = LANES.flatMap((l, li) => Array.from({ length: 4 }, (_, k) => ({ lane: l, phase: (k / 4 + li * 0.13) % 1, speed: 0.42 + li * 0.05 + k * 0.025 })));

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!inView) return;
      const W = cv.clientWidth;
      const H = cv.clientHeight;
      ctx2.clearRect(0, 0, W, H);
      const a = Math.max(0, (st.night - 0.3) / 0.7); // trails appear as night lands
      if (a <= 0) return;
      ctx2.save();
      ctx2.globalCompositeOperation = "lighter";
      ctx2.lineCap = "round";
      const t = now / 1000;
      const at = (lane: (typeof LANES)[number], u: number) => ({ x: (VP.x + (1.02 - VP.x) * u) * W, y: (VP.y + (lane.end - VP.y) * u) * H });
      for (const c of cars) {
        let s = (c.phase + t * c.speed) % 1; // 0..1 along the life of the trail
        if (c.lane.dir < 0) s = 1 - s; // going away: from foreground to vanishing point
        const head = Math.pow(s, 2.2); // perspective: slow far away, fast near
        const len = 0.26 + 0.3 * head;
        const tail = c.lane.dir > 0 ? Math.max(0, Math.pow(Math.max(0, s - len), 2.2)) : Math.min(1, Math.pow(Math.min(1, s + len), 2.2));
        const p0 = at(c.lane, tail);
        const p1 = at(c.lane, head);
        const g = ctx2.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
        g.addColorStop(0, `rgba(${c.lane.color},0)`);
        g.addColorStop(1, `rgba(${c.lane.color},${0.85 * a})`);
        // soft bloom underneath (wide, faint), then the bright core
        ctx2.shadowBlur = 0;
        ctx2.strokeStyle = g;
        ctx2.globalAlpha = 0.35;
        ctx2.lineWidth = 6 + 18 * head;
        ctx2.beginPath();
        ctx2.moveTo(p0.x, p0.y);
        ctx2.lineTo(p1.x, p1.y);
        ctx2.stroke();
        ctx2.globalAlpha = 0.6;
        ctx2.lineWidth = 3 + 10 * head;
        ctx2.beginPath();
        ctx2.moveTo(p0.x, p0.y);
        ctx2.lineTo(p1.x, p1.y);
        ctx2.stroke();
        ctx2.globalAlpha = 1;
        ctx2.lineWidth = 1.5 + 5 * head;
        ctx2.beginPath();
        ctx2.moveTo(p0.x, p0.y);
        ctx2.lineTo(p1.x, p1.y);
        ctx2.stroke();
      }
      // faint long-exposure lines along each lane
      ctx2.shadowBlur = 0;
      for (const l of LANES) {
        const p0 = at(l, 0.02);
        const p1 = at(l, 1);
        ctx2.strokeStyle = `rgba(${l.color},${0.08 * a})`;
        ctx2.lineWidth = 2;
        ctx2.beginPath();
        ctx2.moveTo(p0.x, p0.y);
        ctx2.lineTo(p1.x, p1.y);
        ctx2.stroke();
      }
      // the trails pass behind the scooter: erase them under a soft-edged ellipse (no hard cut line)
      ctx2.globalCompositeOperation = "destination-out";
      ctx2.shadowBlur = 0;
      const cx = ((SCOOTER.x0 + SCOOTER.x1) / 2) * W;
      const cy = ((SCOOTER.y0 + SCOOTER.y1) / 2 + 0.03) * H;
      const rx = ((SCOOTER.x1 - SCOOTER.x0) / 2) * W * 1.08;
      const ry = ((SCOOTER.y1 - SCOOTER.y0) / 2) * H * 1.02;
      ctx2.save();
      ctx2.translate(cx, cy);
      ctx2.scale(1, ry / rx);
      const eg = ctx2.createRadialGradient(0, 0, rx * 0.72, 0, 0, rx);
      eg.addColorStop(0, "rgba(0,0,0,1)");
      eg.addColorStop(1, "rgba(0,0,0,0)");
      ctx2.fillStyle = eg;
      ctx2.beginPath();
      ctx2.arc(0, 0, rx, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.restore();
      ctx2.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      vis.kill();
      go.kill();
      tl?.kill();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <section ref={root} className="relative z-10 bg-bg pb-[90px] pt-[96px]" data-record-time="2.0" data-record-hold="1.8" data-record-label="Day / night">
      <div className="zp-lane absolute inset-x-0 top-0" aria-hidden />
      <div className="flex items-end justify-between px-10">
        <h2 className="zp-display text-[46px]">
          {street.title.map((l) => (
            <span key={l} className="block">{l}</span>
          ))}
        </h2>
      </div>
      <div className="relative mt-10 aspect-[21/9] w-full overflow-hidden">
        {/* photo-sized box reproducing object-cover + object-position 60% 70%, so the canvas draws in photo coords */}
        <div className="absolute left-0 w-full aspect-[1920/1072]" style={{ top: "70%", transform: "translateY(-70%)" }}>
          <img src={street.day} alt="" className="absolute inset-0 h-full w-full" />
          <img ref={night} src={street.night} alt="A Bengaluru street at night with the Zip One parked, headlight on" className="absolute inset-0 h-full w-full" />
          <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
          <div ref={glint} className="pointer-events-none absolute inset-y-0 left-0 w-[46%] opacity-0 mix-blend-screen [background:linear-gradient(100deg,transparent,rgba(255,206,140,0.2)_30%,rgba(255,232,190,0.36)_50%,rgba(255,206,140,0.2)_70%,transparent)]" aria-hidden />
        </div>
        <div className="pointer-events-none absolute inset-0 [background:linear-gradient(to_bottom,var(--bg),transparent_14%,transparent_86%,var(--bg))]" />
      </div>
      <div className="mt-10 grid grid-cols-2 gap-10 px-10">
        {street.notes.map((n) => (
          <div key={n.title} className="border-t border-line pt-6">
            <h3 className="text-[22px] text-fg">{n.title}</h3>
            <p className="zp-body mt-3 max-w-[520px]">{n.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
