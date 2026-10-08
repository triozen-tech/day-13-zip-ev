"use client";

import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { specs } from "@/site/content";

/** ST01 restyled: three huge Michroma numbers with a hairline label grid under each, over the scooter's side
 *  cut-out (M2) and a faint light-streak layer. Round 3: numbers count with scroll position (M454), the cut-out
 *  and streaks slide at two speeds. Final values are drawn here (static state, lesson 86). */
export default function SpecsRow() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = root.current!;
    const ctx = gsap.context(() => {
      // numbers count with the scroll position, finishing as the row reaches the centre (back down on the way up)
      el.querySelectorAll<HTMLElement>(".zp-count").forEach((n) => {
        const to = Number(n.dataset.to);
        const o = { v: 0 };
        gsap.fromTo(o, { v: 0 }, {
          v: to, ease: "none",
          scrollTrigger: { trigger: el, start: "top 85%", end: "center center", scrub: true },
          onUpdate: () => (n.textContent = String(Math.round(o.v))),
        });
      });
      // the scooter and the streaks slide across at two speeds over the whole pass
      gsap.fromTo(".zp-specs-side", { x: 90 }, { x: -90, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
      gsap.fromTo(".zp-streaks", { backgroundPositionX: "0px" }, { backgroundPositionX: "-600px", ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
      gsap.fromTo(".zp-streaks", { x: 0 }, { x: -240, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
      // X17 lock-on reticle: four cyan corner brackets fly out from a small centre box to the frame corners while the
      // section opens from that box (clip), like a HUD locking on to the next frame
      const arrive = { trigger: el, start: "top bottom", end: "top 12%", scrub: true };
      gsap.fromTo(".zp-specs-media", { clipPath: "inset(18% 24% 18% 24%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "power1.inOut", scrollTrigger: arrive });
      gsap.fromTo(".zp-reticle", { inset: "18% 24% 18% 24%", opacity: 1 }, { inset: "2% 1.5% 2% 1.5%", opacity: 0.0, ease: "power1.inOut", scrollTrigger: arrive });
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <section ref={root} id="range" className="relative overflow-hidden bg-bg py-[120px]" data-record-time="2.0" data-record-align="top" data-record-label="Specs">
      {/* X17 reticle brackets */}
      <div className="zp-reticle pointer-events-none absolute z-20 opacity-0" style={{ inset: "2% 1.5% 2% 1.5%" }} aria-hidden>
        {["left-0 top-0 border-l-2 border-t-2", "right-0 top-0 border-r-2 border-t-2", "bottom-0 left-0 border-b-2 border-l-2", "bottom-0 right-0 border-b-2 border-r-2"].map((c) => (
          <span key={c} className={`absolute h-10 w-10 border-[var(--cyan)] ${c}`} />
        ))}
      </div>
      <div className="zp-specs-media pointer-events-none absolute inset-0">
      {/* light streak layer */}
      <div className="zp-streaks pointer-events-none absolute inset-x-0 top-[38%] h-[160px] opacity-60 [background:repeating-linear-gradient(180deg,transparent_0_38px,color-mix(in_srgb,var(--cyan)_18%,transparent)_38px_39px)] [mask-image:linear-gradient(to_right,transparent,#000_30%,#000_70%,transparent)]" />
      {/* the scooter, side-on, behind the numbers */}
      <img
        src={specs.side}
        alt=""
        className="zp-specs-side pointer-events-none absolute left-[58%] top-[230px] w-[920px] max-w-none -translate-x-1/2 opacity-[0.42]"
      />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-[linear-gradient(to_top,var(--bg)_55%,transparent)]" />
      <div className="relative px-10">
        <h2 className="zp-display text-[46px]">
          {specs.title.map((l) => (
            <span key={l} className="block">{l}</span>
          ))}
        </h2>

        <div className="mt-[300px] grid grid-cols-3 gap-10">
          {specs.items.map((it) => (
            <div key={it.label} className="pt-6">
              <p className="zp-label">{it.label}</p>
              <p className="mt-4 flex items-baseline gap-3">
                <span className="zp-num zp-count text-[112px]" data-to={it.value}>{it.value}</span>
                <span className="zp-num text-[22px] text-muted">{it.unit}</span>
              </p>
              <div className="mt-6">
                {it.rows.map(([k, v]) => (
                  <div key={k} className="zp-row">
                    <span>{k}</span>
                    <span className="zp-num text-[15px]">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
