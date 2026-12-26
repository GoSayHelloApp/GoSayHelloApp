import type { Coords, ExternalEvent } from "../../services/home/homeApi";

/** Walk minutes, same maths as iOS: Int(distance * 20). */
export const walkMinutes = (distance?: number) => Math.trunc((distance ?? 0) * 20);

/** Orange proximity label (iOS). */
export function proximityLabel(minutes: number): string {
  if (minutes <= 2) return "IRL";
  if (minutes <= 5) return "Very close by";
  if (minutes <= 20) return "Nearby";
  if (minutes <= 60) return "In your area";
  if (minutes < 300) return "Farther away";
  return "";
}

export const truthy = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

/* ------------------------------------------------------------------- dates */

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("en-US", o);
const valid = (d: Date | null): d is Date => !!d && !isNaN(d.getTime());

/** Our events: local date + time; UTC-stored ones have an address that ends with ".". */
export function eventDate(date?: string, time?: string, address?: string): Date | null {
  if (!date) return null;
  const d = date.slice(0, 10).split("-").map(Number);
  const t = (time || "00:00:00").split(":").map(Number);
  if (d.length !== 3 || d.some(isNaN)) return null;
  const parts = [d[0], d[1] - 1, d[2], t[0] || 0, t[1] || 0, t[2] || 0] as const;
  const out = address?.endsWith(".") ? new Date(Date.UTC(...parts)) : new Date(...parts);
  return valid(out) ? out : null;
}

export const timeLabel = (d: Date) => fmt(d, { hour: "numeric", minute: "2-digit" });
/** "Sat, Dec 12 · 7:00 PM" */
export const cardDate = (d: Date | null) =>
  d ? `${fmt(d, { weekday: "short", month: "short", day: "numeric" })} · ${timeLabel(d)}` : "";
/** "Dec. 12 - Dec. 13 · 7:00 PM to 9:00 PM" */
export function rangeDate(s: Date | null, e: Date | null): string {
  if (!s) return "";
  const day = (d: Date) => `${fmt(d, { month: "short" })}. ${pad(d.getDate())}`;
  return e ? `${day(s)} - ${day(e)} · ${timeLabel(s)} to ${timeLabel(e)}` : `${day(s)} · ${timeLabel(s)}`;
}

/** External events are shown in the event's own timezone: "Dec 31, 9:00 PM EST". */
export function externalDate(iso?: string, timezone?: string): string {
  const d = iso ? new Date(iso) : null;
  if (!valid(d)) return "";
  const o: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  };
  try {
    return fmt(d, { ...o, timeZone: timezone || "UTC" });
  } catch {
    return fmt(d, { ...o, timeZone: "UTC" });
  }
}

/** "5m ago"; the server sends UTC */
export function timeAgo(utc?: string): string {
  if (!utc) return "";
  const iso = utc.trim().replace(" ", "T");
  const d = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(iso) ? iso : `${iso}Z`);
  if (!valid(d)) return utc;
  const m = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  if (m < 10080) return `${Math.floor(m / 1440)}d ago`;
  return fmt(d, { month: "short", day: "numeric", year: "numeric" });
}

/** "Dec 12" / "Dec 12 – 13" / "Dec 30 – Jan 2" */
export function dateRangeLabel(start: string, end: string): string {
  const s = eventDate(start);
  const e = eventDate(end);
  if (!s || !e) return start;
  const md = (d: Date) => fmt(d, { month: "short", day: "numeric" });
  if (start === end) return md(s);
  return `${md(s)} – ${s.getMonth() === e.getMonth() ? e.getDate() : md(e)}`;
}

/** "1630 Metropolitan Pkwy SW, Atlanta, GA 30310, USA" → "1630 Metropolitan Pkwy SW, Atlanta" */
export const shortPlace = (address?: string) =>
  (address ?? "")
    .replace(/^[\s.]+|[\s.]+$/g, "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");

/* ------------------------------------------------------------------ cities */

export interface City extends Coords {
  short: string;
  name: string;
}
const city = (short: string, name: string, latitude: number, longitude: number): City => ({
  short,
  name,
  latitude,
  longitude,
});
export const CITIES: City[] = [
  city("Atlanta", "Atlanta", 33.749, -84.388),
  city("Houston", "Houston", 29.76, -95.37),
  city("dc", "Washington, D.C.", 38.907, -77.037),
  city("Chicago", "Chicago", 41.878, -87.63),
  city("Dallas", "Dallas", 32.777, -96.797),
  city("Austin", "Austin", 30.267, -97.743),
  city("nyc", "New York City", 40.713, -74.006),
  city("la", "Los Angeles", 34.052, -118.244),
  city("Minneapolis", "Minneapolis", 44.978, -93.265),
  city("Seattle", "Seattle", 47.606, -122.332),
  city("Miami", "Miami", 25.762, -80.192),
  city("Las Vegas", "Las Vegas", 36.169, -115.14),
  city("Detroit", "Detroit", 42.331, -83.046),
  city("Cincinnati", "Cincinnati", 39.103, -84.512),
  city("Philadelphia", "Philadelphia", 39.953, -75.165),
  city("Boston", "Boston", 42.36, -71.059),
];
export const findCity = (short?: string | null) =>
  short ? CITIES.find((c) => c.short.toLowerCase() === short.toLowerCase()) : undefined;

export function milesBetween(a: Coords, b: Coords): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * r) / 2) ** 2 +
    Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.sin(((b.longitude - a.longitude) * r) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** External events within 150 miles (no coordinates → their city's centre). */
export function nearbyExternal(events: ExternalEvent[], me: Coords, detectedCity?: string | null): ExternalEvent[] {
  const centre = findCity(detectedCity);
  return events.filter((e) => {
    const latitude = e.coordinates?.latitude ?? centre?.latitude;
    const longitude = e.coordinates?.longitude ?? centre?.longitude;
    return latitude != null && longitude != null && milesBetween(me, { latitude, longitude }) <= 150;
  });
}

/* --------------------------------------------------------- recent searches */

export interface Recent {
  kind: "name" | "interest" | "ai";
  label: string;
}
export type RecentStore = "nearby_search_recents_v1" | "events_search_recents_v1";

export const recents = {
  all(store: RecentStore): Recent[] {
    try {
      const v = JSON.parse(localStorage.getItem(store) || "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  },
  save(store: RecentStore, list: Recent[]) {
    try {
      localStorage.setItem(store, JSON.stringify(list));
    } catch {
      /* storage full or off */
    }
  },
  add(store: RecentStore, kind: Recent["kind"], label: string) {
    const l = label.trim();
    if (!l) return;
    const rest = recents.all(store).filter((r) => !(r.kind === kind && r.label.toLowerCase() === l.toLowerCase()));
    recents.save(store, [{ kind, label: l }, ...rest].slice(0, 4));
  },
  remove(store: RecentStore, r: Recent) {
    recents.save(
      store,
      recents.all(store).filter((x) => !(x.kind === r.kind && x.label === r.label))
    );
  },
};

/* ---------------------------------------------------------------- calendar */

export interface CalendarItem {
  title: string;
  start: Date;
  end: Date;
  location?: string;
  notes?: string;
  url?: string;
}
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

export const googleCalendarUrl = (c: CalendarItem) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: c.title,
    dates: `${stamp(c.start)}/${stamp(c.end)}`,
    location: c.location ?? "",
    details: [c.notes?.slice(0, 800), c.url].filter(Boolean).join("\n\n"),
  })}`;

export function downloadIcs(c: CalendarItem) {
  const esc = (s = "") => s.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GoSayHELLO//Web//EN",
    "BEGIN:VEVENT",
    `UID:${stamp(c.start)}-${encodeURIComponent(c.title).slice(0, 40)}@gosayhelloapp.com`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(c.start)}`,
    `DTEND:${stamp(c.end)}`,
    `SUMMARY:${esc(c.title)}`,
    `LOCATION:${esc(c.location)}`,
    `DESCRIPTION:${esc([c.notes, c.url].filter(Boolean).join("\n\n"))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = href;
  a.download = "event.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
