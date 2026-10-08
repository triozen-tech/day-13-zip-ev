"use client";

// The record-mode pointer (site/lib/fakePointer.ts): a cyan ring + a label pill, standing in for the engine cursor
// that is hidden while recording. Mounted only in ?record=1.
import { useEffect, useRef, useState } from "react";
import { gsap, isRecording, prefersReducedMotion } from "@/lib/gsap";
import { attachFakeCursor, pointerSense } from "@/site/lib/fakePointer";

export default function FakeCursor() {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (isRecording() && !prefersReducedMotion()) setOn(true);
  }, []);

  useEffect(() => {
    if (!on) return;
    attachFakeCursor(root.current!, label.current!);
    gsap.ticker.add(pointerSense);
    return () => gsap.ticker.remove(pointerSense);
  }, [on]);

  if (!on) return null;
  return (
    // clipped to the viewport: a fixed element hanging past the screen edge makes the capture taller (lesson 82)
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[95] overflow-hidden">
      <div ref={root} className="absolute left-0 top-0 opacity-0">
        <div className="-ml-[13px] -mt-[13px] h-[26px] w-[26px] rounded-full border-2 border-[var(--cyan)] bg-[rgba(0,229,255,0.14)] shadow-[0_0_0_1px_rgba(0,0,0,0.5),0_0_18px_rgba(0,229,255,0.35)]" />
        <span ref={label} className="absolute left-[20px] top-[12px] whitespace-nowrap rounded-full bg-[var(--cyan)] px-3 py-1.5 text-[13px] font-semibold text-[var(--accent-text)] opacity-0">
          {""}
        </span>
      </div>
    </div>
  );
}
