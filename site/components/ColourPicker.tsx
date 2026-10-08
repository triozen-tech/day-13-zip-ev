"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion, isRecording } from "@/lib/gsap";
import { colours } from "@/site/content";

const STRIPS = 10;
const EVERY = 1.1; // s between colour swaps on camera
const EVERY_BROWSE = 2.4;

/** PS03 restyled · M506 interleaved strips: every ~1.3 s the next paint arrives as 10 vertical strips, odd strips
 *  sliding up and even strips sliding down (staggered); every other swap jitters the strips a few px like a glitch.
 *  The four photos are pixel-aligned and share one mask, so only the paint changes. The stage drifts slowly
 *  (push + parallax with its floor shadow) so it is never still. X2: the section's background washes from the
 *  street's night navy into graphite as it arrives. Clickable swatches. */
export default function ColourPicker() {
  const [act, setAct] = useState(0);
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const strips = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const actRef = useRef(0);
  const busy = useRef(false);
  const name = useRef<HTMLParagraphElement>(null);

  const swapTo = (next: number, glitch: boolean) => {
    const box = strips.current;
    if (!box || busy.current || next === actRef.current) return;
    busy.current = true;
    const cells = Array.from(box.children) as HTMLElement[];
    cells.forEach((c) => ((c.firstElementChild as HTMLElement).style.backgroundImage = `url(${colours.items[next].image})`));
    gsap.set(box, { autoAlpha: 1 });
    const tl = gsap.timeline({
      onComplete: () => {
        actRef.current = next;
        setAct(next);
        requestAnimationFrame(() => {
          gsap.set(box, { autoAlpha: 0 });
          busy.current = false;
        });
      },
    });
    cells.forEach((c, i) => {
      const inner = c.firstElementChild as HTMLElement;
      tl.fromTo(inner, { yPercent: i % 2 ? 100 : -100 }, { yPercent: 0, duration: 0.42, ease: "expo.out" }, i * 0.02);
      if (glitch) tl.to(inner, { x: i % 3 === 0 ? 2 : -2, duration: 0.03, yoyo: true, repeat: 1, ease: "none" }, 0.36 + i * 0.01);
    });
    if (name.current) gsap.fromTo(name.current, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: "expo.out", delay: 0.15 });
  };

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = root.current!;
    let inView = false;
    let last = 0;
    let n = 0;
    let raf = 0;
    const every = (isRecording() ? EVERY : EVERY_BROWSE) * 1000;
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 55%",
      end: "bottom 45%",
      onToggle: (s) => {
        inView = s.isActive;
        last = performance.now() - every * 0.55;
      },
    });
    const ctx = gsap.context(() => {
      // X2 colour wash: night navy → graphite
      gsap.fromTo(el, { backgroundColor: "#16263B" }, { backgroundColor: "#0B0D10", ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 20%", scrub: true } });
    }, el);
    const loop = (now: number) => {
      // slow drift: push + parallax against the floor shadow (time-based, never still)
      const t = now / 1000;
      if (stage.current) stage.current.style.transform = `translateY(${Math.sin(t * 0.7) * 6}px) scale(${1 + 0.02 * (0.5 + 0.5 * Math.sin(t * 0.35))})`;
      if (shadow.current) shadow.current.style.transform = `scaleX(${1 + Math.sin(t * 0.7) * 0.03})`;
      if (inView && now - last > every) {
        last = now;
        n += 1;
        swapTo((actRef.current + 1) % colours.items.length, n % 2 === 0);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      st.kill();
      ctx.revert();
    };
  }, []);

  const c = colours.items[act];
  return (
    <section ref={root} id="colours" className="relative h-[100svh] overflow-hidden bg-bg pt-[110px]" data-cursor="Colour" data-record-time="1.8" data-record-hold="1.3" data-record-label="Colours">
      <div className="px-10">
        <h2 className="zp-display text-[46px]">
          {colours.title.map((l) => (
            <span key={l} className="block">{l}</span>
          ))}
        </h2>
      </div>

      <div className="mt-2 grid grid-cols-12 items-center gap-10 px-10">
        <div className="col-span-2 flex flex-col gap-3">
          {colours.items.map((it, i) => (
            <button
              key={it.name}
              type="button"
              onClick={() => swapTo(i, false)}
              className={`flex items-center gap-4 border px-3 py-3 text-left transition-colors duration-300 ${i === act ? "border-accent" : "border-line"}`}
              aria-pressed={i === act}
            >
              <span className="h-7 w-7 shrink-0 border border-white/15" style={{ background: it.swatch }} />
              <span className={`text-[15px] ${i === act ? "text-fg" : "text-muted"}`}>{it.name}</span>
            </button>
          ))}
        </div>

        <div className="relative col-span-7 h-[640px]">
          <div ref={shadow} className="absolute inset-x-[12%] bottom-[3%] h-[8%] rounded-[50%] bg-black/60 blur-2xl" />
          <div ref={stage} className="absolute inset-0">
            {colours.items.map((it, i) => (
              <img
                key={it.name}
                src={it.image}
                alt={i === act ? `Zip One in ${it.name}` : ""}
                className="absolute inset-0 h-full w-full object-contain"
                style={{ opacity: i === act ? 1 : 0 }}
              />
            ))}
            {/* M506 strips: each strip shows its slice of the next photo (same contain-fit box), hidden between swaps */}
            <div ref={strips} className="invisible absolute inset-0 flex">
              {Array.from({ length: STRIPS }, (_, i) => (
                <div key={i} className="relative h-full flex-1 overflow-hidden">
                  <div
                    className="absolute inset-y-0"
                    style={{ width: `${STRIPS * 100}%`, left: `${-i * 100}%`, backgroundSize: "contain", backgroundPosition: "center", backgroundRepeat: "no-repeat" }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="col-span-3">
          <p className="zp-label">Colour</p>
          <p ref={name} className="zp-display mt-3 text-[40px]">{c.name}</p>
          <p className="zp-num mt-8 text-[48px]">{colours.price}</p>
          <p className="mt-4 text-[14px] text-muted">{colours.note}</p>
        </div>
      </div>
    </section>
  );
}
