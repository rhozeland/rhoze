// Content day catalog, pricing, and open slots. The server recomputes the price on submit.

export const CONTENT_DAY_TZ = "America/Toronto";
export const TORONTO_PIN = { lat: 43.6532, lng: -79.3832 };

export type Spot = {
  id: string;
  slug: string;
  name: string;
  neighbourhood: string;
  address: string;
  address_placeholder: boolean;
  vibe: string;
  lat: number | null;
  lng: number | null;
  pin_approximate: boolean;
  room_rate_cents: number | null;
  rate_placeholder: boolean;
  photos: string[];
  photos_placeholder: boolean;
  hours_note?: string;
  source_note?: string;
  active: boolean;
};

export type Creator = {
  id: string;
  slug: string;
  name: string;
  role: "video" | "audio" | "both";
  bio: string;
  rate_cents: number;
  rate_placeholder: boolean;
  photo_url: string | null;
  instagram?: string;
  active: boolean;
};

export type Pack = {
  id: string;
  slug: string;
  name: string;
  hours: number;
  price_cents: number;
  price_placeholder: boolean;
  room_included: boolean;
  deliverables: string[];
  blurb: string;
  active: boolean;
};

export type Extra = {
  id: string;
  slug: string;
  name: string;
  blurb: string;
  price_cents: number;
  later_price_cents?: number | null;
  min_qty?: number;
  percent?: number | null;
  pricing?: "flat" | "reel" | "hourly" | "percent" | "included";
  price_placeholder: boolean;
  adds_audio: boolean;
  active: boolean;
};

export type ExtraChoice = { id: string; qty: number };

export type Hours = {
  owner_kind: "spot" | "creator";
  owner_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  example: boolean;
};

export type PriceLine = { label: string; cents: number; placeholder?: boolean; included?: boolean };

export type PriceQuote = {
  lines: PriceLine[];
  subtotal_cents: number;
  hst_cents: number;
  hst_percent: number;
  total_cents: number;
  deposit_cents: number;
  hours: number;
  note: string;
};

export type Catalog = {
  spots: Spot[];
  creators: Creator[];
  packages: Pack[];
  extras: Extra[];
  hours: Hours[];
  deposit_percent: number;
  hst_percent: number;
  deposit_note: string;
  source: "live" | "starter";
};

export const STARTER_CATALOG: Catalog = {
  source: "starter",
  deposit_percent: 50,
  hst_percent: 13,
  deposit_note: "50% deposit holds the date. The balance is due before edited files are delivered. Prices are CAD before 13% HST.",
  spots: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "3xsr",
      name: "3XSR",
      neighbourhood: "Richmond Hill",
      address: "10330 Yonge St, Unit 1, Richmond Hill, ON",
      address_placeholder: false,
      vibe: "Recording studio on Yonge Street. Savage Sound Studio Recordz.",
      lat: 43.8791813,
      lng: -79.4393057,
      pin_approximate: false,
      room_rate_cents: 4000,
      rate_placeholder: false,
      photos: ["/book/3xsr-control.webp", "/book/3xsr-booth.webp", "/book/3xsr-lounge.webp"],
      photos_placeholder: false,
      hours_note: "Monday to Friday 10 AM to 8 PM. Saturday 11 AM to 6 PM. Sunday closed. Source: 3xsr.ca.",
      source_note: "Address, hours, and @3xsr_studio from 3xsr.ca. Photos from that gallery. Studio room is a Rhozeland add-on at $40/hr.",
      active: true,
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      slug: "networth",
      name: "NETWRTH",
      neighbourhood: "New Toronto, Etobicoke",
      address: "300 New Toronto Street, Toronto, ON",
      address_placeholder: false,
      vibe: "Creative studio with recording rooms, a live room, and a lounge.",
      lat: 43.60469,
      lng: -79.51731,
      pin_approximate: false,
      room_rate_cents: 4000,
      rate_placeholder: false,
      photos: ["/book/netwrth-studio-a.webp", "/book/netwrth-live.webp", "/book/netwrth-lounge.webp"],
      photos_placeholder: false,
      hours_note: "Hours are not posted on the site or @netwrth.wrld. Example weekday hours stay editable.",
      source_note: "Address and room photos from https://www.netwrthstudio.com/. That site links Instagram @netwrth.wrld, confirmed on the public profile embed. Studio room is a Rhozeland add-on at $40/hr.",
      active: true,
    },
  ],
  creators: [
    {
      id: "33333333-3333-4333-8333-333333333333",
      slug: "michael-le",
      name: "Michael Lé",
      role: "video",
      bio: "Founder of Rhozeland. Shoots the content session. More creators can be added here later.",
      rate_cents: 0,
      rate_placeholder: false,
      photo_url: "/images/team-michael.webp",
      instagram: "@indolestic",
      active: true,
    },
  ],
  packages: [
    { id: "44444444-4444-4444-8444-444444444441", slug: "starter", name: "Entry", hours: 2, price_cents: 15000, price_placeholder: false, room_included: false, deliverables: ["About 2 hours", "Photos, short clips and audio", "Raw files"], blurb: "About 2 hours. $150 CAD before HST.", active: true },
    { id: "44444444-4444-4444-8444-444444444442", slug: "half-day", name: "Half day", hours: 4, price_cents: 35000, price_placeholder: false, room_included: false, deliverables: ["About 4 hours", "Photos, short clips and audio", "Raw files"], blurb: "About 4 hours. $350 CAD before HST.", active: true },
    { id: "44444444-4444-4444-8444-444444444443", slug: "full-day", name: "Full day", hours: 8, price_cents: 65000, price_placeholder: false, room_included: false, deliverables: ["About 8 hours", "Photos, short clips and audio", "Raw files"], blurb: "About 8 hours. $650 CAD before HST.", active: true },
  ],
  extras: [
    { id: "55555555-5555-4555-8555-555555555551", slug: "edited-reel", name: "Edited reel", blurb: "$75 each. From the 4th reel onward, $60 each.", price_cents: 7500, later_price_cents: 6000, min_qty: 1, pricing: "reel", price_placeholder: false, adds_audio: false, active: true },
    { id: "55555555-5555-4555-8555-555555555554", slug: "audio-specialist", name: "Audio specialist or recording", blurb: "$75 per hour, 2-hour minimum.", price_cents: 7500, min_qty: 2, pricing: "hourly", price_placeholder: false, adds_audio: true, active: true },
    { id: "55555555-5555-4555-8555-555555555555", slug: "rush", name: "Rush delivery within 48h", blurb: "+25% of the subtotal.", price_cents: 0, percent: 25, pricing: "percent", price_placeholder: false, adds_audio: false, active: true },
    { id: "55555555-5555-4555-8555-555555555556", slug: "raw-footage", name: "Raw footage", blurb: "Included.", price_cents: 0, pricing: "included", price_placeholder: false, adds_audio: false, active: true },
  ],
  hours: weekdayHours(),
};

function weekdayHours(): Hours[] {
  const rows: Hours[] = [];
  for (let weekday = 1; weekday <= 5; weekday++) {
    rows.push({ owner_kind: "creator", owner_id: "33333333-3333-4333-8333-333333333333", weekday, start_time: "10:00", end_time: "18:00", example: true });
    rows.push({ owner_kind: "spot", owner_id: "11111111-1111-4111-8111-111111111111", weekday, start_time: "10:00", end_time: "20:00", example: false });
    rows.push({ owner_kind: "spot", owner_id: "22222222-2222-4222-8222-222222222222", weekday, start_time: "10:00", end_time: "18:00", example: true });
  }
  rows.push({ owner_kind: "spot", owner_id: "11111111-1111-4111-8111-111111111111", weekday: 6, start_time: "11:00", end_time: "18:00", example: false });
  return rows;
}

export function cad(cents: number) {
  return (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: cents % 100 ? 2 : 0 });
}

export const PRICE_NOTE = "Final price can vary with extra locations, talent, heavy editing, commercial usage rights, and weekend or evening slots. Rhozeland confirms the final price at approval.";

export function quotePrice(
  catalog: Catalog,
  packageId: string,
  spotId: string | null,
  creatorId: string,
  choices: ExtraChoice[],
  roomHours?: number,
): PriceQuote | null {
  const pack = catalog.packages.find((row) => row.id === packageId && row.active);
  const spot = spotId ? catalog.spots.find((row) => row.id === spotId && row.active) : null;
  const creator = catalog.creators.find((row) => row.id === creatorId && row.active);
  if (!pack || !creator || (spotId && !spot)) return null;
  const lines: PriceLine[] = [{ label: pack.name, cents: pack.price_cents, placeholder: pack.price_placeholder }];
  let note = pack.price_placeholder ? "Some prices are examples to confirm." : "";
  if (!spot) {
    lines.push({ label: "No studio — on location / your space", cents: 0, included: true });
  } else {
    const hours = Math.max(1, Math.round(roomHours ?? pack.hours));
    const rate = spot.room_rate_cents ?? 4000;
    const room = hours * rate;
    lines.push({
      label: `Studio room at ${spot.name} · ${hours} hrs · $${room / 100}`,
      cents: room,
      placeholder: spot.rate_placeholder,
    });
    if (spot.rate_placeholder) note = "Some prices are examples to confirm.";
  }
  if (creator.rate_cents > 0) {
    lines.push({ label: creator.name, cents: creator.rate_cents, placeholder: creator.rate_placeholder });
    if (creator.rate_placeholder) note = "Some prices are examples to confirm.";
  } else {
    lines.push({ label: creator.name, cents: 0, included: true });
  }
  lines.push({ label: "Raw footage", cents: 0, included: true });
  for (const choice of choices) {
    const extra = catalog.extras.find((row) => row.id === choice.id && row.active);
    if (!extra || extra.pricing === "included" || extra.pricing === "percent") continue;
    const qty = Math.max(extra.min_qty || 1, choice.qty || extra.min_qty || 1);
    let cents = extra.price_cents;
    let label = extra.name;
    if (extra.pricing === "reel") {
      cents = Math.min(qty, 3) * extra.price_cents + Math.max(qty - 3, 0) * (extra.later_price_cents ?? extra.price_cents);
      label = `${extra.name} × ${qty}`;
    } else if (extra.pricing === "hourly") {
      cents = qty * extra.price_cents;
      label = `${extra.name} × ${qty}h`;
    }
    lines.push({ label, cents, placeholder: extra.price_placeholder });
  }
  let subtotal = lines.reduce((sum, line) => sum + line.cents, 0);
  for (const choice of choices) {
    const extra = catalog.extras.find((row) => row.id === choice.id && row.active && row.pricing === "percent");
    if (!extra) continue;
    const cents = Math.round(subtotal * (extra.percent || 0) / 100);
    lines.push({ label: extra.name, cents });
    subtotal += cents;
  }
  const hst = Math.round(subtotal * catalog.hst_percent / 100);
  const total = subtotal + hst;
  const deposit = Math.max(100, Math.round(total * catalog.deposit_percent / 100));
  return { lines, subtotal_cents: subtotal, hst_cents: hst, hst_percent: catalog.hst_percent, total_cents: total, deposit_cents: deposit, hours: pack.hours, note: note || PRICE_NOTE };
}

function torontoParts(date: Date) {
  const parts: Record<string, string> = {};
  new Intl.DateTimeFormat("en-US", {
    timeZone: CONTENT_DAY_TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, weekday: "short",
  }).formatToParts(date).forEach((part) => { if (part.type !== "literal") parts[part.type] = part.value; });
  return parts;
}

function offsetMin(date: Date) {
  const p = torontoParts(date);
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - date.getTime()) / 60000;
}

export function torontoToUtc(year: number, month: number, day: number, hour: number, minute: number) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  let utc = new Date(guess.getTime() - offsetMin(guess) * 60000);
  utc = new Date(guess.getTime() - offsetMin(utc) * 60000);
  return utc;
}

export function dayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CONTENT_DAY_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function parseClock(value: string) {
  const [h, m] = value.split(":").map((n) => Number(n));
  return { h: h || 0, m: m || 0 };
}

function weekdayOf(key: string) {
  return new Date(`${key}T12:00:00Z`).getUTCDay();
}

export function upcomingDays(count = 21, from = new Date()) {
  const days: string[] = [];
  const start = new Date(from.getTime());
  for (let i = 1; i <= count + 8 && days.length < count; i++) {
    const next = new Date(start.getTime() + i * 86400000);
    days.push(dayKey(next));
  }
  return days;
}

export type BusySlot = { spot_id: string | null; creator_id: string; slot_start: string; slot_end: string };

export function openSlots(opts: {
  catalog: Catalog;
  spotId: string;
  creatorId: string;
  hours: number;
  day: string;
  busy?: BusySlot[];
  now?: Date;
}) {
  const weekday = weekdayOf(opts.day);
  const onLocation = !opts.spotId;
  const spotHours = onLocation
    ? [{ start_time: "10:00", end_time: "18:00" }]
    : opts.catalog.hours.filter((row) => row.owner_kind === "spot" && row.owner_id === opts.spotId && row.weekday === weekday);
  const creatorHours = opts.catalog.hours.filter((row) => row.owner_kind === "creator" && row.owner_id === opts.creatorId && row.weekday === weekday);
  if (!spotHours.length || !creatorHours.length) return [] as Date[];
  const [year, month, day] = opts.day.split("-").map(Number);
  const slots: Date[] = [];
  const now = opts.now || new Date();
  const minStart = now.getTime() + 12 * 3600000;
  for (const spot of spotHours) {
    for (const creator of creatorHours) {
      const startClock = Math.max(minutes(spot.start_time), minutes(creator.start_time));
      const endClock = Math.min(minutes(spot.end_time), minutes(creator.end_time));
      for (let t = startClock; t + opts.hours * 60 <= endClock; t += 60) {
        const start = torontoToUtc(year, month, day, Math.floor(t / 60), t % 60);
        const end = new Date(start.getTime() + opts.hours * 3600000);
        if (start.getTime() < minStart) continue;
        const taken = (opts.busy || []).some((row) => {
          if (!onLocation && row.spot_id !== opts.spotId && row.creator_id !== opts.creatorId) return false;
          if (onLocation && row.creator_id !== opts.creatorId) return false;
          return new Date(row.slot_start).getTime() < end.getTime() && new Date(row.slot_end).getTime() > start.getTime();
        });
        if (!taken) slots.push(start);
      }
    }
  }
  return slots;
}

function minutes(value: string) {
  const clock = parseClock(value);
  return clock.h * 60 + clock.m;
}

export function formatSlot(date: Date) {
  return date.toLocaleString("en-CA", { timeZone: CONTENT_DAY_TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function firstOpenDay(opts: {
  catalog: Catalog;
  spotId: string;
  creatorId: string;
  hours: number;
  days?: string[];
  now?: Date;
}) {
  const days = opts.days || upcomingDays();
  return days.find((day) => openSlots({ ...opts, day }).length > 0) || days[0] || "";
}

export function formatDayLabel(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return torontoToUtc(year, month, day, 12, 0).toLocaleDateString("en-CA", { timeZone: CONTENT_DAY_TZ, weekday: "short", month: "short", day: "numeric" });
}

export function formatTime(date: Date) {
  return date.toLocaleTimeString("en-CA", { timeZone: CONTENT_DAY_TZ, hour: "numeric", minute: "2-digit" });
}

export const DEMO_KEY = "rz-content-day-demo";

export type DemoBooking = {
  id: string;
  release_id: string;
  spot_id: string | null;
  creator_id: string;
  package_id: string;
  extra_ids: string[];
  slot_start: string;
  slot_end: string;
  hours: number;
  price_cents: number;
  deposit_cents: number;
  breakdown: PriceLine[];
  price_note: string;
  status: "requested" | "deposit_due" | "confirmed" | "declined";
  client_name: string;
  client_email: string;
  notes: string;
  decline_note: string;
  prep: { id: string; label: string; done: boolean }[];
  reference_links: string[];
  spot_name: string;
  creator_name: string;
  package_name: string;
};

export function readDemoBooking(): DemoBooking | null {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    return raw ? JSON.parse(raw) as DemoBooking : null;
  } catch {
    return null;
  }
}

export function writeDemoBooking(row: DemoBooking) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(row));
}

export function defaultPrep() {
  return [
    { id: "time", label: "Confirm the shoot time still works", done: false },
    { id: "refs", label: "Upload references and moodboard links", done: false },
    { id: "shots", label: "List the shots you need", done: false },
    { id: "look", label: "Plan outfits, props, and arrival", done: false },
  ];
}
