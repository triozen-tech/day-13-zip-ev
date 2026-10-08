"use client";

import { useEffect, useRef } from "react";
import { footer } from "@/site/content";
import { gsap, prefersReducedMotion } from "@/lib/gsap";

// 5×7 dot font for the LED board (caps, digits, a few signs)
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"], B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"], D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"], G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"], I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"], M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"], O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"], R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"], Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"], "·": ["00000", "00000", "00000", "00100", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function columns(text: string): number[][] {
  const cols: number[][] = [];
  for (const ch of text) {
    const g = FONT[ch] ?? FONT[" "];
    for (let x = 0; x < 5; x++) cols.push(g.map((row) => (row[x] === "1" ? 1 : 0)));
    cols.push([0, 0, 0, 0, 0, 0, 0]);
  }
  return cols;
}

/** FO08 restyled: the marquee is an LED lightboard (M341) — round dots, lit cyan, unlit graphite. Static: the
 *  message drawn at rest. Round 3: it scrolls column by column on the clock once on screen (lesson 77). */
function LedBoard() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const cols = columns(footer.led);
    const pitch = 12;
    const rows = 7;
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = cv.clientWidth * dpr;
      cv.height = (rows * pitch + pitch) * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const draw = (offset: number) => {
      const w = cv.clientWidth;
      ctx.clearRect(0, 0, w, rows * pitch + pitch);
      const n = Math.ceil(w / pitch) + 1;
      for (let i = 0; i < n; i++) {
        const col = cols[(((i + Math.floor(offset)) % cols.length) + cols.length) % cols.length];
        for (let y = 0; y < rows; y++) {
          const on = col[y] === 1;
          ctx.beginPath();
          ctx.arc(i * pitch + pitch / 2, y * pitch + pitch, 4, 0, Math.PI * 2);
          ctx.fillStyle = on ? "#00E5FF" : "#1a2026";
          ctx.shadowColor = on ? "rgba(0,229,255,0.75)" : "transparent";
          ctx.shadowBlur = on ? 8 : 0;
          ctx.fill();
        }
      }
    };
    draw(0);
    if (prefersReducedMotion()) return;
    let raf = 0;
    let on = false;
    let t0 = 0;
    const loop = (now: number) => {
      if (!t0) t0 = now;
      draw(((now - t0) / 1000) * 18); // 18 columns per second
      if (on) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(loop);
    });
    io.observe(cv);
    window.addEventListener("resize", fit);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
    };
  }, []);
  return <canvas ref={ref} className="zp-led block h-[96px] w-full" aria-label={footer.led} />;
}

export default function LedFooter() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const el = root.current!;
    const ctx = gsap.context(() => {
      // X24 centre slit: the footer opens from a thin vertical slit while its content settles from 1.12 → 1
      gsap.fromTo(el, { clipPath: "inset(0 47% 0 47%)" }, { clipPath: "inset(0 0% 0 0%)", ease: "power2.inOut", scrollTrigger: { trigger: el, start: "top bottom", end: "top 35%", scrub: true } });
      gsap.fromTo(".zp-foot-inner", { scale: 1.12 }, { scale: 1, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 35%", scrub: true } });
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <footer ref={root} className="relative overflow-hidden border-t border-line bg-bg pb-10 pt-14" data-record-time="1.8" data-record-align="bottom" data-record-hold="1.0" data-record-label="Footer">
      <div className="zp-foot-inner">
      <LedBoard />
      <div className="mt-16 grid grid-cols-12 gap-10 px-10">
        <div className="col-span-4">
          <p className="font-display text-[28px] tracking-[0.18em]">ZIP EV</p>
          <p className="zp-body mt-4 max-w-[320px]">Electric scooters for the city at night. Bengaluru.</p>
        </div>
        {footer.columns.map((c) => (
          <div key={c.title} className="col-span-2">
            <p className="zp-label">{c.title}</p>
            <ul className="mt-5 space-y-3 text-[15px] text-fg/85">
              {c.links.map((l) => (
                <li key={l}>
                  <a href="#top" className="link-underline">{l}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="col-span-2">
          <p className="zp-label">Follow</p>
          <ul className="mt-5 space-y-3 text-[15px] text-fg/85">
            {footer.socials.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-16 flex items-center justify-between border-t border-line px-10 pt-6 text-[13px] text-muted">
        <span>{footer.credit}</span>
        <span>{footer.legal}</span>
      </div>
      </div>
    </footer>
  );
}
