"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { nav } from "@/site/content";
import { useBagCount } from "./bag";

const KEEP = new Set([0, 4]); // Z and E stay
const JUMPS = [
  { label: "Ride", hint: "Your scroll is the throttle", id: "ride" },
  { label: "Range", hint: "151 km on one charge", id: "range" },
  { label: "Tech", hint: "Corner light · regen · swap", id: "tech" },
  { label: "Colours", hint: "Graphite · Chalk · Glacier · Midnight", id: "colours" },
  { label: "Shop", hint: "From ₹89,999", id: "shop" },
  { label: "Test ride", hint: "Free, at your door", id: "test-ride" },
];

/** NV28 three-zone bar (3/6/3) with an N9 command pill in the middle.
 *  M470: scrolling off the hero, "ZIP EV" pulls its letters into the "ZE" monogram and a cyan charge ring draws.
 *  The command pill opens a jump list (click, ⌘K / Ctrl K, Esc closes). The Bag pill bumps when a scooter lands. */
export default function ZipNav() {
  const bag = useBagCount();
  const mark = useRef<HTMLAnchorElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = mark.current!;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: document.getElementById("top"), start: "top top", end: "40% top", scrub: true } });
      tl.to(".zp-mark-drop", { maxWidth: 0, opacity: 0, filter: "blur(4px)", xPercent: -60, ease: "power2.in", duration: 0.7, stagger: 0.06 }, 0)
        .to(".zp-mark-gap", { width: 4, ease: "none", duration: 0.7 }, 0)
        .fromTo(".zp-mark-ring", { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", duration: 0.4 }, 0.62);
    }, el);
    return () => ctx.revert();
  }, []);

  // count bump as a scooter lands in the bag
  useEffect(() => {
    if (!bag || !count.current || prefersReducedMotion()) return;
    gsap.fromTo(count.current, { scale: 1.45 }, { scale: 1, duration: 0.5, ease: "expo.out" });
    gsap.fromTo(".zp-bag", { boxShadow: "0 0 0 0 rgba(0,229,255,0.6)" }, { boxShadow: "0 0 0 10px rgba(0,229,255,0)", duration: 0.6, ease: "power2.out" });
  }, [bag]);

  // command panel: unfolds from the pill (clip from the top), rows rise in a short stagger
  useEffect(() => {
    const p = panel.current;
    if (!p) return;
    if (prefersReducedMotion()) {
      p.style.visibility = open ? "visible" : "hidden";
      return;
    }
    if (open) {
      gsap.set(p, { visibility: "visible" });
      gsap.fromTo(p, { clipPath: "inset(0 0 100% 0)", y: -6 }, { clipPath: "inset(0 0 0% 0)", y: 0, duration: 0.32, ease: "expo.out" });
      gsap.fromTo(p.querySelectorAll(".zp-jump"), { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, stagger: 0.03, ease: "expo.out" });
    } else {
      gsap.to(p, { clipPath: "inset(0 0 100% 0)", duration: 0.22, ease: "power2.in", onComplete: () => gsap.set(p, { visibility: "hidden" }) });
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") setOpen(false);
    };
    const onClose = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("zip:command-close", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("zip:command-close", onClose);
    };
  }, []);

  const jump = (id: string) => {
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="grid h-[76px] grid-cols-12 items-center gap-6 border-b border-line/70 bg-[rgba(11,13,16,0.94)] px-10 backdrop-blur-md">
        <div className="col-span-3">
          <a ref={mark} href="#top" className="zp-nav-mark relative inline-flex items-center px-3 py-2 text-[18px] tracking-[0.18em]" aria-label="Zip EV home" data-cursor="Home">
            <span className="font-display flex">
              {nav.wordmark.split("").map((c, i) =>
                c === " " ? (
                  <span key={i} className="zp-mark-gap inline-block w-3" />
                ) : (
                  <span key={i} className={`inline-block overflow-hidden ${KEEP.has(i) ? "" : "zp-mark-drop max-w-[1.2em]"}`}>{c}</span>
                ),
              )}
            </span>
            <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              <rect className="zp-mark-ring" x="0" y="0" width="100%" height="100%" rx="18" fill="none" stroke="var(--cyan)" strokeWidth="1.5" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: 1 }} />
            </svg>
          </a>
        </div>

        <div className="relative col-span-6 flex justify-center">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="zp-command flex h-11 w-full max-w-[520px] items-center gap-3 rounded-full border border-line bg-surface/80 pl-5 pr-2 text-left text-[14px] text-muted transition-colors duration-300 hover:border-accent/60 hover:text-fg"
            data-cursor="Jump"
            data-hover
            data-press
            data-click
            data-command
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span className="flex-1">{nav.command}</span>
            <span className="rounded-full border border-line px-2.5 py-1 text-[12px] tracking-[0.06em] text-fg/70">{nav.commandKey}</span>
          </button>

          <div ref={panel} className="invisible absolute left-1/2 top-[54px] w-full max-w-[520px] -translate-x-1/2 border border-line bg-surface p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]" role="menu">
            {JUMPS.map((j, i) => (
              <button
                key={j.id}
                type="button"
                role="menuitem"
                onClick={() => jump(j.id)}
                className="zp-jump group flex w-full items-center justify-between px-3 py-2.5 text-left transition-colors duration-200 hover:bg-bg [&.is-hover]:bg-bg"
                data-hover
                data-jump={j.id}
              >
                <span className="flex items-center gap-3">
                  <span className="zp-num w-5 text-[12px] text-muted">{i + 1}</span>
                  <span className="text-[15px] text-fg">{j.label}</span>
                </span>
                <span className="text-[13px] text-muted transition-colors group-hover:text-accent group-[.is-hover]:text-accent">{j.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="col-span-3 flex items-center justify-end gap-6 text-[14px]">
          <a href="#test-ride" className="link-underline text-fg/85" data-cursor="Book">{nav.testRide}</a>
          <button type="button" className="zp-bag flex h-11 items-center gap-2.5 rounded-full border border-line pl-4 pr-1.5" data-cursor="Bag" data-bag>
            <span>{nav.bag}</span>
            <span ref={count} className="grid h-8 min-w-8 place-items-center rounded-full bg-accent px-2 text-[13px] font-semibold text-accent-fg">{bag}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
