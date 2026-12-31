import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress } from "@mui/material";
import { Icon } from "@iconify/react";
import { profileApi, ProfileEvent } from "../../services/profile/profileApi";
import { homeApi, HomeApiError } from "../../services/home/homeApi";
import { eventUrl } from "../home-tab/eventUi";
import { useHome } from "../home-tab/homeContext";
import { eventDate } from "../home-tab/homeUtils";
import { NearEnd } from "./NearEnd";
import { Avatar, CoverButton, Empty, only, P, Pic, press, Retry, Spinner } from "./profileUi";

/** Events tab: My Events (His/Her) | RSVPs | Past Events, same cards and buttons as iOS PTEventCard. */

type Sub = 1 | 2 | 3;
interface Loaded {
  list: ProfileEvent[];
  page: number;
  pages: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
const day = (d: Date | null) => (d ? `${d.toLocaleString("en-US", { month: "short" })}. ${pad(d.getDate())}`.toUpperCase() : "");
const time = (d: Date | null) => (d ? `${pad(d.getHours() % 12 || 12)}:${pad(d.getMinutes())} ${d.getHours() < 12 ? "AM" : "PM"}` : "");

export function EventsTab({ userId, mine }: { userId: number; mine: boolean }) {
  const home = useHome();
  const { fail, show } = home;
  const [sub, setSub] = useState<Sub>(1);
  const [data, setData] = useState<Partial<Record<Sub, Loaded>>>({});
  const [errors, setErrors] = useState<Partial<Record<Sub, string>>>({});
  const [exporting, setExporting] = useState(0);
  const busy = useRef<Partial<Record<Sub, boolean>>>({});
  /** events I joined from here */
  const [joined, setJoined] = useState<Set<number>>(() => new Set());

  const load = useCallback(
    async (tab: Sub, page: number) => {
      if (busy.current[tab]) return;
      busy.current[tab] = true;
      setErrors((e) => ({ ...e, [tab]: "" }));
      try {
        const r = await profileApi.events(userId, tab, page);
        setData((d) => {
          const old = page === 1 ? [] : d[tab]?.list ?? [];
          const seen = new Set(old.map((e) => e.event_id));
          return { ...d, [tab]: { list: [...old, ...r.list.filter((e) => !seen.has(e.event_id))], page, pages: r.pages } };
        });
      } catch (e) {
        if (e instanceof HomeApiError && e.expired) fail(e);
        setErrors((x) => ({ ...x, [tab]: (e as Error).message }));
      } finally {
        busy.current[tab] = false;
      }
    },
    [userId, fail]
  );
  const now = data[sub];
  const error = errors[sub];
  const loaded = !!now;
  useEffect(() => {
    if (!loaded) load(sub, 1);
  }, [sub, loaded, load]);

  const chat = (e: ProfileEvent) => {
    const open = () => home.needApp("Open the app to join the group chat.", e.event_id);
    const saved = String(e.is_already_saved ?? "0") === "1" || (sub === 2 && mine) || joined.has(e.event_id);
    if ((sub === 3 && mine) || e.event_owner_id === home.userId || saved) return open();
    show({
      title: "Do you want to RSVP?",
      message: "This event chat is only for users who are on the RSVP list. Tap Yes if you plan to attend.",
      cancel: "No",
      confirm: "Yes",
      onConfirm: async () => {
        try {
          await homeApi.saveEvent(e.event_id);
        } catch (err) {
          if (!/already saved/i.test((err as Error).message)) return fail(err);
        }
        setJoined((s) => new Set(s).add(e.event_id));
        home.setChange({ id: e.event_id, external: false, saved: true, from: "profile" });
        open();
      },
    });
  };
  const remove = (e: ProfileEvent) =>
    show({
      title: "Delete Event",
      message: "Are you sure you want to delete this event?",
      cancel: "Cancel",
      confirm: "Delete",
      onConfirm: async () => {
        try {
          const r = await profileApi.deleteEvent(e.event_id);
          setData((d) => {
            const c = d[1];
            return c ? { ...d, 1: { ...c, list: c.list.filter((x) => x.event_id !== e.event_id) } } : d;
          });
          show({ title: "Alert", message: r.message || "Event removed Successfully!" });
        } catch (err) {
          fail(err);
        }
      },
    });
  const exportCsv = async (e: ProfileEvent) => {
    if (exporting) return;
    setExporting(e.event_id);
    try {
      const { users } = await profileApi.rsvpExport(e.event_id);
      if (!users?.length) return show({ title: "No Data", message: "There are no RSVP users to export." });
      const cell = (s = "") => `"${s.replace(/"/g, '""')}"`;
      const csv = ["Name,Email", ...users.map((u) => `${cell(u.name)},${cell(u.email)}`)].join("\n");
      const href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = href;
      a.download = `RSVPs Event(${e.event_id}) Users.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (err) {
      fail(err, "Export Failed");
    } finally {
      setExporting(0);
    }
  };

  return (
    <Box sx={{ px: `${P.margin}px` }}>
      <Box role="tablist" aria-label="Events" sx={{ display: "flex", gap: 1, pt: 1.5, pb: 2.5 }}>
        {[mine ? "My Events" : "His/Her", "RSVPs", "Past Events"].map((t, i) => {
          const on = sub === i + 1;
          return (
            <ButtonBase
              key={t}
              role="tab"
              aria-selected={on}
              onClick={() => setSub((i + 1) as Sub)}
              sx={{ flex: 1, height: 37, borderRadius: "18px", border: `1px solid ${on ? "transparent" : P.border}`, background: on ? P.accent : P.surface2, color: on ? "#fff" : P.ink700, boxShadow: on ? "0 2px 6px rgba(221,131,67,.30)" : "none", fontFamily: P.font, fontSize: 14, fontWeight: 500, whiteSpace: "nowrap", ...press }}
            >
              {t}
            </ButtonBase>
          );
        })}
      </Box>
      {now && !now.list.length && <Empty icon="ph:calendar-dots">No events yet</Empty>}
      {!!now?.list.length && (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "repeat(auto-fill, minmax(340px, 1fr))" }, gap: "18px", alignItems: "start" }}>
          {now.list.map((e) => (
            <EventCard key={e.event_id} e={e} sub={sub} mine={mine} exporting={exporting === e.event_id} onChat={() => chat(e)} onDelete={() => remove(e)} onExport={() => exportCsv(e)} />
          ))}
        </Box>
      )}
      {error ? (
        <Retry text={error} onClick={() => load(sub, (now?.page ?? 0) + 1)} />
      ) : !now ? (
        <Spinner />
      ) : (
        now.page < now.pages && (
          <>
            <Spinner py={2} />
            <NearEnd watch={`${sub}-${now.page}`} onSeen={() => load(sub, now.page + 1)} />
          </>
        )
      )}
    </Box>
  );
}

const CHIP = {
  details: { background: "transparent", color: P.ink900, border: "1.5px solid rgba(255,255,255,.7)" },
  orange: { background: P.accent, color: "#fff" },
  black: { background: "#fff", color: P.onWhite },
};
const Chip = ({ kind, children, onClick }: { kind: keyof typeof CHIP; children: string; onClick: () => void }) => (
  <ButtonBase onClick={only(onClick)} style={CHIP[kind]} sx={{ height: 40, px: 1, borderRadius: "20px", fontFamily: P.font, fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", "&:hover": { opacity: 0.88 }, ...press }}>
    {children}
  </ButtonBase>
);

function EventCard({ e, sub, mine, exporting, onChat, onDelete, onExport }: { e: ProfileEvent; sub: Sub; mine: boolean; exporting: boolean; onChat: () => void; onDelete: () => void; onExport: () => void }) {
  const home = useHome();
  const start = eventDate(e.start_date, e.start_time, e.address_1);
  const end = eventDate(e.end_date, e.end_time, e.address_1);
  const address = e.address_1?.trim();
  const going = e.no_of_users_saved_event ?? 0;
  const faces = going > 0 ? (e.event_interested_users ?? []).slice(0, 4) : [];
  const guests = sub === 3 ? 0 : e.guest_rsvp_count ?? 0;
  const own = sub === 1 && mine; // organizer's buttons
  const past = sub === 3;
  const open = () => home.openEvent(e.event_id);
  const soon = () => home.openScreen(`/events/${e.event_id}/details`); // Invite, tickets, edit and analytics screens
  return (
    <Box
      component="article"
      aria-label={e.venue_name}
      tabIndex={0}
      onClick={open}
      onKeyDown={(k: React.KeyboardEvent) => k.target === k.currentTarget && k.key === "Enter" && open()}
      sx={{ background: P.surface, borderRadius: "16px", border: `1px solid ${P.border}`, boxShadow: "0 3px 8px rgba(0,0,0,.35)", overflow: "hidden", cursor: "pointer", "&:focus-visible": { outline: `2px solid ${P.accent}`, outlineOffset: 2 } }}
    >
      <Box sx={{ position: "relative", height: 170 }}>
        <Pic src={e.event_image} />
        {own && (
          <>
            <CoverButton icon="ph:trash-fill" label="Delete event" color={P.rose} onClick={onDelete} sx={{ top: 10, left: 10 }} />
            <CoverButton icon="ph:ticket-fill" label="Tickets" color={P.onWhite} onClick={soon} sx={{ top: 10, right: 54 }} />
            <CoverButton icon="ph:pencil-simple-line-bold" label="Edit event" color={P.onWhite} onClick={soon} sx={{ top: 10, right: 10 }} />
            <Box sx={{ position: "absolute", left: 10, bottom: 10, display: "flex", alignItems: "center", gap: 1 }}>
              <ButtonBase disabled={exporting} onClick={only(onExport)} sx={{ height: 32, px: 1.5, gap: 0.75, borderRadius: "16px", background: "#fff", color: P.onWhite, boxShadow: "0 3px 8px rgba(0,0,0,.45)", fontFamily: P.font, fontSize: 13, fontWeight: 500, ...press }}>
                {exporting ? <CircularProgress size={14} sx={{ color: P.accent }} /> : <Icon icon="ph:export-bold" width={14} />}
                Export RSVP'd
              </ButtonBase>
              <CoverButton icon="ph:chart-bar-fill" label="Event analytics" color={P.accent} onClick={soon} sx={{ position: "relative" }} />
            </Box>
          </>
        )}
        {!past && <CoverButton icon="ph:export-bold" label="Share event" color={P.accent} onClick={() => home.share(eventUrl(e.event_id), e.venue_name ?? "Event")} sx={{ right: 10, bottom: 10 }} />}
      </Box>
      <Box sx={{ px: 2, py: 1.75, display: "grid", gap: 0.5, "& > *": { minWidth: 0 } }}>
        <Box component="h3" sx={{ m: 0, fontSize: 17, fontWeight: 600, lineHeight: 1.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {e.venue_name}
        </Box>
        {e.event_type && <Box sx={{ fontSize: 13, fontWeight: 500, color: P.accent }}>{e.event_type}</Box>}
        {start && <Box sx={{ fontSize: 12, fontWeight: 500, color: P.ink500 }}>{`${day(start)} - ${day(end)}`}</Box>}
        {e.start_time && <Box sx={{ fontSize: 13, color: P.ink500 }}>{`${time(start)} to ${e.end_time ? time(end) : ""}`}</Box>}
        {address && !(past && !mine) && (
          <ButtonBase onClick={only(() => home.directions({ latitude: e.event_lat, longitude: e.event_long }))} sx={{ mt: 1.25, justifySelf: "start", justifyContent: "flex-start", textAlign: "left", fontFamily: P.font, fontSize: 13, lineHeight: 1.35, color: P.link, borderRadius: 1, ...press }}>
            <Box component="span" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              📍 <u>{address}</u>
              <b>&nbsp; ›</b>
            </Box>
          </ButtonBase>
        )}
        {!!faces.length && (
          <ButtonBase onClick={only(() => home.whosGoing({ id: e.event_id, title: e.venue_name ?? "" }))} sx={{ mt: 0.75, justifySelf: "start", fontFamily: P.font, color: P.ink900, borderRadius: 1, ...press }}>
            <Box sx={{ mr: 1, fontSize: 15, fontWeight: 600 }}>Who's going</Box>
            {faces.map((u, i) => (
              <Avatar key={u.user_id ?? i} src={u.user_image} size={28} sx={{ ml: i ? "-8px" : 0, boxSizing: "border-box", border: `2px solid ${P.surface}` }} />
            ))}
            {going > faces.length && <Box sx={{ ml: 0.75, fontSize: 12, fontStyle: "italic", color: P.ink500 }}>+{going - faces.length} more</Box>}
            <Icon icon="ph:caret-right-bold" width={12} color={P.accent} style={{ marginLeft: 6 }} />
          </ButtonBase>
        )}
        {guests > 0 && (
          <Box sx={{ mt: 0.75, display: "flex", alignItems: "center", gap: 0.5, fontSize: 12, fontWeight: 600, color: "#FFA733" }}>
            <Icon icon="ph:envelope-simple-fill" width={15} />
            {guests === 1 ? "1 guest RSVP" : `${guests} guest RSVPs`}
          </Box>
        )}
        {!(past && !mine) && (
          <Box sx={{ mt: 1.25, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
            {own && <Chip kind="orange" onClick={soon}>Invite</Chip>}
            {own && <Chip kind="orange" onClick={onChat}>Group Chat</Chip>}
            <Chip kind="details" onClick={open}>Details</Chip>
            {own ? <Chip kind="black" onClick={soon}>Manage Tickets</Chip> : <Chip kind="orange" onClick={onChat}>Group Chat</Chip>}
          </Box>
        )}
      </Box>
    </Box>
  );
}
