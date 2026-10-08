"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";
import { ride } from "@/site/content";
import Film from "./Film";
import { pointAt, ROUTE_LEN, routePath, STREETS } from "./route";

const MAX_KMH = 85;
const KMH_PER_PXS = 0.068; // record: slow (~240 px/s ≈ 22) → fast (~800 px/s ≈ 72) → slow (~300 px/s ≈ 27)
const ARC = 254; // visible arc length of the gauge (r 54, 270°)

/** VD01 restyled · signature "Your scroll is the throttle" (M459).
 *  Pinned ~420vh. The POV film is scrubbed by video time across the whole pin (linear, lesson 9, all-keyframe file),
 *  the route draws with a riding marker turned to the path, the distance counts 0 → 11.8 km, stops light up at their
 *  milestones, the battery drains 100 → 92 %, and the speedometer reads the real scroll speed (smoothed, continuous).
 *  Edge speed lines grow with the speed and drift on the clock so the stage is never still. */
export default function ThrottleRide() {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const draw = useRef<SVGPathElement>(null);
  const marker = useRef<SVGGElement>(null);
  const dist = useRef<HTMLSpanElement>(null);
  const speedEl = useRef<HTMLParagraphElement>(null);
  const arc = useRef<SVGCircleElement>(null);
  const batt = useRef<HTMLSpanElement>(null);
  const battBar = useRef<HTMLDivElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const stops = useRef<(HTMLDivElement | null)[]>([]);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const v = video.current;
    if (prefersReducedMotion()) {
      // final state: arrived
      if (v) {
        const toEnd = () => (v.currentTime = Math.max(0, v.duration - 0.05));
        if (v.readyState >= 1) toEnd();
        else v.addEventListener("loadedmetadata", toEnd, { once: true });
      }
      return;
    }

    let progress = 0;
    let kmh = 0;
    let raf = 0;
    let lastSeek = -1;
    // X4 hand-over: the stage stays hidden while the section (pulled up one screen) slides under the pinned hero,
    // and appears exactly when its top reaches the top, on the frame the hero zoomed into (lesson 50)
    stage.current!.style.visibility = "hidden";
    const st = ScrollTrigger.create({
      trigger: root.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => (progress = self.progress),
      onToggle: (self) => {
        if (self.isActive || self.progress >= 1) stage.current!.style.visibility = "visible";
        else if (self.progress <= 0) stage.current!.style.visibility = "hidden";
      },
    });

    const apply = (now: number) => {
      const p = progress;
      // film: by video time, whole range, finishes exactly at the end
      if (v && v.readyState >= 1 && v.duration) {
        const t = Math.min(v.duration - 0.04, p * v.duration);
        if (Math.abs(t - lastSeek) > 1 / 60) {
          v.currentTime = t;
          lastSeek = t;
        }
      }
      // route + marker + distance
      if (draw.current) draw.current.style.strokeDashoffset = String(ROUTE_LEN * (1 - p));
      const pt = pointAt(p);
      marker.current?.setAttribute("transform", `translate(${pt.x} ${pt.y}) rotate(${pt.angle})`);
      if (dist.current) dist.current.textContent = (ride.distance * p).toFixed(1);
      ride.stops.forEach((s, i) => {
        const on = p >= s.at - 0.004;
        stops.current[i]?.classList.toggle("is-on", on);
        dots.current[i]?.setAttribute("fill", on ? "var(--cyan)" : "var(--bg)");
      });
      // battery 100 → 92 %
      const b = ride.batteryStart - (ride.batteryStart - ride.batteryEnd) * p;
      if (batt.current) batt.current.textContent = String(Math.round(b));
      if (battBar.current) battBar.current.style.width = `${b}%`;
      // speed from the real scroll velocity, smoothed so it never jumps
      const target = Math.min(MAX_KMH, Math.abs(st.getVelocity()) * KMH_PER_PXS);
      kmh += (target - kmh) * 0.12;
      if (hud.current) hud.current.style.opacity = String(Math.min(1, p / 0.05));
      if (speedEl.current) speedEl.current.textContent = String(Math.round(kmh));
      if (arc.current) arc.current.setAttribute("stroke-dasharray", `${(ARC * kmh) / MAX_KMH} 340`);
      if (lines.current) {
        lines.current.style.opacity = String(0.1 + (0.45 * kmh) / MAX_KMH);
        lines.current.style.transform = `rotate(${(now / 1000) * 1.2}deg) scale(${1 + (0.06 * kmh) / MAX_KMH})`;
      }
      raf = requestAnimationFrame(apply);
    };
    raf = requestAnimationFrame(apply);
    return () => {
      cancelAnimationFrame(raf);
      st.kill();
    };
  }, []);

  return (
    <section ref={root} id="ride" className="relative z-10 -mt-[100svh] h-[420vh]" data-cursor="Ride" data-record-time="1.8" data-record-label="Ride start (zoom-through)">
      <div ref={stage} className="sticky top-0 h-[100svh] overflow-hidden bg-bg">
        <Film mp4={ride.film.mp4} webm={ride.film.webm} poster={ride.film.poster} autoPlay={false} loop={false} innerRef={video} className="absolute inset-0 h-full w-full" />
        {/* POV speed lines: radial streaks at the edges, stronger with speed */}
        <div
          ref={lines}
          className="pointer-events-none absolute inset-[-10%] opacity-20 [background:repeating-conic-gradient(from_0deg_at_50%_52%,transparent_0deg_2.6deg,rgba(232,237,240,0.13)_2.7deg_2.78deg,transparent_2.9deg_5deg)] [mask-image:radial-gradient(farthest-side_at_50%_56%,transparent_68%,#000_100%)]"
          aria-hidden
        />
        <div ref={hud} className="absolute inset-0">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_10%_18%,rgba(11,13,16,0.78),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-[linear-gradient(to_top,rgba(11,13,16,0.92),transparent)]" />

        <div className="absolute left-10 top-[116px] max-w-[560px]">
          <h2 className="zp-display text-[46px]">
            {ride.title.map((l) => (
              <span key={l} className="block">{l}</span>
            ))}
          </h2>
          <p className="zp-body mt-5 inline-block bg-[rgba(11,13,16,0.55)] px-3 py-1.5 text-fg/90 [text-shadow:0_1px_10px_rgba(11,13,16,0.95)]">{ride.caption}</p>
        </div>

        <div className="absolute right-10 top-[116px] w-[360px] border border-line bg-bg/75 p-5">
          <div className="flex items-baseline justify-between">
            <span className="zp-label">Route</span>
            <span className="zp-num text-[22px]">
              <span ref={dist}>{ride.distance.toFixed(1)}</span>
              <span className="ml-1 text-[13px] text-muted">km</span>
            </span>
          </div>
          <svg viewBox="0 0 320 220" className="mt-4 block w-full" aria-hidden>
            <g stroke="var(--line)" strokeWidth="1" fill="none">
              {STREETS.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
            <path d={routePath} fill="none" stroke="color-mix(in srgb, var(--text) 18%, transparent)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path ref={draw} d={routePath} fill="none" stroke="var(--cyan)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: ROUTE_LEN, strokeDashoffset: 0 }} />
            {ride.stops.map((s, i) => {
              const p = pointAt(s.at);
              return <circle key={s.name} ref={(n) => { dots.current[i] = n; }} cx={p.x} cy={p.y} r="5" fill="var(--cyan)" stroke="var(--cyan)" strokeWidth="2" />;
            })}
            <circle cx="292" cy="28" r="4" fill="var(--text)" />
            <text x="282" y="18" textAnchor="end" fontSize="12" fill="var(--text)" opacity="0.8">{ride.from}</text>
            <text x="52" y="198" textAnchor="start" fontSize="12" fill="var(--cyan)">{ride.to}</text>
            <g ref={marker} transform={`translate(${pointAt(1).x} ${pointAt(1).y}) rotate(${pointAt(1).angle})`}>
              <circle r="9" fill="color-mix(in srgb, var(--cyan) 25%, transparent)" />
              <path d="M-5 -5 L7 0 L-5 5 Z" fill="var(--cyan)" />
            </g>
          </svg>
        </div>

        <div className="absolute bottom-10 left-10 flex items-end gap-5">
          <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden>
            <circle cx="64" cy="64" r="54" fill="none" stroke="var(--line)" strokeWidth="6" strokeDasharray={`${ARC} 340`} transform="rotate(135 64 64)" strokeLinecap="round" />
            <circle ref={arc} cx="64" cy="64" r="54" fill="none" stroke="var(--cyan)" strokeWidth="6" strokeDasharray={`${(ARC * ride.speedStatic) / MAX_KMH} 340`} transform="rotate(135 64 64)" strokeLinecap="round" />
          </svg>
          <div>
            <p ref={speedEl} className="zp-num w-[3ch] text-[88px]">{ride.speedStatic}</p>
            <p className="zp-label mt-2">km/h · your scroll</p>
          </div>
        </div>

        <div className="absolute bottom-10 left-1/2 flex -translate-x-1/2 gap-3">
          {ride.stops.map((s, i) => (
            <div key={s.name} ref={(n) => { stops.current[i] = n; }} className="zp-stop is-on w-[168px] border border-line bg-bg/80 px-4 py-3">
              <p className="zp-label">{s.name}</p>
              <p className="zp-num mt-2 text-[24px]">
                {s.km.toFixed(1)}
                <span className="ml-1 text-[13px] text-muted">km</span>
              </p>
            </div>
          ))}
        </div>

        <div className="absolute bottom-10 right-10 w-[220px]">
          <div className="flex items-baseline justify-between">
            <span className="zp-label">Battery</span>
            <span className="zp-num text-[28px]">
              <span ref={batt}>{ride.batteryEnd}</span>
              <span className="ml-1 font-body text-[18px] text-muted">%</span>
            </span>
          </div>
          <div className="mt-3 h-2 w-full bg-line">
            <div ref={battBar} className="h-full bg-accent" style={{ width: `${ride.batteryEnd}%` }} />
          </div>
        </div>
        </div>
      </div>
      {/* record stops inside the pin (pin range = 320vh): slow start → fast middle → slow arrival, so the speedometer
          visibly climbs and falls (≈ 20 → 75 → 30 km/h); the whole ride ≈ 6 s + the 2 s zoom-through */}
      <div className="absolute left-0 h-px w-px" style={{ top: "48vh" }} data-record-time="1.8" data-record-label="Ride · slow start" />
      <div className="absolute left-0 h-px w-px" style={{ top: "262.4vh" }} data-record-time="2.4" data-record-label="Ride · full throttle" />
      <div className="absolute bottom-0 left-0 h-px w-px" data-record-time="1.8" data-record-align="bottom" data-record-label="Ride · arrive" />
    </section>
  );
}
