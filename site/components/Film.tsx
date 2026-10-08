"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import { prefersReducedMotion } from "@/lib/gsap";

/** A muted, looping film (WebM + MP4). In ?static=1 it stays paused on its poster. */
export default function Film({
  mp4,
  webm,
  poster,
  className = "",
  position = "50% 50%",
  autoPlay = true,
  loop = true,
  dataAttr,
  innerRef,
  preload = "auto",
}: {
  mp4: string;
  webm: string;
  poster: string;
  className?: string;
  position?: string;
  autoPlay?: boolean;
  loop?: boolean;
  /** "hero" → data-hero-film (the loader waits for it) */
  dataAttr?: string;
  innerRef?: MutableRefObject<HTMLVideoElement | null>;
  preload?: "auto" | "metadata" | "none";
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (innerRef) innerRef.current = ref.current;
  }, [innerRef]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (prefersReducedMotion() || !autoPlay) {
      v.pause();
      return;
    }
    v.play().catch(() => {});
  }, [autoPlay]);

  return (
    <video
      ref={ref}
      className={className}
      style={{ objectFit: "cover", objectPosition: position }}
      poster={poster}
      muted
      playsInline
      loop={loop}
      preload={preload}
      aria-hidden
      {...(dataAttr ? { [`data-${dataAttr}-film`]: "" } : {})}
    >
      <source src={webm} type="video/webm" />
      <source src={mp4} type="video/mp4" />
    </video>
  );
}
