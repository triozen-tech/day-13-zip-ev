import type { SiteMeta, Theme } from "@/lib/site";

// Zip EV · night grid: graphite + signal cyan, sodium amber only as light (see site/DESIGN.md).

export const meta: SiteMeta = {
  name: "Zip EV",
  title: "Zip EV · Ride through the city with your trackpad",
  description: "Zip One electric scooter: 151 km true range, 0–40 in 3.1 s, from ₹1,19,999. Concept website by Triozen Tech.",
  loaderText: "ZIP EV",
  loader: false, // the site has its own I14 outline loader (site/components/ZipLoader.tsx)
  cursor: true,
  record: { duration: 36 },
};

export const theme: Theme = {
  bg: "#0B0D10",
  surface: "#14181D",
  text: "#E8EDF0",
  muted: "#8C98A3",
  accent: "#00E5FF",
  accentText: "#041014",
  line: "#232A31",
  fontDisplay: "'Michroma', sans-serif",
  fontBody: "'Sora Variable', sans-serif",
  radius: 0,
  uppercaseHeadings: true,
};
