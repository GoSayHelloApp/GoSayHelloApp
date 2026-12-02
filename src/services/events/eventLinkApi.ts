import { useEffect, useState } from "react";

/**
 * Organizer's per-event settings kept in the Python API (same as the iOS and Android apps):
 *  • custom link — "thc27" makes https://thc27.gosayhello.app open the event
 *  • hide ticket count — guests don't see how many tickets there are or are left on Get Tickets
 *
 * GET /eventlink/settings?event_ids=1,2 is public. Settings are always asked for again (never cached
 * across page loads) so a renamed or removed link, or a switched setting, shows straight away.
 */
const PYTHON_API_BASE = (process.env.REACT_APP_PYTHON_API_BASE_URL || "https://pythonapi.gosayhelloapp.com/").replace(
  /\/?$/,
  "/"
);

export interface EventLinkSettings {
  event_id: number;
  custom_link: string | null;
  custom_link_url: string | null;
  hide_ticket_count: boolean;
}

const known = new Map<number, EventLinkSettings>();

export async function fetchEventLinkSettings(eventId: number | string | undefined): Promise<EventLinkSettings | null> {
  const id = Number(eventId);
  if (!id || id <= 0) return null;
  try {
    const res = await fetch(`${PYTHON_API_BASE}eventlink/settings?event_ids=${id}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const body = await res.json();
    const s: EventLinkSettings | undefined = body?.settings?.find((x: EventLinkSettings) => x.event_id === id);
    if (s) known.set(id, s);
    return s ?? null;
  } catch {
    return known.get(id) ?? null;
  }
}

/**
 * For lists of event cards: each card calls this when it shows; ids are collected for 50 ms and asked
 * for in one request, so a later Share tap has the custom link ready without waiting (Safari only allows
 * the share sheet straight after a tap).
 */
const pending = new Set<number>();
let batchTimer: ReturnType<typeof setTimeout> | null = null;
export function prefetchEventLink(eventId: number | string | undefined): void {
  const id = Number(eventId);
  if (!id || id <= 0) return;
  pending.add(id);
  if (batchTimer) return;
  batchTimer = setTimeout(async () => {
    const ids = Array.from(pending);
    pending.clear();
    batchTimer = null;
    try {
      const res = await fetch(`${PYTHON_API_BASE}eventlink/settings?event_ids=${ids.join(",")}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const body = await res.json();
      (body?.settings ?? []).forEach((x: EventLinkSettings) => known.set(x.event_id, x));
    } catch {
      /* the plain link is used */
    }
  }, 50);
}

/** The link to share: the custom link when the event has one, else events.gosayhello.app/events/<id>. */
export function eventShareUrlFrom(eventId: number | string, settings?: EventLinkSettings | null, src = "link"): string {
  const custom = (settings ?? known.get(Number(eventId)))?.custom_link_url;
  const base = custom ? `${custom}/` : `https://events.gosayhello.app/events/${eventId}`;
  return src ? `${base}?src=${src}` : base;
}

/** Asks for the latest link (at most 1.5 s, then uses what's known). */
export async function eventShareUrl(eventId: number | string, src = "link"): Promise<string> {
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 1500));
  const s = await Promise.race([fetchEventLinkSettings(eventId), timeout]);
  return eventShareUrlFrom(eventId, s, src);
}

/**
 * Copies the event's share link. Safari only allows a clipboard write straight after a click, so the
 * link is handed over as a promise (ClipboardItem) where supported; otherwise it's looked up, then copied.
 */
export async function copyEventLink(eventId: number | string): Promise<void> {
  const ClipboardItemCtor = (window as any).ClipboardItem;
  if (ClipboardItemCtor && navigator.clipboard?.write) {
    try {
      const blob = eventShareUrl(eventId).then((u) => new Blob([u], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItemCtor({ "text/plain": blob })]);
      return;
    } catch {
      /* fall back below */
    }
  }
  await navigator.clipboard.writeText(await eventShareUrl(eventId));
}

/** Settings for one event, loaded when the page opens. null until known (or when the request failed). */
export function useEventLinkSettings(eventId: number | string | undefined): EventLinkSettings | null {
  const [settings, setSettings] = useState<EventLinkSettings | null>(null);
  useEffect(() => {
    let alive = true;
    setSettings(null);
    fetchEventLinkSettings(eventId).then((s) => {
      if (alive) setSettings(s);
    });
    return () => {
      alive = false;
    };
  }, [eventId]);
  return settings;
}
