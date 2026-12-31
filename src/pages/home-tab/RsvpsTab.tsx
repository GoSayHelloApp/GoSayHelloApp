import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate } from "react-router-dom";
import { ExternalEvent, GoingUser, homeApi, HomeApiError, RsvpItem } from "../../services/home/homeApi";
import { eventUrl, ExternalSheet, goingExternal, internalCalendar, MixerTag, PlaceLink, Tag } from "./eventUi";
import { useHome } from "./homeContext";
import { Btn, Chip, EmptyState, H, IconBtn, Photo, Shimmer } from "./homeUi";
import { eventDate, externalDate, rangeDate, truthy, walkMinutes } from "./homeUtils";

const SORTS = [
  ["recent", "Newest first"],
  ["date", "Start date"],
  ["distance", "Distance"],
] as const;
type Sort = typeof SORTS[number][0];
const keyOf = (e: RsvpItem) => (e.is_external === 1 ? `x${e.api_id}` : `i${e.event_id}-${e.invitation_id ?? 0}`);

export default function RsvpsTab({ active }: { active: boolean }) {
  const home = useHome();
  const { fail, change, setChange } = home;
  const navigate = useNavigate();
  const [sort, setSort] = useState<Sort>("recent");
  const [list, setList] = useState<RsvpItem[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState<"first" | "more" | null>("first");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [detail, setDetail] = useState<ExternalEvent | null>(null);
  const page = useRef(1);
  const req = useRef(0);

  const load = useCallback(
    async (n: number, by: Sort) => {
      const id = ++req.current;
      setLoading(n === 1 ? "first" : "more");
      setError("");
      try {
        const r = (await homeApi.rsvps(n, by)).newInvitations;
        if (id !== req.current) return;
        const next = r?.invitationList ?? [];
        page.current = n;
        setPages(r?.total_pages ?? 1);
        setList((l) => {
          if (n === 1) return next;
          const seen = new Set(l.map(keyOf));
          return [...l, ...next.filter((e) => !seen.has(keyOf(e)))];
        });
      } catch (e) {
        if (id !== req.current) return;
        if (e instanceof HomeApiError && e.expired) fail(e);
        else if (n > 1) {
          setPages(page.current);
          fail(e);
        } else {
          setList([]);
          setError((e as Error).message);
        }
      } finally {
        if (id === req.current) setLoading(null);
      }
    },
    [fail]
  );
  useEffect(() => {
    load(1, sort);
  }, [sort, load]);
  /* an RSVP made on the Events tab: fetch the list again when this tab is opened */
  const stale = useRef(false);
  const seen = useRef(change); // made before this tab first opened: the first load already has it
  useEffect(() => {
    if (change && change.from !== "rsvps" && change !== seen.current) stale.current = true;
  }, [change]);
  useEffect(() => {
    if (!active || !stale.current) return;
    stale.current = false;
    load(1, sort);
  }, [active, change, sort, load]);

  const next = useRef<() => void>(() => undefined);
  next.current = () => {
    if (!loading && page.current < pages) load(page.current + 1, sort);
  };
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active || !sentinel.current) return;
    const o = new IntersectionObserver((e) => e[0].isIntersecting && next.current(), { rootMargin: "500px" });
    o.observe(sentinel.current);
    return () => o.disconnect();
  }, [active, list.length]);

  /* -------------------------------------------------------------- actions */

  const run = async (e: RsvpItem, job: () => Promise<unknown>): Promise<boolean> => {
    setBusy(keyOf(e));
    try {
      await job();
      return true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy("");
    }
  };
  const drop = (e: RsvpItem) => setList((l) => l.filter((x) => keyOf(x) !== keyOf(e)));
  const accept = async (e: RsvpItem, calendar = true) => {
    const ok = await run(e, () => homeApi.answerInvitation(2, e.invitation_id ?? 0, e.event_id ?? 0));
    if (!ok) return false;
    setList((l) => l.map((x) => (keyOf(x) === keyOf(e) ? { ...x, event_status: 2 } : x)));
    setChange({ id: e.event_id ?? 0, external: false, saved: true, from: "rsvps" });
    const c = calendar ? internalCalendar(e) : null;
    if (c) home.calendar(c);
    return true;
  };
  const leave = async (e: RsvpItem) => {
    const invited = e.event_status === 1 || e.event_status === 2;
    const ok = await run(e, () => (invited ? homeApi.answerInvitation(3, e.invitation_id ?? 0, 0) : homeApi.unsaveEvent(e.event_id ?? 0)));
    if (!ok) return;
    drop(e);
    setChange({ id: e.event_id ?? 0, external: false, saved: false, from: "rsvps" });
  };
  const leaveExternal = async (e: ExternalEvent) => {
    // the endpoint is a toggle: only call it for something that is still on the list
    const row = list.find((x) => x.is_external === 1 && x.api_id === e.api_id);
    if (!row) return;
    if (!(await run(row, () => homeApi.toggleExternal(e.api_id)))) return;
    drop(row);
    setDetail(null);
    setChange({ id: e.api_id, external: true, saved: false, from: "rsvps" });
  };
  const chat = () => home.needApp("Open the app to join the group chat.");

  /* --------------------------------------------------------------- render */

  return (
    <Box>
      <Box role="group" aria-label="Sort by" sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 2.25 }}>
        <Box sx={{ mr: 0.5, fontSize: 14, fontWeight: 700, color: H.mute }}>Sort by</Box>
        {SORTS.map(([k, t]) => (
          <Chip key={k} on={sort === k} onClick={() => setSort(k)}>{t}</Chip>
        ))}
      </Box>
      {error ? (
        <EmptyState title="Couldn't load your RSVPs" text={error} action="Try again" onAction={() => load(1, sort)} />
      ) : !loading && !list.length ? (
        <EmptyState title="No RSVPs yet" text="Events you RSVP to and new invitations show up here." action="See events" onAction={() => navigate("/nearby?tab=events")} />
      ) : (
        <Box aria-busy={!!loading} sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(auto-fill, minmax(340px, 1fr))" } }}>
          {loading === "first"
            ? Array.from({ length: 6 }, (_, i) => <Shimmer key={i} sx={{ height: 390 }} />)
            : list.map((e) => {
                const ext = e.is_external === 1;
                const x = { ...e, is_saved: true } as ExternalEvent;
                const isBusy = busy === keyOf(e);
                const start = eventDate(e.start_date, e.start_time, e.address_1);
                const open = () => (ext ? home.openExternal(() => setDetail(x)) : home.openEvent(e.event_id));
                const users = ext ? e.going_users : e.event_interested_users;
                const total = ext ? e.going_count ?? 0 : e.no_of_users_saved_event ?? 0;
                const guests = e.guest_rsvp_count ?? 0;
                return (
                  <Box component="article" key={keyOf(e)} sx={{ minWidth: 0, display: "flex", flexDirection: "column", borderRadius: "20px", overflow: "hidden", background: H.card, border: `1px solid ${H.line}`, transition: "border-color .2s, transform .2s", "&:hover": { borderColor: "rgba(236,125,48,.5)", transform: "translateY(-2px)" } }}>
                    <Box onClick={open} sx={{ position: "relative", height: 164, cursor: "pointer" }}>
                      <Photo src={ext ? e.cover_url : e.event_image} alt="" icon="ph:calendar-blank" />
                      <Tag external={ext} sx={{ position: "absolute", top: 10, left: 10 }} />
                      {!ext && <IconBtn icon="ph:share-fat-fill" label="Share" size={34} onClick={() => home.share(eventUrl(e.event_id), e.venue_name ?? "GoSayHELLO event")} sx={{ position: "absolute", top: 10, right: 10, background: "rgba(0,0,0,.65)" }} />}
                      {truthy(e.is_bingo_enabled) && <MixerTag onClick={() => home.needApp("Open the app to play the Mixer.", e.event_id)} />}
                    </Box>
                    <Box sx={{ p: 2, flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 0.9, fontSize: 14, color: H.soft }}>
                      <ButtonBase onClick={open} sx={{ display: "block", textAlign: "left", fontFamily: H.font, fontSize: 17, fontWeight: 800, lineHeight: 1.3, color: "#fff" }}>{ext ? e.title : e.venue_name}</ButtonBase>
                      {ext ? (
                        <>
                          {e.organizer && <Box sx={{ color: H.mute }}>By {e.organizer}</Box>}
                          <PlaceLink full text={e.location} onClick={() => home.directions(e.coordinates ?? {})} />
                          {e.start_at && <Box>🕒&nbsp; {externalDate(e.start_at, e.timezone)}</Box>}
                          {e.end_at && <Box>🏁&nbsp; {externalDate(e.end_at, e.timezone)}</Box>}
                          {goingExternal(e) > 0 && <Box>👥&nbsp; {goingExternal(e)} going</Box>}
                        </>
                      ) : (
                        <>
                          {e.event_type && <Box sx={{ color: H.orange, fontWeight: 700 }}>{e.event_type}</Box>}
                          <Box>📅&nbsp; {rangeDate(start, eventDate(e.end_date, e.end_time, e.address_1))}</Box>
                          <PlaceLink full text={e.address_1} onClick={() => home.directions({ latitude: e.event_lat, longitude: e.event_long })} />
                          <Box>🚶&nbsp; {walkMinutes(e.distance)} minute walk</Box>
                        </>
                      )}
                      {total > 0 && !!users?.length && (
                        <Going users={users} total={total} onClick={() => home.whosGoing(ext ? { apiId: e.api_id, title: e.title ?? "" } : { id: e.event_id, title: e.venue_name ?? "" })} />
                      )}
                      {!ext && guests > 0 && <Box sx={{ color: H.mute }}>{guests} guest {guests === 1 ? "RSVP" : "RSVPs"}</Box>}
                      <Box sx={{ mt: "auto", pt: 1, display: "flex", gap: 1, "&& > *": { flex: 1, px: 0.75, fontSize: 13.5 } }}>
                        {!ext && e.event_status === 1 ? (
                          <>
                            <Btn kind="green" loading={isBusy} onClick={() => accept(e)}>Accept</Btn>
                            <Btn kind="red" disabled={isBusy} onClick={() => leave(e)}>Reject</Btn>
                          </>
                        ) : (
                          <>
                            <Btn kind="dark" onClick={open}>Details</Btn>
                            <Btn kind="danger" loading={isBusy} onClick={() => (ext ? leaveExternal(x) : leave(e))}>Cancel</Btn>
                            <Btn onClick={chat}>Group Chat</Btn>
                          </>
                        )}
                      </Box>
                    </Box>
                  </Box>
                );
              })}
        </Box>
      )}
      <div ref={sentinel} />
      {loading === "more" && (
        <Box sx={{ py: 4, display: "grid", placeItems: "center" }}>
          <CircularProgress size={30} sx={{ color: H.orange }} />
        </Box>
      )}
      <ExternalSheet event={detail} onClose={() => setDetail(null)} busy={!!detail && busy === `x${detail.api_id}`} onToggle={leaveExternal} />
    </Box>
  );
}

function Going({ users, total, onClick }: { users: GoingUser[]; total: number; onClick: () => void }) {
  const shown = users.slice(0, 3);
  return (
    <ButtonBase onClick={onClick} sx={{ alignSelf: "flex-start", gap: 1, borderRadius: 2, fontFamily: H.font, fontSize: 13.5, fontWeight: 600, color: "#fff", "&:hover": { color: H.orange } }}>
      Who's going
      <Box sx={{ display: "flex" }}>
        {shown.map((u, i) => (
          <Box key={u.user_id ?? i} sx={{ width: 28, height: 28, ml: i ? "-9px" : 0, borderRadius: "50%", overflow: "hidden", border: `2px solid ${H.card}` }}>
            <Photo src={u.user_image} alt="" />
          </Box>
        ))}
      </Box>
      {total > shown.length && <span>+{total - shown.length} more</span>}
      <Icon icon="ph:caret-right-bold" width={13} />
    </ButtonBase>
  );
}
