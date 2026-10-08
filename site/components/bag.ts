"use client";

import { useEffect, useState } from "react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";

// Tiny shared bag count: the shop adds, the nav pill listens.
let count = 0;
const EVT = "zip-bag";

/** F8 · land in UI: a copy of the card's scooter flies on an up-arc into the Bag pill, shrinking as it lands; the
 *  count changes when it arrives (the pill bumps in ZipNav). Without a source image it just counts. */
export function addToBag(from?: HTMLElement | null) {
  const bump = () => {
    count += 1;
    window.dispatchEvent(new CustomEvent(EVT, { detail: count }));
  };
  const target = document.querySelector<HTMLElement>("[data-bag]");
  if (!from || !target || prefersReducedMotion()) return bump();
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const ghost = from.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, margin: "0", zIndex: "90", pointerEvents: "none" });
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const s = Math.max(0.06, 28 / a.width);
  const tl = gsap.timeline({ onComplete: () => ghost.remove() });
  tl.to(ghost, { x: dx, duration: 0.75, ease: "power1.inOut" }, 0)
    .to(ghost, { y: dy - 120, duration: 0.38, ease: "power2.out" }, 0) // the up-arc
    .to(ghost, { y: dy, duration: 0.37, ease: "power2.in" }, 0.38)
    .to(ghost, { scale: s, duration: 0.75, ease: "power2.in" }, 0)
    .to(ghost, { opacity: 0, duration: 0.12 }, 0.66)
    .add(bump, 0.7);
}

export function useBagCount() {
  const [n, setN] = useState(count);
  useEffect(() => {
    const on = (e: Event) => setN((e as CustomEvent<number>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return n;
}
