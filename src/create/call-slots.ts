// Studio call availability in Toronto. Weekday business hours only.
export const CALL_TZ = "America/Toronto";
export const SLOT_MINUTES = 20;
export const MIN_NOTICE_HOURS = 24;
export const MAX_DAYS_OUT = 30;
const BUSINESS: [string, string][] = [["09:30", "17:00"]];
export const AVAILABILITY: Record<number, [string, string][]> = { 1: BUSINESS, 2: BUSINESS, 3: BUSINESS, 4: BUSINESS, 5: BUSINESS };

function offsetMin(d: Date) {
  const p: Record<string, string> = {};
  new Intl.DateTimeFormat("en-US", { timeZone: CALL_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
    .formatToParts(d).forEach((x) => { if (x.type !== "literal") p[x.type] = x.value; });
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - d.getTime()) / 60000;
}
export function etToUtc(y: number, m: number, d: number, h: number, min: number) {
  const guess = new Date(Date.UTC(y, m - 1, d, h, min));
  let utc = new Date(guess.getTime() - offsetMin(guess) * 60000);
  const off2 = offsetMin(utc);
  utc = new Date(guess.getTime() - off2 * 60000);
  return utc;
}
export const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: CALL_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const dow = (key: string) => new Date(key + "T12:00:00Z").getUTCDay();

/** Easter Sunday, then Good Friday is two days earlier. */
function easterSunday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

function nthWeekday(year: number, month: number, weekday: number, n: number) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const day = 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  return day;
}

function mondayBefore(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const shift = (date.getUTCDay() + 6) % 7 || 7;
  date.setUTCDate(date.getUTCDate() - shift);
  return date.getUTCDate();
}

/** Ontario statutory holidays. These days stay closed. */
export function isHoliday(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const easter = easterSunday(y);
  const goodFriday = new Date(Date.UTC(y, easter.month - 1, easter.day - 2));
  const stamps = new Set([
    `${y}-01-01`,
    `${y}-02-${String(nthWeekday(y, 2, 1, 3)).padStart(2, "0")}`,
    `${goodFriday.getUTCFullYear()}-${String(goodFriday.getUTCMonth() + 1).padStart(2, "0")}-${String(goodFriday.getUTCDate()).padStart(2, "0")}`,
    `${y}-05-${String(mondayBefore(y, 5, 25)).padStart(2, "0")}`,
    `${y}-07-01`,
    `${y}-08-${String(nthWeekday(y, 8, 1, 1)).padStart(2, "0")}`,
    `${y}-09-${String(nthWeekday(y, 9, 1, 1)).padStart(2, "0")}`,
    `${y}-10-${String(nthWeekday(y, 10, 1, 2)).padStart(2, "0")}`,
    `${y}-12-25`,
    `${y}-12-26`,
  ]);
  return stamps.has(key);
}

/** Upcoming bookable days as YYYY-MM-DD keys (Toronto). */
export function callDays(now = new Date()) {
  const out: string[] = [];
  for (let i = 0; i <= MAX_DAYS_OUT; i++) {
    const k = dayKey(new Date(now.getTime() + i * 86400000));
    if (!out.includes(k) && slotsForDay(k, [], now).length) out.push(k);
  }
  return out;
}

/** Free 20-minute slot starts for a Toronto day, excluding busy starts, holidays, and anything under 24h notice. */
export function slotsForDay(key: string, busy: string[], now = new Date()) {
  if (isHoliday(key)) return [];
  const [y, m, d] = key.split("-").map(Number);
  const min = now.getTime() + MIN_NOTICE_HOURS * 3600000;
  const taken = new Set(busy.map((b) => new Date(b).getTime()));
  const slots: Date[] = [];
  // New Year's Eve keeps the morning only. Evening times stay closed.
  const closeAt = key.endsWith("-12-31") ? 12 * 60 : null;
  for (const [s, e] of AVAILABILITY[dow(key)] || []) {
    const [sh, sm] = s.split(":").map(Number), [eh, em] = e.split(":").map(Number);
    const end = closeAt == null ? eh * 60 + em : Math.min(eh * 60 + em, closeAt);
    for (let t = sh * 60 + sm; t + SLOT_MINUTES <= end; t += SLOT_MINUTES) {
      const u = etToUtc(y, m, d, Math.floor(t / 60), t % 60);
      if (u.getTime() >= min && !taken.has(u.getTime())) slots.push(u);
    }
  }
  return slots;
}

export const canPayWithCredits = (balance: number, cost: number) => balance >= cost && cost > 0;
export const fmtSlot = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: CALL_TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(d);
export const fmtTime = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: CALL_TZ, hour: "numeric", minute: "2-digit" }).format(d);
export const fmtDay = (k: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(k + "T12:00:00Z"));
