import React, { useEffect, useMemo, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { Icon } from "@iconify/react";
import type { ExternalEvent, HomeEvent, RsvpItem } from "../../services/home/homeApi";
import { useHome } from "./homeContext";
import { Btn, Chip, H, IconBtn, Photo, Sheet } from "./homeUi";
import { CalendarItem, downloadIcs, eventDate, externalDate, googleCalendarUrl, shortPlace, ymd } from "./homeUtils";

/** Small pieces shared by the Events and RSVPs tabs. */

export const eventUrl = (id?: number) => `https://events.gosayhello.app/events/${id ?? 0}`;
const webLink = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);

export const Tag = ({ external, sx }: { external?: boolean; sx?: object }) => (
  <Box
    sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 24, px: 1.1, borderRadius: 999, fontSize: 11.5, fontWeight: 800, color: "#fff", background: external ? "rgba(0,0,0,.85)" : H.orange, ...sx }}
  >
    {external && <Icon icon="ph:globe" width={13} />}
    {external ? "External" : "Internal"}
  </Box>
);

export const MixerTag = ({ onClick }: { onClick: () => void }) => (
  <ButtonBase
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    sx={{ position: "absolute", left: 8, bottom: 8, height: 28, px: 1.25, borderRadius: 999, background: "rgba(0,0,0,.8)", border: `1px solid ${H.orange}`, color: "#fff", fontFamily: H.font, fontSize: 12.5, fontWeight: 700 }}
  >
    🎯 Mixer
  </ButtonBase>
);

export const goingExternal = (e: Partial<ExternalEvent>) => (e.going_count ?? 0) + (e.guest_count ?? 0);

/** Calendar entry; null when the event has no usable start time. */
export function internalCalendar(e: HomeEvent | RsvpItem): CalendarItem | null {
  const start = eventDate(e.start_date, e.start_time, e.address_1);
  if (!start) return null;
  const end = eventDate(e.end_date, e.end_time, e.address_1);
  const id = "event_id" in e && e.event_id ? e.event_id : (e as HomeEvent).id;
  const title = (e as HomeEvent).name ?? (e as RsvpItem).venue_name ?? "GoSayHELLO event";
  return {
    title,
    start,
    end: end && end > start ? end : new Date(start.getTime() + 3600000),
    location: e.address_1,
    notes: e.description,
    url: eventUrl(id),
  };
}
export function externalCalendar(e: Partial<ExternalEvent>): CalendarItem | null {
  const start = new Date(e.start_at ?? "");
  if (isNaN(start.getTime())) return null;
  const end = new Date(e.end_at ?? "");
  return {
    title: e.title ?? "Event",
    start,
    end: end > start ? end : new Date(start.getTime() + 3600000),
    location: e.location,
    notes: e.description,
    url: webLink(e.url),
  };
}

export function ExternalSheet({ event, onClose, onToggle, busy }: { event: ExternalEvent | null; onClose: () => void; onToggle: (e: ExternalEvent) => void; busy: boolean }) {
  const home = useHome();
  const [e, setE] = useState<ExternalEvent | null>(event);
  useEffect(() => {
    if (event) setE(event); // keep the content while the sheet slides out
  }, [event]);
  const link = webLink(e?.url);
  const n = e ? goingExternal(e) : 0;
  const line = (icon: string, text: React.ReactNode) => (
    <Box sx={{ display: "flex", gap: 1.25, fontSize: 15, lineHeight: 1.45 }}>
      <Icon icon={icon} width={20} color={H.orange} style={{ flexShrink: 0, marginTop: 1 }} />
      <Box sx={{ minWidth: 0 }}>{text}</Box>
    </Box>
  );
  return (
    <Sheet
      open={!!event}
      onClose={onClose}
      title={e?.title ?? "Event"}
      subtitle={e?.organizer && `By ${e.organizer}`}
      width={600}
      footer={
        e && (
          <>
            <Btn kind={e.is_saved ? "outline" : "orange"} loading={busy} onClick={() => onToggle(e)}>
              {e.is_saved ? "Going" : "RSVP"}
            </Btn>
            <Btn kind="dark" onClick={() => home.needApp("Open the app to join the group chat.")}>
              Group Chat
            </Btn>
          </>
        )
      }
    >
      {e && (
        <>
          <Box sx={{ position: "relative", height: { xs: 220, sm: 300 }, borderRadius: 4, overflow: "hidden" }}>
            <Photo src={e.cover_url} alt="" icon="ph:calendar-blank" />
            <Tag external sx={{ position: "absolute", top: 10, left: 10 }} />
          </Box>
          <Box sx={{ mt: 2.5, display: "grid", gap: 1.5 }}>
            {e.start_at && line("ph:clock", <>{externalDate(e.start_at, e.timezone)}{e.end_at && <> – {externalDate(e.end_at, e.timezone)}</>}</>)}
            {e.location &&
              line(
                "ph:map-pin-fill",
                <ButtonBase onClick={() => home.directions(e.coordinates ?? {})} sx={{ fontFamily: H.font, fontSize: 15, textAlign: "left", textDecoration: "underline", color: "#8AB8FF" }}>
                  {e.location}
                </ButtonBase>
              )}
            {n > 0 &&
              line(
                "ph:users-three-fill",
                e.going_count ? (
                  <ButtonBase onClick={() => home.whosGoing({ apiId: e.api_id, title: e.title ?? "" })} sx={{ fontFamily: H.font, fontSize: 15, fontWeight: 700, color: H.orange }}>
                    {n} going ›
                  </ButtonBase>
                ) : (
                  `${n} going`
                )
              )}
          </Box>
          {e.description && <Box sx={{ mt: 2.5, fontSize: 15, lineHeight: 1.6, color: H.soft, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.description}</Box>}
          {link && (
            <Box component="a" href={link} target="_blank" rel="noopener noreferrer" sx={{ display: "inline-block", mt: 2.5, color: H.orange, fontWeight: 700, fontSize: 15 }}>
              View event page ↗
            </Box>
          )}
        </>
      )}
    </Sheet>
  );
}

/* -------------------------------------------------------------- date sheet */

export interface DateFilter {
  start: string;
  end: string;
  label: string;
}

/** iOS EventDateFilterSheetVC. */
export function DateSheet({ open, onClose, value, onApply }: { open: boolean; onClose: () => void; value: DateFilter | null; onApply: (d: DateFilter | null) => void }) {
  const [month, setMonth] = useState(() => new Date());
  const [day, setDay] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const d = value ? eventDate(value.start) : null;
    setDay(d && value ? value.start : null);
    setMonth(d ?? new Date());
  }, [open, value]);
  const cells = useMemo(() => {
    const y = month.getFullYear();
    const m = month.getMonth();
    const out: (Date | null)[] = Array(new Date(y, m, 1).getDay()).fill(null);
    for (let i = 1; i <= new Date(y, m + 1, 0).getDate(); i++) out.push(new Date(y, m, i));
    return out;
  }, [month]);
  const today = new Date();
  const apply = (d: DateFilter | null) => {
    onClose();
    onApply(d);
  };
  const span = (a: Date, b: Date, label: string) => apply({ start: ymd(a), end: ymd(b), label });
  const plus = (n: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
  const weekend = () => {
    const w = today.getDay();
    if (w === 0) return span(today, today, "This Weekend");
    span(plus(6 - w), plus(7 - w), "This Weekend");
  };
  const step = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  return (
    <Sheet open={open} onClose={onClose} title="Filter by date" width={420}>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        <Chip onClick={() => apply(null)}>Any date</Chip>
        <Chip on={value?.label === "Today"} onClick={() => span(today, today, "Today")}>Today</Chip>
        <Chip on={value?.label === "This Weekend"} onClick={weekend}>This Weekend</Chip>
        <Chip on={value?.label === "This Month"} onClick={() => span(new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 0), "This Month")}>
          This Month
        </Chip>
      </Box>
      <Box sx={{ mt: 2.5, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <IconBtn icon="ph:caret-left-bold" label="Previous month" size={36} onClick={() => step(-1)} />
        <Box aria-live="polite" sx={{ fontWeight: 800 }}>{month.toLocaleString("en-US", { month: "long", year: "numeric" })}</Box>
        <IconBtn icon="ph:caret-right-bold" label="Next month" size={36} onClick={() => step(1)} />
      </Box>
      <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 0.5, textAlign: "center" }}>
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <Box key={d} sx={{ fontSize: 12, color: H.mute, pb: 0.5 }}>{d}</Box>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const key = ymd(d);
          const on = key === day;
          return (
            <ButtonBase
              key={key}
              aria-pressed={on}
              aria-label={d.toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric" })}
              onClick={() => setDay(key)}
              sx={{ height: 44, borderRadius: "50%", width: 44, mx: "auto", fontFamily: H.font, fontSize: 15, fontWeight: on ? 800 : 500, background: on ? H.orange : "transparent", color: !on && key === ymd(today) ? H.orange : "#fff", border: `1px solid ${key === ymd(today) ? H.orange : "transparent"}`, "&:hover": { background: on ? H.orange : H.panel } }}
            >
              {d.getDate()}
            </ButtonBase>
          );
        })}
      </Box>
      <Btn
        sx={{ width: "100%", height: 50, mt: 2.5, fontSize: 16 }}
        onClick={() => {
          const d = day ? eventDate(day) : null;
          apply(d && day ? { start: day, end: day, label: d.toLocaleString("en-US", { month: "short", day: "numeric" }) } : null);
        }}
      >
        Choose Date
      </Btn>
    </Sheet>
  );
}

/** "📍 place" that opens directions */
export const PlaceLink = ({ text, onClick, full }: { text?: string; onClick: () => void; full?: boolean }) =>
  text ? (
    <ButtonBase
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      sx={{ maxWidth: "100%", display: "flex", gap: 0.6, justifyContent: "flex-start", alignItems: "flex-start", fontFamily: H.font, fontSize: full ? 14 : 12.5, lineHeight: 1.4, textAlign: "left", color: full ? "#8AB8FF" : H.mute, "&:hover": { color: full ? "#B7D3FF" : "#fff" } }}
    >
      <Icon icon="ph:map-pin-fill" width={full ? 17 : 14} color={H.orange} style={{ flexShrink: 0, marginTop: 1 }} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: full ? "normal" : "nowrap", textDecoration: full ? "underline" : "none" }}>
        {full ? text.replace(/[\s.]+$/, "") : shortPlace(text)}
      </Box>
    </ButtonBase>
  ) : null;

/** Shown after an RSVP. */
export function CalendarSheet({ item, onClose }: { item: CalendarItem | null; onClose: () => void }) {
  return (
    <Sheet open={!!item} onClose={onClose} title="Add to calendar" subtitle={item?.title} width={400}>
      <Box sx={{ display: "grid", gap: 1.25, "&& > *": { height: 48 } }}>
        <Btn icon="ph:google-logo-bold" onClick={() => { if (item) window.open(googleCalendarUrl(item), "_blank", "noopener"); onClose(); }}>
          Google Calendar
        </Btn>
        <Btn kind="dark" icon="ph:calendar-plus" onClick={() => { if (item) downloadIcs(item); onClose(); }}>
          Apple Calendar / Outlook
        </Btn>
        <Btn kind="dark" onClick={onClose}>Not now</Btn>
      </Box>
    </Sheet>
  );
}
