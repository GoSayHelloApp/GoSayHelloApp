import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress } from "@mui/material";
import { Icon } from "@iconify/react";
import FlatPreferencesList from "../../ui/components/peopleCard/flatPreferencesList";
import { AISearchResult, Coords, FPConfig, homeApi, HomeApiError, Interest, MeetIntent, PeopleResponse, Person, Spotlight } from "../../services/home/homeApi";
import { activeCount, EMPTY_FP, fpParams, FPState, MAX_PICKS, picks } from "./findPeople";
import FiltersSheet from "./FiltersSheet";
import { useHome } from "./homeContext";
import { Btn, Chip, ellipsis, EmptyState, H, noScrollbar, Photo, SearchField, SectionTitle, Sheet, Shimmer, Strip, SuggestPanel, useClickAway } from "./homeUi";
import { proximityLabel, recents, walkMinutes } from "./homeUtils";
import { StoryPill, useStories } from "./stories";

const STORE = "nearby_search_recents_v1" as const;
/** people search types (search_type), same numbers as iOS */
const DEFAULT = -1;
const NAME = 0;
const INTEREST = 1;
const FIND = 9;
const RELATIONAL: Record<string, number> = { hometown: 2, college: 3, common: 4, similar_interests: 5, zodiac: 6, state: 7, country: 8 };
const NO_MATCH = { title: "No matches", subtitle: "Try different words — e.g. “live music”, “startup founders”" };
const MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface Search {
  type: number;
  tag: string;
}
interface Picker {
  title: string;
  subtitle?: string;
  list: Interest[];
  onPick: (name: string) => void;
}

export default function NearbyTab({ active }: { active: boolean }) {
  const home = useHome();
  const { fail, show, setStats, refreshCoords, needApp, openScreen } = home;
  const start = useRef(home.coords as Coords);
  const coords = useRef(start.current);
  if (home.coords) coords.current = home.coords;

  const [people, setPeople] = useState<Person[]>([]);
  const [meta, setMeta] = useState<PeopleResponse>({});
  const [loading, setLoading] = useState<"first" | "more" | "search" | null>("first");
  const [error, setError] = useState("");
  const [search, setSearch] = useState<Search>({ type: DEFAULT, tag: "" });
  const [text, setText] = useState("");
  const [fp, setFp] = useState<FPState>(EMPTY_FP);
  const [config, setConfig] = useState<FPConfig | null>(null);
  const [fpOff, setFpOff] = useState(false);
  const [intents, setIntents] = useState<MeetIntent[]>([]);
  const [spotlights, setSpotlights] = useState<Spotlight[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const [message, setMessage] = useState<typeof NO_MATCH | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const allInterests = FlatPreferencesList();
  const storyOf = useStories(active);
  const box = useClickAway<HTMLDivElement>(suggest, () => setSuggest(false));

  /* ------------------------------------------------------------- loading */

  const req = useRef(0);
  const page = useRef(1);
  /** what the list on screen was asked for, so "load more" repeats exactly that */
  const last = useRef<{ s: Search; fp: FPState; q: string }>({ s: { type: DEFAULT, tag: "" }, fp: EMPTY_FP, q: "" });
  const askSchool = useCallback(
    () =>
      show({
        title: "Add your school",
        message: "Add the schools you went to on your profile to find alumni nearby.",
        cancel: "Not now",
        confirm: "Edit profile",
        onConfirm: () => openScreen("/school?mode=edit"),
      }),
    [show, openScreen]
  );

  /** Loads page 1. `keepIfEmpty`: leave the current list alone when nobody is found (name search). */
  const load = useCallback(
    async (s: Search, state: FPState, q: string, keepIfEmpty = false): Promise<number> => {
      const id = ++req.current;
      setLoading(keepIfEmpty ? "search" : "first");
      if (!keepIfEmpty) setSearch(s);
      setError("");
      try {
        const r = await homeApi.people(coords.current, 1, s.type, s.tag, s.type === FIND ? fpParams(state, q) : undefined);
        if (id !== req.current) return -1;
        const list = r.PeoplesNearBy ?? [];
        setStats(r.user_stats);
        if (keepIfEmpty && !list.length) return 0;
        page.current = 1;
        last.current = { s, fp: state, q };
        setPeople(list);
        setMeta(r);
        setSearch(s);
        if (r.find_people_disabled) {
          setFpOff(true);
          setFp(EMPTY_FP);
          setSearch({ type: DEFAULT, tag: "" });
          last.current = { s: { type: DEFAULT, tag: "" }, fp: EMPTY_FP, q: "" };
        }
        if (r.needs_school) askSchool();
        return list.length;
      } catch (e) {
        if (id !== req.current) return -1;
        if (e instanceof HomeApiError && e.expired) fail(e);
        else if (keepIfEmpty) fail(e);
        else {
          setPeople([]);
          setMeta({});
          setSearch(s);
          setError((e as Error).message);
        }
        return -1;
      } finally {
        if (id === req.current) setLoading(null);
      }
    },
    [askSchool, fail, setStats]
  );

  const loadMore = useCallback(async () => {
    if (loading || page.current >= (meta.nearby_people_total_pages ?? 1)) return;
    const id = ++req.current;
    const { s, fp: state, q } = last.current;
    setLoading("more");
    try {
      const r = await homeApi.people(coords.current, page.current + 1, s.type, s.tag, s.type === FIND ? fpParams(state, q) : undefined);
      if (id !== req.current) return;
      page.current += 1;
      setPeople((p) => {
        const seen = new Set(p.map((x) => x.id));
        return [...p, ...(r.PeoplesNearBy ?? []).filter((x) => !seen.has(x.id))];
      });
    } catch (e) {
      if (id === req.current) {
        // stop asking for this list; the next search or refresh starts again
        setMeta((m) => ({ ...m, nearby_people_total_pages: page.current }));
        fail(e);
      }
    } finally {
      if (id === req.current) setLoading(null);
    }
  }, [loading, meta.nearby_people_total_pages, fail]);

  useEffect(() => {
    load({ type: DEFAULT, tag: "" }, EMPTY_FP, "");
    homeApi.discovery().then((r) => setIntents(r.meet_intents ?? []), () => undefined);
    homeApi.spotlights(coords.current).then((r) => setSpotlights(r.profiles ?? []), () => undefined);
    homeApi.findPeopleConfig().then((c) => (c.enabled === false ? setFpOff(true) : setConfig(c)), () => undefined);
  }, [load]);

  const more = useRef(loadMore);
  more.current = loadMore;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sentinel.current || !active) return;
    const o = new IntersectionObserver((e) => e[0].isIntersecting && more.current(), { rootMargin: "500px" });
    o.observe(sentinel.current);
    return () => o.disconnect();
  }, [active, people.length]);

  /* ------------------------------------------------------------ searching */

  const runFind = (state: FPState, q = text.trim()) => {
    setFp(state);
    setSuggest(false);
    if (activeCount(state) > 0) load({ type: FIND, tag: "" }, state, q);
    else {
      // no filters left → the plain Nearby list, like iOS (never a new search for the words in the bar)
      setText("");
      setMessage(null);
      load({ type: DEFAULT, tag: "" }, state, "");
    }
  };

  const runInterest = (name: string, record = true, field = name) => {
    setText(field);
    setSuggest(false);
    setPicker(null);
    if (record) recents.add(STORE, "interest", name);
    if (activeCount(fp) > 0) load({ type: FIND, tag: "" }, fp, name);
    else load({ type: INTEREST, tag: name }, fp, "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const runAI = async (query: string) => {
    const q = query.trim();
    if (!q) return;
    setText(q);
    setSuggest(false);
    setMessage(null);
    recents.add(STORE, "ai", q);
    const id = ++req.current;
    setLoading("search");
    let r: AISearchResult | null = null;
    try {
      r = await homeApi.aiPeople(q);
    } catch (e) {
      if (e instanceof HomeApiError && e.expired) fail(e);
    }
    if (id !== req.current) return;
    setLoading(null);
    const type = RELATIONAL[r?.intent ?? ""];
    if (r && type) {
      setFp(EMPTY_FP); // relational searches can't be combined with the filters
      const tag = r.zodiac_sign ?? r.college_name ?? r.hometown_city ?? r.state_name ?? r.country_name ?? "";
      load({ type, tag }, EMPTY_FP, "");
      return;
    }
    const matched = r?.matched ?? [];
    if (!matched.length) {
      setMessage(NO_MATCH);
      setSuggest(true);
    } else if (matched.length === 1) runInterest(matched[0].name, false, q);
    else setPicker({ title: q, list: matched, onPick: (n) => runInterest(n, false, q) });
  };

  const runName = async (q: string, state = fp) => {
    setSuggest(false);
    const found = await load({ type: NAME, tag: q }, state, "", true);
    if (found > 0) recents.add(STORE, "name", q);
    else if (found === 0) runAI(q); // nobody by that name → let AI read it
  };

  const submit = () => {
    const q = text.trim();
    setMessage(null);
    setSuggest(false);
    if (activeCount(fp) > 0) {
      if (q) recents.add(STORE, "name", q);
      return runFind(fp, q);
    }
    if (!q) return load({ type: DEFAULT, tag: "" }, fp, "");
    const low = q.toLowerCase();
    const match = (allInterests ?? []).find((i) => i.name.toLowerCase().startsWith(low));
    if (match) return runInterest(match.name, true, q);
    runName(q);
  };

  const clearText = () => {
    setText("");
    setMessage(null);
    setSuggest(false);
    if (activeCount(fp) > 0) runFind(fp, "");
    else if (search.type !== DEFAULT) load({ type: DEFAULT, tag: "" }, fp, "");
  };

  const typed = text.trim();
  const suggestions = useMemo(() => {
    const q = typed.toLowerCase();
    if (!q) return [];
    const names = (allInterests ?? []).map((i) => i.name);
    const first = names.filter((n) => n.toLowerCase().startsWith(q));
    return [...first, ...names.filter((n) => n.toLowerCase().includes(q) && !n.toLowerCase().startsWith(q))].slice(0, 4);
  }, [typed, allInterests]);

  /* -------------------------------------------------------------- actions */

  const openFilters = async () => {
    if (config?.categories?.length) return setFiltersOpen(true);
    try {
      const c = await homeApi.findPeopleConfig();
      setConfig(c);
      if (c.categories?.length) return setFiltersOpen(true);
    } catch (e) {
      if (e instanceof HomeApiError && e.expired) return fail(e);
    }
    show({ title: "Find your people", message: "Couldn't load filters. Please check your connection and try again." });
  };
  const toggleMine = (id: number) => {
    if (fp.interests.includes(id)) return runFind({ ...fp, interests: fp.interests.filter((x) => x !== id) });
    if (picks(fp) >= MAX_PICKS) return show({ title: "Find your people", message: `You can pick up to ${MAX_PICKS} interests.` });
    runFind({ ...fp, interests: [...fp.interests, id] });
  };
  const toggleAlumni = () => {
    if (fp.myAlumni) return runFind({ ...fp, myAlumni: false, sort: "common" });
    if (!config?.my_schools?.length) return askSchool();
    runFind({ ...fp, myAlumni: true, sort: "nearest" });
  };
  const refreshArea = async () => {
    setRefreshing(true);
    try {
      const c = await refreshCoords();
      if (!c) {
        show({ title: "Location is off", message: "Turn on location for GoSayHELLO to refresh the people around you." });
        return;
      }
      coords.current = c;
      try {
        await homeApi.refreshArea(c);
      } catch (e) {
        if (e instanceof HomeApiError && (e.code === 429 || e.expired)) return fail(e, "Refresh my area");
      }
      runFind(fp);
    } finally {
      setRefreshing(false);
    }
  };
  const openPerson = (p: Person) => {
    if (p.UserPreferences?.length) openScreen(`/user-profile/${p.id}`);
  };
  const connect = async (p: Person) => {
    const st = p.confirmation_status ?? -1;
    if (st === 1) return needApp(`Open the app to message ${p.name}.`);
    if (st === 0 && p.is_connection_requested) return;
    setBusyId(p.id);
    try {
      if (st === 0) await homeApi.waveBack(p.id);
      else await homeApi.wave(p.id);
      const next = st === 0 ? { confirmation_status: 1 } : { confirmation_status: 0, is_connection_requested: true };
      setPeople((l) => l.map((x) => (x.id === p.id ? { ...x, ...next } : x)));
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      if (/premium subscription for unlimited/i.test(m)) show({ title: "Alert", message: m, onConfirm: () => openScreen("/premium") });
      else fail(e);
    } finally {
      setBusyId(null);
    }
  };

  /* --------------------------------------------------------------- render */

  const isFind = search.type === FIND;
  const isDefault = search.type === DEFAULT;
  const shown = useMemo(() => {
    if (!isDefault) return people;
    const ids = new Set(spotlights.map((s) => s.id));
    return people.filter((p) => !ids.has(p.id));
  }, [people, spotlights, isDefault]);
  const total = meta.total_capped ?? people.length;
  const title = isFind
    ? total === 1
      ? "👥 1 person"
      : `👥 ${total}${meta.has_more && total >= 1000 ? "+" : ""} people`
    : isDefault
    ? "👥 Nearby"
    : "👥 Results";
  const n = activeCount(fp);
  const manyAll = fp.match === "all" && picks(fp) > 1;
  const mine = useMemo(() => {
    const s = new Set(home.myInterestIds);
    config?.my_interests?.forEach((i) => s.add(i.id));
    return s;
  }, [home.myInterestIds, config]);

  // like iOS: while searching or typing only the Find your people card and the people list stay
  const discovery = isDefault && !suggest && loading !== "search";
  const openSuggest = () => {
    if (suggest) return;
    setSuggest(true);
    window.scrollTo({ top: 0 });
  };

  return (
    <Box sx={{ display: "grid", gap: { xs: 2.25, md: 3 }, gridTemplateColumns: "minmax(0,1fr)" }}>
      {discovery && intents.length > 0 && (
        <Box component="section" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: "18px", background: H.panel, border: `1px solid ${H.line}` }}>
          <SectionTitle sx={{ fontSize: { xs: 18, md: 21 } }}>✨ Who would you like to meet today?</SectionTitle>
          <Box sx={{ mt: 0.5, mb: 1.5, fontSize: 14, color: H.mute }}>Tap a suggestion or search for anything you’re into.</Box>
          <Strip label="Suggestions" gap={1.25}>
            {intents.map((m) => {
              const list = m.a_z?.length ? m.a_z : m.most_popular ?? [];
              return (
                <ButtonBase
                  key={m.id}
                  onClick={() =>
                    list.length === 1
                      ? runInterest(list[0].name)
                      : setPicker({ title: m.name, subtitle: "Pick what you’re into", list, onPick: (x) => runInterest(x) })
                  }
                  sx={{ flex: "1 0 112px", maxWidth: 160, height: 96, p: 1, flexDirection: "column", gap: 0.75, borderRadius: "16px", background: "rgba(255,255,255,.07)", border: `1px solid ${H.line}`, fontFamily: H.font, fontSize: 13, fontWeight: 700, lineHeight: 1.2, transition: "transform .2s, border-color .2s, background .2s", "&:hover": { transform: "translateY(-3px)", borderColor: H.orange, background: "rgba(236,125,48,.12)" }, "&:focus-visible": { outline: `2px solid ${H.orange}` } }}
                >
                  <span style={{ fontSize: 28 }}>{m.emoji}</span>
                  {m.name}
                </ButtonBase>
              );
            })}
          </Strip>
        </Box>
      )}

      <Box component="section" sx={{ position: "relative", zIndex: 5, p: { xs: 2, md: 2.5 }, borderRadius: "18px", background: "linear-gradient(140deg, rgba(236,125,48,.10), rgba(255,255,255,.045) 45%)", border: `1px solid ${H.line}` }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1.75 }}>
          <SectionTitle sx={{ fontSize: { xs: 18, md: 21 } }}>🤝 Find your people</SectionTitle>
          {!fpOff && (
            <ButtonBase onClick={openFilters} sx={{ height: 36, px: 1.75, gap: 0.75, borderRadius: 999, fontFamily: H.font, fontWeight: 700, fontSize: 14, background: H.chip, color: n ? H.orange : "#fff", border: `1px solid ${n ? H.orange : H.chipLine}`, "&:hover": { borderColor: H.orange } }}>
              <Icon icon="ph:sliders-horizontal-bold" width={17} />
              {n ? `Filters (${n})` : "Filters"}
            </ButtonBase>
          )}
        </Box>
        <Box ref={box} sx={{ position: "relative" }}>
          <SearchField
            value={text}
            placeholder="Search people, interest, careers…"
            onChange={(v) => {
              setText(v);
              setMessage(null);
              openSuggest();
            }}
            onFocus={openSuggest}
            onSubmit={submit}
            onClear={clearText}
          />
          {suggest && (
            <SuggestPanel
              embedded
              store={STORE}
              query={typed}
              rows={suggestions}
              message={message}
              onRow={(l) => runInterest(l)}
              onAI={runAI}
              onRecent={(r) => {
                setText(r.label);
                if (r.kind === "ai") runAI(r.label);
                else if (r.kind === "interest") runInterest(r.label);
                else if (n > 0) runFind(fp, r.label);
                else runName(r.label);
              }}
            />
          )}
        </Box>
        {!fpOff && !suggest && (
          <>
            <Box sx={{ mt: 2, mb: 1, fontSize: 13, fontWeight: 700, color: H.mute }}>Your preferences</Box>
            <Box sx={{ display: "flex", gap: 1, overflowX: { xs: "auto", md: "visible" }, flexWrap: { md: "wrap" }, minHeight: 34, ...noScrollbar }}>
              {config?.my_interests?.map((i) => (
                <Chip key={i.id} on={fp.interests.includes(i.id)} onClick={() => toggleMine(i.id)}>{i.name}</Chip>
              ))}
              {config && !config.my_interests?.length && <Box sx={{ fontSize: 14, color: H.mute }}>Add interests to your profile to see them here</Box>}
            </Box>
            <Box sx={{ mt: 2, display: "flex", gap: 1.25, "&& > *": { flex: { xs: 1, md: "0 0 220px" }, minWidth: 0, px: { xs: 0.5, sm: 2 }, fontSize: { xs: 12.5, sm: 14 }, "@media (max-width:349px)": { fontSize: 11 } } }}>
              <Btn kind={fp.myAlumni ? "orange" : "dark"} onClick={toggleAlumni}>🎓&nbsp; My alumni nearby</Btn>
              <Btn kind="dark" loading={refreshing} onClick={refreshArea}>📍&nbsp; Refresh my area</Btn>
            </Box>
          </>
        )}
      </Box>

      {discovery && spotlights.length > 0 && (
        <Box component="section">
          <SectionTitle sx={{ mb: 1.25 }}>🌟 Spotlights</SectionTitle>
          <Strip label="Spotlights">
            {spotlights.map((s) => (
              <SpotlightCard key={s.id} s={s} story={storyOf(s.id)} onClick={() => openScreen(s.id === home.userId ? "/profile" : `/user-profile/${s.id}`)} />
            ))}
          </Strip>
        </Box>
      )}

      <Box component="section" aria-busy={!!loading}>
        {!suggest && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5 }}>
            <SectionTitle>{title}</SectionTitle>
            {loading === "search" && <CircularProgress size={20} sx={{ color: H.orange }} />}
          </Box>
        )}
        {loading === "first" ? (
          <PeopleGrid>{Array.from({ length: 6 }, (_, i) => <Shimmer key={i} sx={{ height: 168 }} />)}</PeopleGrid>
        ) : error ? (
          <EmptyState title="Couldn't load people" text={error} action="Try again" onAction={() => load(search, fp, last.current.q || (isFind ? typed : ""))} />
        ) : !shown.length && page.current >= (meta.nearby_people_total_pages ?? 1) ? (
          <EmptyState
            title="🔎 No one matches yet"
            text={manyAll ? "Nobody has all of your picks. Match any shows people who share at least one." : isDefault ? "No one is around you right now. Try Refresh my area." : "Try removing a filter or searching for something broader."}
            action={manyAll ? "Switch to Match any" : isFind ? "Clear filters" : isDefault ? undefined : "Clear search"}
            onAction={() => {
              if (manyAll) return runFind({ ...fp, match: "any" });
              setText("");
              runFind(EMPTY_FP, "");
            }}
          />
        ) : (
          <PeopleGrid dim={loading === "search"}>
            {shown.map((p) => (
              <PersonCard key={p.id} p={p} story={storyOf(p.id)} find={isFind} mine={mine} busy={busyId === p.id} onOpen={() => openPerson(p)} onConnect={() => connect(p)} onInterest={(x) => runInterest(x)} />
            ))}
          </PeopleGrid>
        )}
        <div ref={sentinel} />
        {loading === "more" && (
          <Box sx={{ py: 4, display: "grid", placeItems: "center" }}>
            <CircularProgress size={30} sx={{ color: H.orange }} />
          </Box>
        )}
      </Box>

      {config && <FiltersSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} config={config} state={fp} onApply={(s) => runFind(s)} />}
      <InterestPicker picker={picker} onClose={() => setPicker(null)} />
    </Box>
  );
}

const PeopleGrid = ({ children, dim }: { children: React.ReactNode; dim?: boolean }) => (
  <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(auto-fill, minmax(350px, 1fr))" }, opacity: dim ? 0.55 : 1, transition: "opacity .2s" }}>
    {children}
  </Box>
);

/** White on people cards; black and above the name on Spotlight cards */
const PlayDot = ({ size, dark }: { size: number; dark?: boolean }) => (
  <Box aria-label="Has a voice intro" role="img" sx={{ position: "absolute", right: dark ? 8 : 6, bottom: dark ? 36 : 6, width: size, height: size, borderRadius: "50%", display: "grid", placeItems: "center", background: dark ? "#000" : "#fff", color: H.orange, boxShadow: "0 2px 8px rgba(0,0,0,.4)" }}>
    <Icon icon="ph:play-fill" width={size * 0.5} />
  </Box>
);

function SpotlightCard({ s, story, onClick }: { s: Spotlight; story?: string; onClick: () => void }) {
  const name = `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim();
  const winner = !!s.is_winner_of_month && !!s.winner_month && s.winner_month <= 12;
  return (
    <Box sx={{ position: "relative", flexShrink: 0 }}>
      <ButtonBase
        aria-label={name}
        onClick={onClick}
        sx={{ position: "relative", display: "block", width: { xs: 150, md: 172 }, height: { xs: 180, md: 212 }, borderRadius: "18px", overflow: "hidden", border: `1px solid ${winner ? H.orange : "#383838"}`, "& img": { transition: "transform .5s" }, "&:hover img": { transform: "scale(1.06)" }, "&:focus-visible": { outline: `2px solid ${H.orange}` } }}
      >
        <Photo src={s.picture} alt="" />
        <Box sx={{ position: "absolute", inset: 0, background: "linear-gradient(transparent 50%, rgba(0,0,0,.88))" }} />
        {winner && (
          <Box sx={{ position: "absolute", top: story ? 58 : 8, left: 8, display: "flex", alignItems: "center", gap: 0.5, px: 1, py: 0.5, borderRadius: 999, background: "linear-gradient(90deg,#FFC83D,#EC7D30)", color: "#231400", fontFamily: H.font, fontSize: 11, fontWeight: 800 }}>
            <Icon icon="ph:trophy-fill" width={13} /> $500 · {MONTHS[s.winner_month ?? 0]} {s.winner_year ?? ""}
          </Box>
        )}
        <Box sx={{ position: "absolute", left: 12, right: 12, bottom: 11, textAlign: "left", fontFamily: H.font, fontSize: 15, fontWeight: 700, color: "#fff", ...ellipsis }}>{name}</Box>
        {s.audio_url === "1" && <PlayDot dark size={30} />}
      </ButtonBase>
      {story && (
        <Box sx={{ position: "absolute", top: 8, left: 8, display: "flex" }}>
          <StoryPill badge slug={story} name={name} />
        </Box>
      )}
    </Box>
  );
}

function PersonCard({ p, story, find, mine, busy, onOpen, onConnect, onInterest }: { p: Person; story?: string; find: boolean; mine: Set<number>; busy: boolean; onOpen: () => void; onConnect: () => void; onInterest: (n: string) => void }) {
  const minutes = walkMinutes(p.distance);
  const near = proximityLabel(minutes);
  const st = p.confirmation_status ?? -1;
  const extra = find ? (p.schools_in_common?.[0]?.name ? `🎓 ${p.schools_in_common[0].name}` : p.headline) : "";
  const tags = [...(p.UserPreferences ?? [])].sort((a, b) => Number(mine.has(b.preference_type_id)) - Number(mine.has(a.preference_type_id)));
  const [kind, label] =
    st === 1 ? (["green", "Message"] as const) : st === 0 ? (p.is_connection_requested ? (["dark", "You Waved"] as const) : (["purple", "Wave Back"] as const)) : (["orange", "Wave"] as const);
  return (
    <Box
      component="article"
      onClick={onOpen}
      sx={{ p: 1.5, minWidth: 0, borderRadius: "20px", background: H.card, border: `1px solid ${H.line}`, cursor: tags.length ? "pointer" : "default", transition: "transform .2s, border-color .2s, box-shadow .2s", "&:hover": { transform: "translateY(-2px)", borderColor: "rgba(236,125,48,.5)", boxShadow: "0 14px 34px rgba(0,0,0,.5)" } }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.75 }}>
        <Box sx={{ position: "relative", width: 84, height: 84, flexShrink: 0 }}>
          <Photo src={p.image} alt="" sx={{ borderRadius: "18px" }} />
          {p.audio_url === "1" && <PlayDot size={24} />}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <ButtonBase onClick={(e) => { e.stopPropagation(); onOpen(); }} sx={{ minWidth: 0, display: "block", fontFamily: H.font, fontSize: 16.5, fontWeight: 700, color: "#fff", textAlign: "left", borderRadius: 1, ...ellipsis, "&:focus-visible": { outline: `2px solid ${H.orange}` } }}>
              {p.name}
            </ButtonBase>
            {p.is_business_profile === 1 && <Icon icon="ph:briefcase-fill" width={17} color={H.orange} aria-label="Business" style={{ flexShrink: 0 }} />}
          </Box>
          {near && <Box sx={{ mt: 0.4, fontSize: 13.5, fontWeight: 700, color: H.orange }}>{near}</Box>}
          <Box sx={{ mt: 0.3, fontSize: 13.5, color: H.mute, ...ellipsis }}>{(find && p.distance_label) || `${minutes} minute walk`}</Box>
          {extra && <Box sx={{ mt: 0.3, fontSize: 13, color: H.soft, ...ellipsis }}>{extra}</Box>}
        </Box>
        <Btn kind={kind} loading={busy} disabled={label === "You Waved"} onClick={onConnect} sx={{ minWidth: 104, height: 42 }}>{label}</Btn>
      </Box>
      {(story || tags.length > 0) && (
        <Box sx={{ mt: 1.5, display: "flex", alignItems: "center", gap: 1, overflowX: "auto", ...noScrollbar, maskImage: "linear-gradient(90deg,#000 90%,transparent)" }}>
          {story && <StoryPill slug={story} name={p.name} />}
          {tags.map((t) => (
            <Chip key={t.preference_type_id} small mine={mine.has(t.preference_type_id)} onClick={() => onInterest(t.preference_type)}>{t.preference_type}</Chip>
          ))}
          <Box sx={{ flex: "0 0 20px" }} />
        </Box>
      )}
    </Box>
  );
}

function InterestPicker({ picker, onClose }: { picker: Picker | null; onClose: () => void }) {
  const [q, setQ] = useState("");
  const kept = useRef<Picker | null>(null);
  if (picker) kept.current = picker; // keep the content while the sheet slides out
  useEffect(() => setQ(""), [picker]);
  const list = (kept.current?.list ?? [])
    .filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet open={!!picker} onClose={onClose} title={kept.current?.title} subtitle={kept.current?.subtitle ?? "Pick what you’re into"}>
      <Box sx={{ display: "flex" }}>
        <SearchField value={q} onChange={setQ} onClear={() => setQ("")} placeholder="Search interests" height={44} />
      </Box>
      <Box sx={{ mt: 2.25, mb: 1.25, fontSize: 13, fontWeight: 700, color: H.mute }}>All {kept.current?.title} · A–Z</Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {list.map((i) => (
          <Chip key={i.id} onClick={() => picker?.onPick(i.name)}>
            {i.name}
            {!!i.user_count && <Box component="span" sx={{ color: H.orange, fontWeight: 700 }}>{i.user_count}</Box>}
          </Chip>
        ))}
        {!list.length && <Box sx={{ color: H.mute, py: 2 }}>No matches</Box>}
      </Box>
    </Sheet>
  );
}
