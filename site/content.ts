// All text + data for Zip EV (fictional brand). Sample specs and prices, concept site.

export const nav = {
  wordmark: "ZIP EV",
  command: "Jump to… range, colours, shop",
  commandKey: "⌘K",
  chapters: ["Ride", "Range", "Tech", "Colours", "Shop", "Test ride"],
  testRide: "Test ride",
  bag: "Bag",
};

export const hero = {
  lines: ["Ride through", "the city with", "your trackpad."],
  film: { mp4: "/videos/zip-ev-hero.mp4", webm: "/videos/zip-ev-hero.webm", poster: "/images/zip-ev/hero-poster.webp" },
  bar: [
    { label: "Model", value: "Zip One" },
    { label: "True range", value: "151 km" },
    { label: "0–40 km/h", value: "3.1 s" },
    { label: "From", value: "₹1,19,999" },
  ],
  cta: "Book a test ride",
  rideFirst: "/images/zip-ev/ride-poster.webp",
};

export const ride = {
  title: ["Your scroll", "is the throttle."],
  caption: "Scroll to ride from Indiranagar to Koramangala.",
  film: { mp4: "/videos/zip-ev-ride.mp4", webm: "/videos/zip-ev-ride.webm", poster: "/images/zip-ev/ride-poster.webp", end: "/images/zip-ev/ride-end.webp" },
  from: "Indiranagar",
  via: "MG Road",
  to: "Koramangala",
  distance: 11.8,
  speedStatic: 42,
  batteryStart: 100,
  batteryEnd: 92,
  stops: [
    { name: "Coffee", km: 2.1, at: 0.18 },
    { name: "Office", km: 6.4, at: 0.54 },
    { name: "Home", km: 11.8, at: 1 },
  ],
};

export const specs = {
  title: ["One charge.", "A whole week."],
  side: "/images/zip-ev/side-graphite.webp",
  items: [
    { value: 151, unit: "km", label: "True range", rows: [["City", "151 km"], ["Eco", "172 km"], ["Sport", "118 km"]] },
    { value: 85, unit: "km/h", label: "Top speed", rows: [["0–40", "3.1 s"], ["0–60", "6.4 s"], ["Motor", "6.4 kW"]] },
    { value: 52, unit: "min", label: "0–80 % charge", rows: [["Fast", "52 min"], ["Home", "4 h 30"], ["Swap", "90 s"]] },
  ],
};

export const features = {
  words: ["Sees", "Brakes", "Swaps"],
  tabs: [
    {
      word: "Sees",
      rest: "the corner first.",
      name: "Corner light",
      body: "A second beam turns into the bend before you do. 2,400-lumen LED headlight, always on.",
      image: "/images/zip-ev/headlight.webp",
      pos: "70% 50%",
    },
    {
      word: "Brakes",
      rest: "that charge.",
      name: "Regen braking",
      body: "Every stop sends energy back into the battery. Up to 12 % more range in city traffic.",
      image: "/images/zip-ev/wheel.webp",
      pos: "62% 55%",
    },
    {
      word: "Swaps",
      rest: "in 90 seconds.",
      name: "Battery swap",
      body: "Lift the floor, slide the pack out, ride on. 340 swap stations across Bengaluru.",
      image: "/images/zip-ev/b4-closed.webp",
      open: "/images/zip-ev/b4-open.webp",
      pos: "40% 50%",
    },
  ],
};

export const street = {
  title: ["Day shift.", "Night shift."],
  day: "/images/zip-ev/street-day.webp",
  night: "/images/zip-ev/street-night.webp",
  notes: [
    { title: "2,400-lumen LED headlight", body: "The auto headlamp switches on at dusk, so the V outline is the first thing traffic sees." },
    { title: "Hazards on hard braking", body: "Stop fast and the cyan body lines pulse to warn the cars behind you." },
  ],
};

export const colours = {
  title: ["Four colours.", "One price."],
  price: "₹1,19,999",
  note: "Same price for every colour · ex-showroom Bengaluru",
  items: [
    { name: "Graphite", swatch: "#4C5157", image: "/images/zip-ev/colour-graphite.webp" },
    { name: "Chalk", swatch: "#E6E4DE", image: "/images/zip-ev/colour-chalk.webp" },
    { name: "Glacier", swatch: "#B9C9CD", image: "/images/zip-ev/colour-glacier.webp" },
    { name: "Midnight", swatch: "#14161B", image: "/images/zip-ev/colour-midnight.webp" },
  ],
};

export const reviews = {
  rail: "Rider notes · 4.8 ★ · 12,400 rides",
  items: [
    { quote: "I ride to Koramangala and back all week. I charge it on Sunday.", name: "Ananya R.", area: "Indiranagar" },
    { quote: "The corner light is what I'd miss most. Night rides feel calm.", name: "Karthik S.", area: "HSR Layout" },
    { quote: "Swapped the battery in under two minutes, right next to work.", name: "Meera P.", area: "Whitefield" },
  ],
};

export const shop = {
  title: "Pick your Zip.",
  emiNote: "EMI on 36 months · sample prices, ex-showroom",
  add: "Add to bag",
  models: [
    {
      name: "Zip City",
      trim: "Midnight",
      price: "₹89,999",
      emi: "₹2,199/mo",
      image: "/images/zip-ev/shop-city.webp",
      rows: [["Range", "102 km"], ["Top speed", "70 km/h"], ["0–80 %", "48 min"], ["Battery", "2.9 kWh"], ["Wheels", "Gloss black"]],
    },
    {
      name: "Zip One",
      trim: "Graphite",
      price: "₹1,19,999",
      emi: "₹2,999/mo",
      image: "/images/zip-ev/shop-one.webp",
      rows: [["Range", "151 km"], ["Top speed", "85 km/h"], ["0–80 %", "52 min"], ["Battery", "3.7 kWh"], ["Wheels", "Gloss black"]],
      featured: true,
    },
    {
      name: "Zip Pro",
      trim: "Glacier",
      price: "₹1,44,999",
      emi: "₹3,599/mo",
      image: "/images/zip-ev/shop-pro.webp",
      rows: [["Range", "190 km"], ["Top speed", "95 km/h"], ["0–80 %", "55 min"], ["Battery", "4.6 kWh"], ["Wheels", "Machined edge"]],
    },
  ],
};

export const testRide = {
  title: ["We bring the test ride", "to your door."],
  meta: ["Free", "30 minutes", "At your door"],
  body: "Pick a slot, we ride a Zip One to your street. No showroom, no paperwork.",
  cta: "Book a test ride",
  areas: ["Indiranagar", "Koramangala", "HSR Layout", "Whitefield", "Jayanagar", "Hebbal", "MG Road", "Malleshwaram"],
};

export const footer = {
  led: "CHARGED AND READY · ZIP EV · 151 KM ON ONE CHARGE · ",
  columns: [
    { title: "Ride", links: ["Zip City", "Zip One", "Zip Pro", "Accessories"] },
    { title: "Own", links: ["Test ride", "EMI plans", "Swap stations", "Service"] },
    { title: "Zip", links: ["About", "Careers", "Press", "Contact"] },
  ],
  socials: ["Instagram", "YouTube", "X"],
  credit: "Concept website by Triozen Tech",
  legal: "Zip EV is a fictional brand. Sample specs and prices.",
};
