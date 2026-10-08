"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion, isRecording } from "@/lib/gsap";
import { reviews } from "@/site/content";

const PER = 1.2; // s per quote on camera
const PER_BROWSE = 4.2;

/** SP14 restyled · M363 shooting-star reveal: each quote arrives dim; a bright cyan streak (a headlight passing)
 *  crosses the block left → right and the letters light up just behind its head, then cool to the text colour.
 *  The progress line fills and the next quote comes (whole-block crossfade). X1: the section slides up over the
 *  pinned colour stage (see Page). Static = first quote, fully lit. */
export default function RiderNotes() {
  const [act, setAct] = useState(0);
  const root = useRef<HTMLElement>(null);
  const lit = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLQuoteElement>(null);
  const bars = useRef<(HTMLDivElement | null)[]>([]);
  const q = reviews.items[act];

  // the sweep, every time a quote appears
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const per = isRecording() ? PER : PER_BROWSE;
    const st = { x: -12, cool: 0 };
    const apply = () => {
      const m = `linear-gradient(90deg, #000 ${st.x}%, rgba(0,0,0,0.25) ${st.x + 6}%, transparent ${st.x + 10}%)`;
      lit.current!.style.maskImage = m;
      lit.current!.style.webkitMaskImage = m;
      lit.current!.style.opacity = String(1 - st.cool);
      head.current!.style.left = `${st.x}%`;
      head.current!.style.opacity = st.x > -10 && st.x < 108 ? "1" : "0";
      base.current!.style.opacity = String(0.22 + 0.78 * st.cool);
    };
    apply();
    const tl = gsap.timeline({ onUpdate: apply });
    tl.fromTo(base.current, { opacity: 0, y: 12 }, { opacity: 0.22, y: 0, duration: 0.3, ease: "expo.out" }, 0)
      .to(st, { x: 112, duration: per * 0.42, ease: "power1.inOut" }, 0.15)
      .to(st, { cool: 1, duration: per * 0.3, ease: "power2.out" }, per * 0.42);
    return () => {
      tl.kill();
    };
  }, [act]);

  // the quote clock: progress line fills, then the next quote (only while on screen)
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const per = (isRecording() ? PER : PER_BROWSE) * 1000;
    let inView = false;
    let start = 0;
    let cur = 0;
    let raf = 0;
    const st = ScrollTrigger.create({ trigger: root.current, start: "top 70%", end: "bottom 30%", onToggle: (s) => { inView = s.isActive; start = performance.now(); } });
    const loop = (now: number) => {
      if (inView) {
        const k = Math.min(1, (now - start) / per);
        bars.current.forEach((b, i) => b && (b.style.width = i < cur ? "100%" : i === cur ? `${k * 100}%` : "0%"));
        if (k >= 1 && cur < reviews.items.length - 1) {
          cur += 1;
          start = now;
          setAct(cur);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      st.kill();
    };
  }, []);

  return (
    <section ref={root} className="relative z-10 flex h-[100svh] items-center bg-bg" data-record-time="1.8" data-record-hold="0.4" data-record-label="Reviews">
      <div className="zp-lane absolute inset-x-0 top-0" aria-hidden />
      <div className="grid w-full grid-cols-12 gap-10 px-10 pt-[60px]">
        <div className="col-span-1 flex justify-center">
          <p className="zp-label whitespace-nowrap [writing-mode:vertical-rl] rotate-180 text-fg/70">{reviews.rail}</p>
        </div>
        <div className="col-span-11">
          <div className="relative max-w-[1180px] [overflow-x:clip]">
            <blockquote ref={base} className="zp-display zp-quote text-[58px] leading-[1.18]">
              <span className="font-body font-light">“</span>
              {q.quote}
              <span className="font-body font-light">”</span>
            </blockquote>
            {/* lit copy: revealed just behind the streak's head, then fades as the base cools to full colour */}
            <div ref={lit} aria-hidden className="zp-display pointer-events-none absolute inset-0 text-[58px] leading-[1.18] text-[#D8FCFF] opacity-0 [text-shadow:0_0_18px_rgba(0,229,255,0.65)]">
              <span className="font-body font-light">“</span>
              {q.quote}
              <span className="font-body font-light">”</span>
            </div>
            <div ref={head} aria-hidden className="pointer-events-none absolute -top-4 bottom-[-16px] w-[3px] -translate-x-1/2 opacity-0 bg-[linear-gradient(to_bottom,transparent,#E8FDFF_20%,#00E5FF_80%,transparent)] shadow-[0_0_24px_8px_rgba(0,229,255,0.45)]" style={{ left: "-12%" }} />
          </div>
          <div className="mt-10 flex items-center gap-6">
            <span className="text-[18px] text-fg">{q.name}</span>
            <span className="text-[15px] text-muted">{q.area}</span>
          </div>
          <div className="mt-12 grid grid-cols-3 gap-4">
            {reviews.items.map((r, i) => (
              <div key={r.name}>
                <div className="h-[2px] w-full bg-line">
                  <div ref={(n) => { bars.current[i] = n; }} className="h-full bg-accent" style={{ width: i === 0 ? "100%" : "0%" }} />
                </div>
                <p className={`mt-3 text-[13px] transition-colors duration-300 ${i === act ? "text-fg" : "text-muted"}`}>
                  {r.name} · {r.area}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
