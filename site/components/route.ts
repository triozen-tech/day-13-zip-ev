// The ride's route (Indiranagar → MG Road → Koramangala) as a polyline in a 320×220 map box.
// Pure maths so the marker, stops and the drawn length share one source (Round 2 scrubs `pointAt`).

export const ROUTE: [number, number][] = [
  [292, 28], [252, 34], [226, 52], [214, 84], [188, 98], [150, 100], [128, 118], [118, 146],
  [92, 158], [70, 176], [52, 196], [34, 202],
];

const segs = ROUTE.slice(1).map((p, i) => {
  const a = ROUTE[i];
  return Math.hypot(p[0] - a[0], p[1] - a[1]);
});
export const ROUTE_LEN = segs.reduce((s, l) => s + l, 0);

export const routePath = "M" + ROUTE.map((p) => p.join(" ")).join(" L");

/** Point and heading (degrees) at fraction t (0..1) of the route length. */
export function pointAt(t: number): { x: number; y: number; angle: number } {
  let d = Math.max(0, Math.min(1, t)) * ROUTE_LEN;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const a = ROUTE[i];
      const b = ROUTE[i + 1];
      const k = segs[i] ? Math.min(1, d / segs[i]) : 0;
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI };
    }
    d -= segs[i];
  }
  const e = ROUTE[ROUTE.length - 1];
  return { x: e[0], y: e[1], angle: 0 };
}

// Faint city streets behind the route (static decoration)
export const STREETS: string[] = [
  "M0 60 L320 40", "M0 120 L320 104", "M0 178 L320 166", "M40 0 L70 220", "M140 0 L160 220", "M240 0 L262 220",
  "M0 30 L120 0", "M200 220 L320 140",
];
