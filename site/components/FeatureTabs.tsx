"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion, isRecording } from "@/lib/gsap";
import { features } from "@/site/content";
import SwapBay from "./SwapBay";
import Stripes from "./Stripes";

const DWELLS = [0.9, 0.9, 1.4]; // s per tab on camera (the swap needs the longest); normal browsing is slower
const DWELL_BROWSE = 3.2;

/** An image-sized box that reproduces object-fit: cover + object-position X% inside a panel taller than 16:9, so
 *  overlays can be placed in the photo's own coordinates. */
function PhotoBox({ x, children }: { x: number; children: React.ReactNode }) {
  return (
    <div className="absolute top-0 h-full aspect-[1920/1072]" style={{ left: `${x}%`, transform: `translateX(-${x}%)` }}>
      {children}
    </div>
  );
}

/** A5 · cornering light: A5's own pool stays the steady low beam; a second soft pool (screen, light only) sweeps
 *  left ↔ right across the road in perspective, with a slow push-in so the panel is never still. */
function CornerLight({ src }: { src: string }) {
  return (
    <div className="zp-push absolute inset-0 overflow-hidden">
      <PhotoBox x={70}>
        <img src={src} alt="" className="absolute inset-0 h-full w-full" />
        {/* A5's pool sits at ≈ (5–52 %, 70–88 %) of the photo; the cornering pool sweeps across the road */}
        <div className="zp-corner-beam pointer-events-none absolute left-[4%] top-[64%] h-[28%] w-[40%] mix-blend-screen [background:radial-gradient(closest-side,rgba(225,245,255,0.5),rgba(180,230,255,0.14)_55%,transparent_75%)]" />
        <div className="zp-corner-cone pointer-events-none absolute left-[20%] top-[36%] h-[48%] w-[46%] mix-blend-screen [background:linear-gradient(200deg,transparent_30%,rgba(200,240,255,0.12)_55%,transparent_80%)]" />
      </PhotoBox>
    </div>
  );
}

// ring (rim + spokes) minus the swingarm / belt wedge on the left (CSS conic: 0deg = up, clockwise)
const WHEEL_MASK =
  "radial-gradient(closest-side, transparent 26%, #000 33%, #000 90%, transparent 96%), conic-gradient(from 0deg, #000 0deg 228deg, transparent 240deg 296deg, #000 308deg 360deg)";

/** A6 · rolling wheel: body and swingarm stay still (a tracking shot); the rim and spokes spin as a soft rotational
 *  blur (a masked, spinning copy of the wheel, the swingarm wedge excluded) and light streaks race along the road. */
function RollingWheel({ src }: { src: string }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <PhotoBox x={62}>
        <img src={src} alt="" className="absolute inset-0 h-full w-full" />
        {/* wheel centre ≈ (63.75 %, 50 %) of the photo, the box is 27 % of the photo width */}
        <div
          className="pointer-events-none absolute"
          style={{ left: "63.75%", top: "50%", width: "27%", aspectRatio: "1", transform: "translate(-50%,-50%)",
            WebkitMaskImage: WHEEL_MASK, WebkitMaskComposite: "source-in", maskImage: WHEEL_MASK, maskComposite: "intersect" }}
        >
          <div className="zp-wheel-spin absolute inset-0" style={{ backgroundImage: `url(${src})`, backgroundSize: "370.4% auto", backgroundPosition: "68.8% 50%", filter: "blur(2px)" }} />
        </div>
        <div className="zp-road-streaks pointer-events-none absolute inset-x-0 bottom-0 h-[30%] mix-blend-screen" />
      </PhotoBox>
    </div>
  );
}

/** FT03 restyled · M265: the tab carousel owns the index. The active tab's cyan timer bar fills, the media panel
 *  slides to the next loop and the headline's first word swaps WHOLE (crossfade, lessons 85/100). Auto-cycles while
 *  on screen (and in record mode); clickable. X49: diagonal speed slats sweep across as the section arrives. */
export default function FeatureTabs() {
  const [act, setAct] = useState(0);
  const root = useRef<HTMLElement>(null);
  const timers = useRef<(HTMLDivElement | null)[]>([]);
  const word = useRef<HTMLSpanElement>(null);
  const tab = features.tabs[act];

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let inView = false;
    let start = 0;
    let raf = 0;
    let cur = 0;
    const st = ScrollTrigger.create({
      trigger: root.current,
      start: "top 60%",
      end: "bottom 40%",
      onToggle: (s) => {
        inView = s.isActive;
        start = performance.now();
      },
    });
    const loop = (now: number) => {
      if (inView) {
        const k = Math.min(1, (now - start) / 1000 / (isRecording() ? DWELLS[cur] : DWELL_BROWSE));
        timers.current.forEach((t, i) => t && (t.style.width = i === cur ? `${k * 100}%` : "0%"));
        if (k >= 1) {
          cur = (cur + 1) % features.tabs.length;
          start = now;
          setAct(cur);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const onClick = (e: Event) => {
      cur = Number((e as CustomEvent<number>).detail);
      start = performance.now();
    };
    window.addEventListener("zip-tab", onClick);
    return () => {
      cancelAnimationFrame(raf);
      st.kill();
      window.removeEventListener("zip-tab", onClick);
    };
  }, []);

  // whole-word swap: crossfade with a small lift (never letter by letter)
  useEffect(() => {
    if (!word.current || prefersReducedMotion()) return;
    gsap.fromTo(word.current, { opacity: 0, y: 14, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.3, ease: "expo.out" });
  }, [act]);

  const pick = (i: number) => {
    setAct(i);
    window.dispatchEvent(new CustomEvent("zip-tab", { detail: i }));
  };

  return (
    <section ref={root} id="tech" className="relative flex h-[100svh] items-center overflow-hidden bg-bg" data-record-time="1.8" data-record-hold="3.2" data-record-label="Features">
      <Stripes />
      <div className="grid w-full grid-cols-12 gap-10 px-10 pt-[76px]">
        <div className="col-span-5 flex flex-col">
          <h2 className="zp-display text-[44px]">
            <span key={tab.word} ref={word} className="zp-swap-word block text-accent">{tab.word}</span>
            <span className="block">{tab.rest}</span>
          </h2>
          <p className="zp-body mt-6 max-w-[440px]">{tab.body}</p>

          <div className="mt-auto pt-12">
            {features.tabs.map((t, i) => (
              <button key={t.name} type="button" onClick={() => pick(i)} className="group block w-full border-t border-line py-5 text-left">
                <div className="relative -mt-5 mb-5 h-[2px] w-full">
                  <div ref={(n) => { timers.current[i] = n; }} className="zp-tab-timer absolute inset-y-0 left-0 bg-accent" style={{ width: i === act ? "100%" : "0%" }} />
                </div>
                <div className="flex items-baseline gap-6">
                  <span className="zp-num text-[13px] text-muted">0{i + 1}</span>
                  <span className={`text-[20px] transition-colors duration-300 ${i === act ? "text-fg" : "text-muted"}`}>{t.name}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="col-span-7">
          <div className="relative h-[620px] overflow-hidden border border-line bg-surface">
            {features.tabs.map((t, i) => (
              <div
                key={t.name}
                className="absolute inset-0 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ opacity: i === act ? 1 : 0, transform: i === act ? "translateX(0)" : "translateX(4%)" }}
              >
                {"open" in t && t.open ? (
                  <SwapBay closed={t.image} open={t.open} active={i === act} />
                ) : i === 0 ? (
                  <CornerLight src={t.image} />
                ) : (
                  <RollingWheel src={t.image} />
                )}
              </div>
            ))}
            <div className="absolute bottom-4 left-4 flex items-center gap-3 bg-bg/80 px-3 py-2">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span className="zp-label text-fg/80">{tab.name}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
