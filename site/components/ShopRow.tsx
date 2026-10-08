"use client";

import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { shop } from "@/site/content";
import { addToBag } from "./bag";
import Magnet from "./Magnet";

/** PS01 restyled into C10 spec sheets: the same body in three trims, a mono-style label grid under each
 *  cut-out, square corners, a cyan tick on the featured card. Round 3: cards slit in from deep Z (M232);
 *  Round 4: Add to bag flies the thumbnail into the Bag pill (F8). */
export default function ShopRow() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = root.current!;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>(".zp-card");
      // M232 slit-in: from deep Z, turned 90° (a thin vertical slit), opening flat with a sharp expo and a light flash
      gsap.set(cards, { transformPerspective: 1200, rotationY: 90, z: -800, opacity: 0 });
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 62%", toggleActions: "play none none reverse" } });
      cards.forEach((c, i) => {
        const flash = c.querySelector<HTMLElement>(".zp-flash");
        tl.to(c, { rotationY: 0, z: 0, opacity: 1, duration: 0.85, ease: "expo.out" }, i * 0.14)
          .fromTo(flash, { opacity: 0.55 }, { opacity: 0, duration: 0.6, ease: "power2.out" }, i * 0.14 + 0.25);
      });
      // X42 fast mask slide with an inner counter-move as the section arrives
      gsap.fromTo(".zp-shop-inner", { y: -70 }, { y: 0, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top top", scrub: true } });
      gsap.fromTo(el, { clipPath: "inset(14% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 30%", scrub: true } });
      // X12 fade through black into the tunnel as the shop leaves
      gsap.fromTo(".zp-shop-black", { opacity: 0 }, { opacity: 1, ease: "power1.in", scrollTrigger: { trigger: el, start: "bottom 75%", end: "bottom top", scrub: true } });
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <section ref={root} id="shop" className="relative bg-bg pb-[70px] pt-[120px]" data-record-time="2.0" data-record-hold="0.6" data-record-label="Shop">
      <div className="zp-shop-black pointer-events-none absolute inset-0 z-20 bg-black opacity-0" />
      <div className="zp-shop-inner">
      <div className="flex items-end justify-between px-10">
        <h2 className="zp-display text-[46px]">{shop.title}</h2>
        <p className="text-[14px] text-muted">{shop.emiNote}</p>
      </div>
      <div className="mt-8 grid grid-cols-3 gap-6 px-10">
        {shop.models.map((m) => (
          <article key={m.name} className={`zp-card relative flex flex-col border bg-surface/60 px-6 pb-5 pt-5 ${m.featured ? "border-accent/70" : "border-line"}`} data-cursor="Add" data-hover>
            <div className="flex items-baseline justify-between">
              <h3 className="zp-display text-[24px]">{m.name}</h3>
              <span className="zp-label">{m.trim}</span>
            </div>
            {m.featured && <span className="absolute right-0 top-0 h-3 w-3 bg-accent" aria-hidden />}
            <span className="zp-flash pointer-events-none absolute inset-0 bg-white opacity-0 mix-blend-screen" aria-hidden />
            <div className="relative mx-auto mt-1 h-[236px] w-full">
              <img src={m.image} alt={`${m.name} in ${m.trim}`} className="absolute inset-0 h-full w-full object-contain" />
            </div>
            <div className="mt-2">
              {m.rows.map(([k, v]) => (
                <div key={k} className="zp-row !py-[8px] text-[14px]">
                  <span>{k}</span>
                  <span>{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-end justify-between border-t border-line pt-4">
              <div>
                <p className="zp-num text-[32px]">{m.price}</p>
                <p className="mt-2 text-[13px] text-muted">or {m.emi}</p>
              </div>
              <Magnet strength={0.22}>
                <button
                  type="button"
                  className={`zp-btn ${m.featured ? "" : "zp-btn-ghost"}`}
                  onClick={(e) => addToBag(e.currentTarget.closest(".zp-card")?.querySelector("img"))}
                  data-hover
                  data-press
                  data-click
                  data-add={m.name}
                >
                  <span data-magnet-label>{shop.add}</span>
                </button>
              </Magnet>
            </div>
          </article>
        ))}
      </div>
      </div>
    </section>
  );
}
