import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase } from "@mui/material";
import { Icon } from "@iconify/react";
import { Coords, EventsResponse, ExternalEvent, homeApi, HomeApiError, HomeEvent } from "../../services/home/homeApi";
import { DateFilter, DateSheet, eventUrl, externalCalendar, ExternalSheet, goingExternal, internalCalendar, MixerTag, PlaceLink, Tag } from "./eventUi";
import { useHome } from "./homeContext";
import { Btn, Chip, ellipsis, EmptyState, H, IconBtn, noScrollbar, Photo, PickerSheet, SearchField, SectionTitle, Shimmer, Strip, SuggestPanel, useClickAway } from "./homeUi";
import { cardDate, CITIES, dateRangeLabel, eventDate, externalDate, findCity, milesBetween, nearbyExternal, recents, truthy, ymd } from "./homeUtils";

const STORE = "events_search_recents_v1" as const;
const SORTS = [
  ["start", "Start Date"],
  ["distance", "Distance"],
  ["newest", "Newest"],
  ["popular", "Popular"],
] as const;
type Sort = typeof SORTS[number][0];

interface Filters {
  name: string;
  keywords: string[];
  /** index in CITIES, null = Nearby */
  city: number | null;
  category: { id: number; name: string } | null;
  date: DateFilter | null;
  paid: number | null;
}
const NONE: Filters = { name: "", keywords: [], city: null, category: null, date: null, paid: null };
/** words that say nothing about the event itself (AI fallback) */
const FILLER = new Set("event events things stuff near with from this that next week weekend today tonight tomorrow month free paid some find show want where what around live".split(" "));

const isSaved = (e: HomeEvent) => !!e.is_already_saved && String(e.is_already_saved) !== "0";
/** the total already includes the guest (email) RSVPs */
const people = (e: HomeEvent) => e.no_of_users_saved_event ?? 0;
const time = (d: Date | null) => d?.getTime() ?? Number.MAX_SAFE_INTEGER;
const startOf = (e: HomeEvent) => time(eventDate(e.start_date, e.start_time, e.address_1));

export default function EventsTab({ active }: { active: boolean }) {
  const home = useHome();
  const { fail, setStats, change, setChange } = home;
  const me = home.coords as Coords;
  const coords = useRef(me);
  coords.current = me ?? coords.current;

  const [f, setF] = useState<Filters>(NONE);
  const [text, setText] = useState("");
  const [sort, setSort] = useState<Sort>("start");
  const [data, setData] = useState<EventsResponse | null>(null);
  const [discover, setDiscover] = useState<ExternalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [error, setError] = useState("");
  const [suggest, setSuggest] = useState(false);
  const [sheet, setSheet] = useState<"city" | "category" | "date" | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const recentCount = recents.all(STORE).length;
  const typed = text.trim();
  const box = useClickAway<HTMLDivElement>(suggest, () => setSuggest(false));

  /* ------------------------------------------------------------- loading */

  const req = useRef(0);
  const load = useCallback(
    async (x: Filters) => {
      const id = ++req.current;
      const city = x.city == null ? null : CITIES[x.city];
      setLoading(true);
      setError("");
      const own = homeApi.events(coords.current, {
        name: x.name,
        keywords: x.keywords,
        paid: x.paid,
        start: x.date?.start,
        end: x.date?.end,
        city,
      });
      const other = city ? homeApi.cityEvents(city.short).then((r) => r.events ?? [], () => []) : null;
      try {
        const r = await own;
        const ext = other ? cityFilter(await other, x) : nearbyExternal(r.external_events ?? [], coords.current, r.external_city);
        if (id !== req.current) return;
        setData(r);
        setDiscover(ext);
        setStats(r.user_stats);
      } catch (e) {
        if (id !== req.current) return;
        if (e instanceof HomeApiError && e.expired) fail(e);
        setData(null);
        setDiscover([]);
        setError((e as Error).message);
      } finally {
        if (id === req.current) setLoading(false);
      }
    },
    [fail, setStats]
  );
  useEffect(() => {
    load(f);
  }, [f, load]);

  /* RSVPs changed on the other tab */
  const patch = useCallback((id: number | string, external: boolean, saved: boolean) => {
    if (external)
      return setDiscover((l) =>
        l.map((e) => (e.api_id === id && !!e.is_saved !== saved ? { ...e, is_saved: saved, going_count: Math.max(0, (e.going_count ?? 0) + (saved ? 1 : -1)) } : e))
      );
    setData((d) =>
      d && {
        ...d,
        categories: d.categories?.map((c) => ({
          ...c,
          EventsNearBy: c.EventsNearBy?.map((e) =>
            e.id === id && isSaved(e) !== saved
              ? { ...e, is_already_saved: saved ? "1" : "0", no_of_users_saved_event: Math.max(0, (e.no_of_users_saved_event ?? 0) + (saved ? 1 : -1)) }
              : e
          ),
        })),
      }
    );
  }, []);
  useEffect(() => {
    if (change && change.from !== "events") patch(change.id, change.external, change.saved);
  }, [change, patch]);

  /* ------------------------------------------------------------ searching */

  const cats = useMemo(() => {
    const m = new Map<number, string>();
    [...(data?.available_categories ?? []), ...(data?.categories ?? [])].forEach((c) => c.event_type && m.set(c.event_type_id, c.event_type));
    return Array.from(m, ([id, name]) => ({ id, name }));
  }, [data]);

  /** an AI sentence is applied: clearing it undoes everything it set, like iOS */
  const aiOn = useRef(false);
  const textNow = useRef(text);
  textNow.current = text;

  const byName = (q: string, record = true) => {
    setSuggest(false);
    setText(q);
    if (record && q) recents.add(STORE, "name", q);
    aiOn.current = false;
    setF((p) => ({ ...p, name: q, keywords: [], paid: null }));
  };
  const aiSeq = useRef(0);
  const byAI = async (q: string) => {
    setSuggest(false);
    setText(q);
    recents.add(STORE, "ai", q);
    const id = ++aiSeq.current;
    setAiBusy(true);
    let next: Filters | null = null;
    try {
      const r = await homeApi.aiEvents(q, ymd(new Date()), cats.map((c) => c.id));
      let keywords = (r.keywords ?? []).slice(0, 3);
      let category: Filters["category"] = null;
      if (r.event_type_id) {
        category = cats.find((c) => c.id === r.event_type_id) ?? null;
        // a type we have no shelf for: search its words instead
        if (!category && !keywords.length && r.event_type)
          keywords = r.event_type.split(/\W+/).filter((w) => w.length > 2 && q.toLowerCase().includes(w.toLowerCase())).slice(0, 3);
      }
      const city = findCity(r.city);
      next = {
        name: "",
        keywords,
        category,
        city: city ? CITIES.indexOf(city) : f.city,
        date: r.start_date ? { start: r.start_date, end: r.end_date || r.start_date, label: dateRangeLabel(r.start_date, r.end_date || r.start_date) } : null,
        paid: r.is_paid_event === 0 || r.is_paid_event === 1 ? r.is_paid_event : null,
      };
      if (!keywords.length && !category && !city && !next.date && next.paid == null) next = null;
    } catch (e) {
      if (e instanceof HomeApiError && e.expired) {
        setAiBusy(false);
        return fail(e);
      }
    }
    if (id !== aiSeq.current) return;
    setAiBusy(false);
    if (textNow.current.trim() !== q.trim()) return; // something else was typed meanwhile
    aiOn.current = true;
    if (next) return setF(next);
    const words = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !FILLER.has(w)).slice(0, 3);
    if (words.length) setF((p) => ({ ...p, name: "", keywords: words }));
    else byName(q, false);
  };
  const submit = () => {
    if (typed.split(/\s+/).length >= 3) byAI(typed);
    else byName(typed);
  };
  const clearSearch = () => {
    aiSeq.current++;
    setAiBusy(false);
    setText("");
    setSuggest(false);
    if (aiOn.current) setF(NONE);
    else setF((p) => (p.name || p.keywords.length ? { ...p, name: "", keywords: [] } : p));
    aiOn.current = false;
  };

  /* --------------------------------------------------------------- RSVPs */

  const toggleOwn = async (e: HomeEvent): Promise<boolean> => {
    const saved = !isSaved(e);
    setBusy(`i${e.id}`);
    try {
      await (saved ? homeApi.saveEvent(e.id) : homeApi.unsaveEvent(e.id));
      patch(e.id, false, saved);
      setChange({ id: e.id, external: false, saved, from: "events" });
      return true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy("");
    }
  };
  const rsvpOwn = async (e: HomeEvent) => {
    const adding = !isSaved(e);
    if ((await toggleOwn(e)) && adding) {
      const c = internalCalendar(e);
      if (c) home.calendar(c);
    }
  };
  const toggleExternal = async (e: ExternalEvent, calendar = true): Promise<boolean> => {
    setBusy(`x${e.api_id}`);
    try {
      const r = await homeApi.toggleExternal(e.api_id);
      const saved = r.saved ?? !e.is_saved;
      patch(e.api_id, true, saved);
      setChange({ id: e.api_id, external: true, saved, from: "events" });
      const c = saved && calendar ? externalCalendar(e) : null;
      if (c) home.calendar(c);
      return true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy("");
    }
  };
  const chat = (going: boolean, rsvp: () => Promise<boolean>) => {
    const open = () => home.needApp("Open the app to join the group chat.");
    if (going) return open();
    home.show({
      title: "Do you want to RSVP?",
      message: "This event chat is only for users who are on the RSVP list. Tap Yes if you plan to attend.",
      cancel: "No",
      confirm: "Yes",
      onConfirm: async () => {
        if (await rsvp()) open();
      },
    });
  };

  /* --------------------------------------------------------------- render */

  const shelves = useMemo(() => {
    const by: Record<Sort, (a: HomeEvent, b: HomeEvent) => number> = {
      start: (a, b) => startOf(a) - startOf(b),
      distance: (a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9),
      newest: (a, b) => b.id - a.id,
      popular: (a, b) => people(b) - people(a),
    };
    return (data?.categories ?? [])
      .filter((c) => c.EventsNearBy?.length && (!f.category || c.event_type_id === f.category.id))
      .map((c) => ({ ...c, EventsNearBy: [...(c.EventsNearBy ?? [])].sort(by[sort]) }));
  }, [data, f.category, sort]);
  const external = useMemo(() => {
    if (sort === "newest") return discover;
    const far = (e: ExternalEvent) =>
      e.coordinates?.latitude != null && e.coordinates.longitude != null ? milesBetween(me, { latitude: e.coordinates.latitude, longitude: e.coordinates.longitude }) : 1e9;
    const at = (e: ExternalEvent) => time(e.start_at ? new Date(e.start_at) : null);
    return [...discover].sort((a, b) => (sort === "popular" ? goingExternal(b) - goingExternal(a) : sort === "distance" ? far(a) - far(b) : at(a) - at(b)));
  }, [discover, sort, me]);

  const city = f.city == null ? null : CITIES[f.city];
  const filtered = !!(f.name || f.keywords.length || f.date || f.paid != null);
  const cat = f.category?.name;
  // same words as iOS (makeExternalEventShelf / nativeEmptyText)
  const discoverEmpty = city
    ? filtered
      ? `No events in ${city.name} match your filters.`
      : `No upcoming events in ${city.name} right now.`
    : shelves.length
    ? "No Discover events nearby right now."
    : filtered
    ? "No events nearby match your filters."
    : "No events nearby right now. Tap Nearby to pick a city.";
  const catEmpty = city
    ? `No ${cat} events in ${city.name} ${filtered ? "match your filters" : "right now"}.`
    : filtered
    ? `No ${cat} events match your filters.`
    : `No ${cat} events near you right now. Search to see events farther away.`;
  // the city is not a chip: the "Discover <city>" title already shows and changes it
  const chips: [string, Partial<Filters>][] = [
    ...f.keywords.map((k): [string, Partial<Filters>] => [`“${k}”`, { keywords: f.keywords.filter((x) => x !== k) }]),
    ...(f.category ? [[f.category.name, { category: null }] as [string, Partial<Filters>]] : []),
    ...(f.date ? [[f.date.label, { date: null }] as [string, Partial<Filters>]] : []),
    ...(f.paid != null ? [[f.paid ? "Paid" : "Free", { paid: null }] as [string, Partial<Filters>]] : []),
  ];
  const drop = (p: Partial<Filters>) => {
    const next = { ...f, ...p };
    if (p.keywords && !next.keywords.length) setText("");
    setF(next);
  };
  const detail = discover.find((e) => e.api_id === detailId) ?? null;
  const cityOptions = ["Nearby", ...CITIES.map((c) => c.name)];
  const catIndex = f.category ? cats.findIndex((c) => c.id === f.category?.id) + 1 : 0;

  return (
    <Box>
      <Box sx={{ position: "relative", zIndex: 5, display: "flex", alignItems: "center", gap: 1 }}>
        <Box ref={box} sx={{ position: "relative", flex: 1, minWidth: 0 }}>
          <SearchField
            value={text}
            height={46}
            placeholder="Search Events"
            onChange={(v) => {
              setText(v);
              if (!v) clearSearch();
              setSuggest(true);
            }}
            onFocus={() => setSuggest(true)}
            onSubmit={submit}
            onClear={clearSearch}
          />
        </Box>
        <ButtonBase
          aria-haspopup="dialog"
          onClick={() => setSheet("category")}
          sx={{ height: 46, maxWidth: { xs: 128, sm: 220 }, px: 1.75, gap: 0.5, borderRadius: 999, background: H.chip, border: `1px solid ${cat ? H.orange : H.chipLine}`, color: cat ? H.orange : "#fff", fontFamily: H.font, fontWeight: 700, fontSize: 14, "&:hover": { borderColor: H.orange } }}
        >
          <Box component="span" sx={ellipsis}>{cat ?? "Categories"}</Box>
          <Icon icon="ph:caret-down-bold" width={13} style={{ flexShrink: 0 }} />
        </ButtonBase>
        <IconBtn icon="ph:calendar-blank-bold" label={f.date ? `Date: ${f.date.label}` : "Filter by date"} size={46} active={!!f.date} onClick={() => setSheet("date")} />
      </Box>

      {suggest && active && (typed || recentCount > 0) && (
        <SuggestPanel
          store={STORE}
          query={typed}
          rows={typed ? [typed] : []}
          onEmpty={() => setSuggest(false)}
          onRow={(q) => byName(q)}
          onAI={byAI}
          onRecent={(r) => (r.kind === "ai" ? byAI(r.label) : byName(r.label))}
        />
      )}

      {chips.length > 0 && (
        <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", gap: 1 }}>
          {chips.map(([label, p]) => (
            <Chip key={label} small on endIcon="ph:x-bold" onClick={() => drop(p)}>{label}</Chip>
          ))}
          <ButtonBase onClick={() => { setText(""); setF(aiOn.current ? NONE : { ...NONE, city: f.city }); aiOn.current = false; }} sx={{ px: 1, color: H.orange, fontFamily: H.font, fontWeight: 700, fontSize: 13 }}>Clear</ButtonBase>
        </Box>
      )}
      <Box role="group" aria-label="Sort" sx={{ mt: 1.75, display: "flex", gap: 1, overflowX: "auto", ...noScrollbar }}>
        {SORTS.map(([k, t]) => (
          <Chip key={k} on={sort === k} onClick={() => setSort(k)}>{t}</Chip>
        ))}
      </Box>

      <Box aria-busy={loading || aiBusy} sx={{ mt: 3, display: "grid", gap: { xs: 3, md: 4 }, gridTemplateColumns: "minmax(0,1fr)", opacity: (loading && data) || aiBusy ? 0.5 : 1, transition: "opacity .2s" }}>
        {/* a picked category shows alone, like iOS */}
        {!f.category && (
          <Box component="section">
            <ButtonBase aria-haspopup="dialog" onClick={() => setSheet("city")} sx={{ mb: 1.25, gap: 0.75, borderRadius: 2, color: "#fff", "&:hover svg": { transform: "translateY(2px)" }, "& svg": { transition: "transform .2s" } }}>
              <SectionTitle>
                Discover <Box component="span" sx={{ color: H.orange }}>{city?.name ?? "Nearby"}</Box>
              </SectionTitle>
              <Icon icon="ph:caret-down-bold" width={17} color={H.orange} />
            </ButtonBase>
            {loading && !data ? (
              <Skeletons />
            ) : external.length ? (
              <Strip label="Discover events">
                {external.map((e) => (
                  <EventCard
                    key={e.api_id}
                    external
                    image={e.cover_url}
                    title={e.title}
                    date={externalDate(e.start_at, e.timezone)}
                    place={e.location}
                    going={goingExternal(e)}
                    saved={!!e.is_saved}
                    busy={busy === `x${e.api_id}`}
                    onOpen={() => home.openExternal(() => setDetailId(e.api_id))}
                    onPlace={() => home.directions(e.coordinates ?? {})}
                    onRsvp={() => toggleExternal(e)}
                    onChat={() => chat(!!e.is_saved, () => toggleExternal(e, false))}
                  />
                ))}
              </Strip>
            ) : (
              !error && <EmptyLine height={44}>{discoverEmpty}</EmptyLine>
            )}
          </Box>
        )}

        {loading && !data && (
          <Box>
            <Shimmer sx={{ width: 180, height: 26, mb: 1.75, borderRadius: 2 }} />
            <Skeletons />
          </Box>
        )}
        {error && <EmptyState title="Couldn't load events" text={error} action="Try again" onAction={() => load(f)} />}
        {shelves.map((c) => (
          <Box component="section" key={c.event_type_id}>
            <SectionTitle sx={{ mb: 1.25 }}>{c.event_type}</SectionTitle>
            <Strip label={c.event_type ?? "Events"}>
              {(c.EventsNearBy ?? []).map((e) => (
                <EventCard
                  key={e.id}
                  image={e.image}
                  title={e.name}
                  date={cardDate(eventDate(e.start_date, e.start_time, e.address_1))}
                  place={e.address_1}
                  paid={truthy(e.is_paid_event)}
                  mixer={truthy(e.is_bingo_enabled)}
                  going={people(e)}
                  saved={isSaved(e)}
                  busy={busy === `i${e.id}`}
                  onOpen={() => home.openEvent(e.id)}
                  onShare={() => home.share(eventUrl(e.id), e.name ?? "GoSayHELLO event")}
                  onMixer={() => home.needApp("Open the app to play the Mixer.", e.id)}
                  onGoing={() => home.whosGoing({ id: e.id, title: e.name ?? "" })}
                  onPlace={() => home.directions(e)}
                  onRsvp={() => rsvpOwn(e)}
                  onChat={() => chat(isSaved(e), () => toggleOwn(e))}
                />
              ))}
            </Strip>
          </Box>
        ))}
        {data && !error && cat && !shelves.length && (
          <Box component="section">
            <SectionTitle sx={{ mb: 1.25 }}>{cat}</SectionTitle>
            <EmptyLine height={286}>{catEmpty}</EmptyLine>
          </Box>
        )}
      </Box>

      <PickerSheet open={sheet === "city"} onClose={() => setSheet(null)} title="Location" options={cityOptions} selected={f.city == null ? 0 : f.city + 1} onApply={(i) => setF({ ...f, city: i ? i - 1 : null })} />
      <PickerSheet open={sheet === "category"} onClose={() => setSheet(null)} title="Categories" options={["All categories", ...cats.map((c) => c.name)]} selected={Math.max(0, catIndex)} onApply={(i) => setF({ ...f, category: i ? cats[i - 1] : null })} />
      <DateSheet open={sheet === "date"} onClose={() => setSheet(null)} value={f.date} onApply={(date) => setF({ ...f, date })} />
      <ExternalSheet event={detail} onClose={() => setDetailId(null)} busy={!!detail && busy === `x${detail.api_id}`} onToggle={(e) => toggleExternal(e)} />
    </Box>
  );
}

/** Small centered line where the cards would be, like the iOS shelves. */
function EmptyLine({ height, children }: { height: number; children: React.ReactNode }) {
  return (
    <Box role="status" sx={{ minHeight: height, px: 1, display: "grid", placeItems: "center", textAlign: "center", color: "#999", fontSize: 14, fontWeight: 500, lineHeight: 1.35 }}>
      {children}
    </Box>
  );
}

/** A city's external events are not searched by the server, so filter them here (iOS does the same). */
function cityFilter(list: ExternalEvent[], x: Filters): ExternalEvent[] {
  const name = x.name.toLowerCase();
  const words = x.keywords.map((k) => k.toLowerCase());
  return list.filter((e) => {
    const hay = `${e.title ?? ""} ${e.organizer ?? ""} ${e.location ?? ""} ${e.description ?? ""}`.toLowerCase();
    if (name && !hay.includes(name)) return false;
    if (words.length && !words.some((w) => hay.includes(w))) return false;
    if (x.date) {
      let day = e.start_at_local?.slice(0, 10) ?? "";
      if (!day && e.start_at) {
        try {
          day = new Date(e.start_at).toLocaleDateString("en-CA", { timeZone: e.timezone || "UTC" });
        } catch {
          day = e.start_at.slice(0, 10);
        }
      }
      if (!day || day < x.date.start || day > x.date.end) return false;
    }
    return true;
  });
}

const Skeletons = () => (
  <Box sx={{ display: "flex", gap: 1.5, overflow: "hidden" }}>
    {Array.from({ length: 6 }, (_, i) => (
      <Shimmer key={i} sx={{ flexShrink: 0, width: { xs: 228, md: 254 }, height: { xs: 286, md: 301 }, borderRadius: "20px" }} />
    ))}
  </Box>
);

function EventCard(p: {
  external?: boolean;
  image?: string;
  title?: string;
  date: string;
  place?: string;
  paid?: boolean;
  mixer?: boolean;
  going: number;
  saved: boolean;
  busy: boolean;
  onOpen: () => void;
  onShare?: () => void;
  onMixer?: () => void;
  onGoing?: () => void;
  onPlace: () => void;
  onRsvp: () => void;
  onChat: () => void;
}) {
  return (
    <Box
      component="article"
      onClick={p.onOpen}
      sx={{ flexShrink: 0, width: { xs: 210, md: 236 }, p: 1, display: "flex", flexDirection: "column", cursor: "pointer", borderRadius: "20px", background: H.card, border: `1px solid ${H.line}`, transition: "border-color .2s, background .2s", "& .cover img": { transition: "transform .5s" }, "&:hover": { borderColor: "rgba(236,125,48,.55)", background: "#241D18" }, "&:hover .cover img": { transform: "scale(1.05)" } }}
    >
      <Box className="cover" sx={{ position: "relative", aspectRatio: "16 / 9", borderRadius: "14px", overflow: "hidden" }}>
        <Photo src={p.image} alt="" icon="ph:calendar-blank" />
        <Tag external={p.external} sx={{ position: "absolute", top: 8, left: 8 }} />
        {p.onShare && <IconBtn icon="ph:share-fat-fill" label="Share" size={32} onClick={p.onShare} sx={{ position: "absolute", top: 8, right: 8, background: "rgba(0,0,0,.65)" }} />}
        {p.mixer && p.onMixer && <MixerTag onClick={p.onMixer} />}
      </Box>
      <Box sx={{ px: 0.5, pt: 1.25, flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 0.6 }}>
        <ButtonBase onClick={(e) => { e.stopPropagation(); p.onOpen(); }} sx={{ display: "block", textAlign: "left", fontFamily: H.font, fontSize: 15, fontWeight: 700, color: "#fff", ...ellipsis }}>
          {p.title}
        </ButtonBase>
        <Box sx={{ display: "flex", gap: 0.6, fontSize: 12.5, color: H.soft, minWidth: 0 }}>
          <Icon icon="ph:calendar-blank-fill" width={14} color={H.orange} style={{ flexShrink: 0, marginTop: 2 }} />
          <Box sx={ellipsis}>{p.date}</Box>
        </Box>
        <PlaceLink text={p.place} onClick={p.onPlace} />
        <Box sx={{ minHeight: 24, display: "flex", alignItems: "center", gap: 1, fontSize: 12.5 }}>
          {!p.external && (
            <Box sx={{ px: 1, py: 0.25, borderRadius: 999, fontWeight: 800, fontSize: 11.5, color: p.paid ? H.orange : "#7ED08D", background: p.paid ? "rgba(236,125,48,.16)" : "rgba(92,174,107,.18)" }}>{p.paid ? "Paid" : "Free"}</Box>
          )}
          {p.going > 0 &&
            (p.onGoing ? (
              <ButtonBase onClick={(e) => { e.stopPropagation(); p.onGoing?.(); }} sx={{ fontFamily: H.font, fontSize: 12.5, fontWeight: 700, color: H.orange }}>{p.going} going ›</ButtonBase>
            ) : (
              <Box sx={{ color: H.mute }}>{p.going} going</Box>
            ))}
        </Box>
        <Box sx={{ mt: "auto", pt: 0.75, display: "flex", gap: 0.75, "&& > *": { flex: 1, height: 36, px: 0.5, fontSize: 13 } }}>
          <Btn kind={p.saved ? "outline" : "orange"} loading={p.busy} onClick={p.onRsvp}>{p.saved ? "Going" : "RSVP"}</Btn>
          <Btn kind="dark" onClick={p.onChat}>Group Chat</Btn>
        </Box>
      </Box>
    </Box>
  );
}
