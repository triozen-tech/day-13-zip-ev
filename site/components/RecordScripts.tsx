"use client";

// ?record=1 only (lesson 75): the hover / click details play once by themselves, with one record pointer
// (site/lib/fakePointer.ts) that behaves like a real hand on a trackpad: labels from data-cursor, .is-hover, magnets,
// presses. Each step starts from the loader's lift or a ScrollTrigger and lands inside its section's hold (lesson 74).
// Normal mode: nothing here runs.
import { useEffect } from "react";
import { gsap, isRecording, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import { onLift } from "./ZipLoader";
import { at, pointerHide, pointerPress, pointerTo } from "@/site/lib/fakePointer";

export default function RecordScripts() {
  useEffect(() => {
    if (!isRecording() || prefersReducedMotion()) return;
    const tls: gsap.core.Timeline[] = [];
    const sts: ScrollTrigger[] = [];
    const script = (build: (tl: gsap.core.Timeline) => void) => {
      const tl = gsap.timeline({ paused: true });
      build(tl);
      tls.push(tl);
      return tl;
    };
    const on = (vars: ScrollTrigger.Vars, tl: gsap.core.Timeline) => sts.push(ScrollTrigger.create({ once: true, ...vars, onEnter: () => tl.play() }));

    // hero: the command bar opens by itself, the pointer runs down to "Ride", it closes, then the pointer leans on
    // the magnetic "Book a test ride" button (no click: it is an anchor, lesson 84)
    const hero = script((tl) =>
      tl
        .add(pointerTo(at("[data-command]", 0.42, 0.5), 0.45))
        .add(() => pointerPress(), "+=0.05")
        .add(pointerTo(at("[data-jump='ride']", 0.2, 0.5), 0.3), "+=0.18")
        .add(() => window.dispatchEvent(new Event("zip:command-close")), "+=0.32")
        .add(pointerTo(at("[data-hero-cta]", 0.62, 0.5), 0.42), "+=0.05"),
    );
    const offLift = onLift(() => gsap.delayedCall(0.55, () => hero.play()));

    // ride: the pointer rests on the open road (right of the vanishing point), showing "Ride" while you scroll
    const ride = script((tl) => tl.add(pointerTo(() => ({ x: window.innerWidth * 0.66, y: window.innerHeight * 0.6 }), 0.5)));
    on({ trigger: "#ride", start: "top 40%" }, ride);
    sts.push(ScrollTrigger.create({ trigger: "#ride", start: "bottom 98%", once: true, onEnter: () => pointerHide() }));

    // shop: after the cards slit in, the pointer presses "Add to bag" on Zip One: the scooter flies into the Bag
    const shop = script((tl) =>
      tl
        .add(pointerTo(at("[data-add='Zip One']", 0.55, 0.5), 0.45), 0.7)
        .add(() => pointerPress(), "+=0.08")
        // stay on the button while the scooter flies into the Bag pill (~0.75 s), then fade out — no detours
        .add(() => pointerHide(), "+=0.7"),
    );
    on({ trigger: "#shop", start: "top 55%" }, shop);

    // test ride: the pointer pulls the magnetic Book button and presses it
    const book = script((tl) =>
      tl
        .add(pointerTo(at("[data-book]", 0.66, 0.5), 0.45))
        .add(() => pointerPress(), "+=0.35")
        .add(() => pointerHide(), "+=0.4"),
    );
    on({ trigger: "#test-ride", start: "top 10%" }, book);

    return () => {
      offLift();
      tls.forEach((t) => t.kill());
      sts.forEach((s) => s.kill());
    };
  }, []);
  return null;
}
