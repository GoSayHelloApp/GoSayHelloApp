import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress } from "@mui/material";
import { Icon } from "@iconify/react";
import helloToken from "../../assets/hello-token.png";
import { useSignedInUser } from "../../components/auth/AccountMenu";
import { homeApi, HomeApiError } from "../../services/home/homeApi";
import { Profile, profileApi, ProfileInfo, ProfilePhoto, Song } from "../../services/profile/profileApi";
import { useHome } from "../home-tab/homeContext";
import { Strip } from "../home-tab/homeUi";
import { proximityLabel, walkMinutes } from "../home-tab/homeUtils";
import { useStories } from "../home-tab/stories";
import { useOnline } from "./online";
import { EventsTab } from "./ProfileEvents";
import { MusicSection } from "./ProfileMusic";
import { ConnectionsScreen, PeopleQuery, PeopleScreen, ReportScreen } from "./ProfilePeople";
import { PlaylistsTab } from "./ProfilePlaylists";
import { PostsTab } from "./ProfilePosts";
import { useWhenReady } from "./ready";
import { ActionSheet, BigButton, FullImage, fullName, MenuAction, oneLine, P, Pic, press, Retry } from "./profileUi";

/**
 * Profile of the signed-in user or of another member: one screen for both, in the same order,
 * colours and sizes as iOS (UserProfile/ProfilePremiumUI.swift).
 */
const TABS = ["Posts", "Events", "Playlists"];
/** as wide as Home: together with the 20px page margin this lines up with the header */
const COLUMN = { width: "100%", maxWidth: 1320, mx: "auto", boxSizing: "border-box", px: { xs: 0, sm: "4px", lg: "20px" } } as const;
const PAD = { px: `${P.margin}px` };

interface Props {
  id: number;
  /** on screen now (not under an event that opened from it) */
  active: boolean;
  /** undefined = no back button (my own profile from the tab bar) */
  onBack?: () => void;
  /** width of the side menu on wide screens */
  rail: number;
}

export default function ProfileView({ id, active, onBack, rail }: Props) {
  const home = useHome();
  const { fail, show, openScreen, directions } = home;
  const whenReady = useWhenReady();
  const mine = id === home.userId;
  const me = useSignedInUser();
  const [data, setData] = useState<Profile | null>(null);
  const [photos, setPhotos] = useState<ProfilePhoto[]>([]);
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [songs, setSongs] = useState<Song[]>([]);
  const [tab, setTab] = useState(0);
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  const [busy, setBusy] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuAction[] | null>(null);
  const [people, setPeople] = useState<PeopleQuery | null>(null);
  const [connections, setConnections] = useState(false);
  const [report, setReport] = useState(false);
  const [solid, setSolid] = useState(0);
  const loading = useRef(false);
  const alive = useRef(true);
  const slug = useStories(active)(id);
  const online = useOnline(home.userId, id, active && !mine, true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(
    async (p: number) => {
      if (loading.current) return;
      loading.current = true;
      setError("");
      setLoadingMore(p > 1);
      try {
        const r = await profileApi.get(id, p);
        if (!alive.current) return;
        if (p === 1) setData(r);
        setPhotos((l) => {
          const old = p === 1 ? [] : l;
          const have = new Set(old.map((x) => x.id));
          return [...old, ...(r.ListOfImages ?? []).filter((x) => !have.has(x.id))];
        });
        setPage(p);
      } catch (e) {
        if (!alive.current) return;
        if (e instanceof HomeApiError && e.expired) fail(e);
        setError((e as Error).message);
      } finally {
        loading.current = false;
        if (alive.current) setLoadingMore(false);
      }
    },
    [id, fail]
  );
  useEffect(() => {
    load(1);
  }, [load]);

  const hasAudio = data?.audio_url === "1";
  useEffect(() => {
    if (!hasAudio) return setSongs([]);
    let live = true;
    profileApi.songs(id).then((l) => live && setSongs(l), () => undefined);
    return () => {
      live = false;
    };
  }, [id, hasAudio]);

  /* the name fades in at the top while the page scrolls from 160 to 240 */
  useEffect(() => {
    if (!active) return;
    const on = () => setSolid(Math.min(1, Math.max(0, (window.scrollY - 160) / 80)));
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [active]);

  const name = fullName(data ?? (mine ? me : null)) || "—";
  useEffect(() => {
    if (active) document.title = name === "—" ? "GoSayHELLO" : `${name} · GoSayHELLO`;
  }, [active, name]);

  const patch = (p: Partial<Profile>) => setData((d) => d && { ...d, ...p });
  const changePhoto = useCallback((photoId: number, p: Partial<ProfilePhoto> | null) => {
    setPhotos((l) => (p ? l.map((x) => (x.id === photoId ? { ...x, ...p } : x)) : l.filter((x) => x.id !== photoId)));
    if (!p) setData((d) => d && { ...d, no_of_post: Math.max(0, (d.no_of_post ?? 0) - 1) });
  }, []);

  /* ------------------------------------------------------------- actions */

  const run = async (key: string, call: () => Promise<unknown>, done: Partial<Profile>) => {
    setBusy(key);
    try {
      await call();
      patch(done);
    } catch (e) {
      const m = (e as Error).message;
      if (/premium subscription for unlimited/i.test(m)) show({ title: "Alert", message: m, onConfirm: () => openScreen("/premium") });
      else fail(e);
    } finally {
      setBusy("");
    }
  };
  const wave = () => run("wave", () => homeApi.wave(id), { confirmation_status: 0, is_connection_requested: true });
  const accept = () => run("accept", () => homeApi.waveBack(id), { confirmation_status: 1 });
  const disconnect = () => run("remove", () => profileApi.removeConnection(id), { confirmation_status: 2, is_connection_requested: false });
  const blocked = !mine && data?.is_block === 1;
  const block = () =>
    show({
      title: "Alert",
      message: blocked ? "Are you sure you want to unblock this user." : "Are you sure you want to block this user.",
      cancel: "No",
      confirm: "Yes",
      onConfirm: async () => {
        setBusy("block");
        try {
          const r = await profileApi.setBlocked(id, !blocked);
          patch({ is_block: blocked ? 0 : 1 });
          show({ title: "Alert", message: r.message || (blocked ? "The user has been unblocked successfully." : "blocked user successfully") });
        } catch (e) {
          fail(e);
        } finally {
          setBusy("");
        }
      },
    });
  const more = () =>
    setMenu([
      { label: blocked ? "Unblock" : "Block", danger: true, run: block },
      data?.is_user_reported === 1 ? { label: "Reported", disabled: true, run: () => undefined } : { label: "Report", run: () => setReport(true) },
    ]);

  const status = data?.confirmation_status ?? -1;
  const off = !!busy;
  let actions: ReactNode = null;
  if (!mine && data) {
    if (blocked) actions = <BigButton kind="plainGlow" loading={busy === "block"} onClick={block}>Unblock</BigButton>;
    else if (status === 1)
      actions = (
        <>
          <BigButton kind="green" onClick={() => home.needApp(`Open the app to message ${name}.`)}>Message</BigButton>
          <BigButton kind="plain" loading={busy === "remove"} disabled={off} onClick={disconnect}>Disconnect</BigButton>
        </>
      );
    else if (status === 0 && data.is_connection_requested) actions = <BigButton kind="plainGlow" loading={busy === "remove"} disabled={off} onClick={disconnect}>Cancel Wave</BigButton>;
    else if (status === 0)
      actions = (
        <>
          <BigButton kind="black" loading={busy === "accept"} disabled={off} onClick={accept}>Accept</BigButton>
          <BigButton kind="plain" loading={busy === "remove"} disabled={off} onClick={disconnect}>Decline</BigButton>
        </>
      );
    else actions = <BigButton kind="wave" loading={busy === "wave"} disabled={off} onClick={wave}>Wave</BigButton>;
  }

  const rows = useMemo(
    () => (data ? aboutRows(data, mine, {
            people: (q) => whenReady(q.kind === "school" ? "school" : "address", () => setPeople(q)),
            map: (latitude, longitude) => whenReady("address", () => directions({ latitude, longitude })),
          }) : []),
    [data, mine, directions, whenReady]
  );

  /* -------------------------------------------------------------- render */

  const cover = data?.cover_image ?? (mine ? (me as Profile | null)?.cover_image : undefined);
  const avatar = data?.profile_image ?? (mine ? me?.profile_image : undefined);
  const wallet = !!data?.PersonalInformation?.WalletInformation?.address;
  const minutes = !mine && !blocked && data?.distance != null && data.distance >= 0 ? walkMinutes(data.distance) : null;
  const tier = minutes === null ? "" : proximityLabel(minutes);
  const pages = data?.total_pages ?? 1;
  const pick = (i: number) => {
    setTab(i);
    setSeen((s) => (s.has(i) ? s : new Set(s).add(i)));
  };

  const back = onBack && (
    <Glass icon="ph:caret-left-bold" label="Back" onClick={onBack} />
  );
  // another member's profile waits for the data, my own shows right away
  if (!data && !mine)
    return (
      <Box sx={{ position: "relative", minHeight: "100dvh", background: P.canvas, color: P.ink900, fontFamily: P.font }}>
        <Box sx={{ position: "absolute", p: `calc(12px + env(safe-area-inset-top)) ${P.margin}px` }}>{back}</Box>
        <Box sx={{ minHeight: "80dvh", display: "grid", placeItems: "center" }}>
          {error ? <Retry text={error} onClick={() => load(1)} /> : <CircularProgress aria-label="Loading profile" sx={{ color: P.accent }} />}
        </Box>
      </Box>
    );

  return (
    <Box sx={{ position: "relative", minHeight: "100dvh", background: P.canvas, color: P.ink900, fontFamily: P.font, colorScheme: "dark", pb: "calc(130px + env(safe-area-inset-bottom))" }}>
      {/* name bar while scrolling */}
      <Box
        aria-hidden={solid < 0.5}
        sx={{ position: "fixed", zIndex: 12, top: { xs: 0, md: 96 }, right: 0, left: { xs: 0, md: rail }, height: "calc(52px + env(safe-area-inset-top))", pt: "env(safe-area-inset-top)", boxSizing: "border-box", display: "grid", placeItems: "center", background: "rgba(18,14,11,.82)", backdropFilter: "blur(20px)", borderBottom: `1px solid ${P.line}`, pointerEvents: "none" }}
        style={{ opacity: solid }}
      >
        <Box sx={{ maxWidth: "80%", fontSize: 17, fontWeight: 600, ...oneLine }}>{name}</Box>
      </Box>

      {/* cover */}
      <Box sx={{ position: "relative", height: { xs: 280, md: 320 }, width: { md: "calc(100% - 48px)", lg: "calc(100% - 80px)" }, maxWidth: { md: 1240 }, mx: "auto", top: { md: 16 }, mb: { md: 2 }, borderRadius: { md: "24px" }, overflow: "hidden", background: P.surface2 }}>
        {cover ? (
          <ButtonBase aria-label="Open cover photo" onClick={() => setImage(cover)} sx={{ position: "absolute", inset: 0, width: 1, height: 1 }}>
            <Pic src={cover} />
          </ButtonBase>
        ) : (
          // no cover uploaded: a soft, blurred version of the profile photo on brand orange
          <Box aria-hidden sx={{ position: "absolute", inset: 0, overflow: "hidden", background: `linear-gradient(135deg, ${P.accent}, #5A2A10)` }}>
            {avatar && <Box component="img" src={avatar} alt="" sx={{ width: 1, height: 1, objectFit: "cover", filter: "blur(28px) saturate(1.2)", transform: "scale(1.2)", opacity: 0.8 }} />}
          </Box>
        )}
        <Box aria-hidden sx={{ position: "absolute", inset: "auto 0 0 0", height: 140, pointerEvents: "none", background: "linear-gradient(transparent, rgba(0,0,0,.55))" }} />
        <Box sx={{ px: { xs: "20px", sm: "24px", md: "20px" }, position: "relative", pt: "calc(12px + env(safe-area-inset-top))", display: "flex", gap: 1.25, pointerEvents: "none", "& > button": { pointerEvents: "auto" } }}>
          {back}
          <Box sx={{ flex: 1 }} />
          {mine ? (
            <>
              <Glass icon="ph:note-pencil-bold" label="Edit profile" onClick={() => openScreen("/settings")} />
              <Glass icon="ph:gear-six-fill" label="Settings" onClick={() => openScreen("/settings")} />
            </>
          ) : (
            <Glass icon="ph:dots-three-bold" label="More" onClick={more} />
          )}
        </Box>
      </Box>

      <Box sx={COLUMN}>
        {/* photo, name, distance, online */}
        <Box sx={{ ...PAD, position: "relative", mt: "-56px" }}>
          <Box sx={{ position: "relative", width: 104, height: 104, ml: { md: 3 } }}>
            <ButtonBase aria-label="Open profile photo" onClick={() => avatar && setImage(avatar)} sx={{ width: 1, height: 1, boxSizing: "border-box", borderRadius: "50%", overflow: "hidden", border: "4px solid #fff", background: P.surface2, boxShadow: "0 8px 20px rgba(0,0,0,.45)", ...press }}>
              <Pic src={avatar} icon="ph:user-fill" sx={{ borderRadius: "50%" }} />
            </ButtonBase>
            {online && !blocked && (
              <Box
                aria-hidden
                sx={{ position: "absolute", right: 4, bottom: 4, width: 14, height: 14, boxSizing: "border-box", borderRadius: "50%", border: `3px solid ${P.canvas}`, background: online === "online" ? P.sage : P.offline, ...(online === "online" && { "&::before": { content: '""', position: "absolute", inset: 0, borderRadius: "50%", background: P.sage, animation: "gshPulse 1.8s ease-out infinite" }, "@keyframes gshPulse": { from: { transform: "scale(1)", opacity: 0.6 }, to: { transform: "scale(2.2)", opacity: 0 } }, "@media (prefers-reduced-motion: reduce)": { "&::before": { animation: "none" } } }) }}
              />
            )}
          </Box>
          <Box component="h1" sx={{ m: 0, mt: 1.75, fontSize: 28, fontWeight: 600, lineHeight: 1.2, letterSpacing: "-.01em", ...oneLine }}>{name}</Box>
          {tier && <Box sx={{ mt: 0.5, fontSize: 13, fontWeight: 600, color: P.accent }}>{tier}</Box>}
          {minutes !== null && <Box sx={{ mt: 0.5, fontSize: 13, color: P.ink500 }}>{minutes} min walk</Box>}
          {online && !blocked && (
            <Box role="status" sx={{ mt: 0.75, display: "flex", alignItems: "center", gap: 0.75, fontSize: 12, fontWeight: 500, color: online === "online" ? P.sage : P.ink500 }}>
              <Box sx={{ width: 6, height: 6, borderRadius: "50%", background: online === "online" ? P.sage : P.ink300 }} />
              {online === "online" ? "Online now" : "Offline"}
            </Box>
          )}
        </Box>

        {mine && !data ? (
          error ? <Retry text={error} onClick={() => load(1)} /> : <Box sx={{ py: 8, display: "grid", placeItems: "center" }}><CircularProgress sx={{ color: P.accent }} /></Box>
        ) : (
          data && (
            <>
              {!blocked && !!data.UserPreferences?.length && <Box sx={{ mt: 1.25 }}><Interests list={data.UserPreferences} /></Box>}
              {!blocked && !!songs.length && <Box sx={{ mt: 1.75 }}><MusicSection songs={songs} owner={name} /></Box>}
              {(actions || (slug && !blocked)) && (
                <Box sx={{ ...PAD, mt: 1.75, display: "grid", gap: 1.25 }}>
                  {actions && <Box sx={{ display: "flex", gap: 1.5 }}>{actions}</Box>}
                  {slug && !blocked && (
                    <BigButton kind="black" icon="ph:book-open-fill" onClick={() => window.open(`https://gosayhello.io/mag/stories/${encodeURIComponent(slug)}`, "_blank", "noopener")}>
                      View Mag
                    </BigButton>
                  )}
                </Box>
              )}
              {!blocked && (
                <>
                  {!!rows.length && <About rows={rows} />}
                  <Box sx={{ ...PAD, mt: 1.25 }}>
                    <Box sx={{ height: 96, display: "flex", alignItems: "center", borderRadius: "20px", background: P.surface2, border: `1px solid ${P.line}`, "& > * + *": { position: "relative", "&::before": { content: '""', position: "absolute", left: 0, top: "50%", mt: "-20px", width: "1px", height: 40, background: "rgba(255,255,255,.14)" } } }}>
                      <Stat label="Posts" value={data.no_of_post} onClick={() => pick(0)} />
                      <Stat label="Connections" value={data.no_of_connection} accent={mine} onClick={mine ? () => whenReady("connections", () => setConnections(true)) : undefined} />
                      {wallet ? (
                        <StatBox label="Send HELLO tokens" onClick={mine ? undefined : () => openScreen("/wallet")}>
                          <Box component="img" src={helloToken} alt="HELLO tokens" sx={{ width: 48, height: 48, borderRadius: "50%" }} />
                        </StatBox>
                      ) : (
                        <Stat label="HELLO" />
                      )}
                    </Box>
                  </Box>

                  <Box role="tablist" aria-label="Profile" sx={{ mt: 2.25, height: 56, display: "flex", borderBottom: `1px solid ${P.line}` }}>
                    {TABS.map((t, i) => (
                      <ButtonBase
                        key={t}
                        role="tab"
                        aria-selected={tab === i}
                        onClick={() => pick(i)}
                        sx={{ flex: 1, height: 56, fontFamily: P.font, fontSize: 16, fontWeight: tab === i ? 600 : 500, color: tab === i ? P.ink900 : P.ink500, "&:hover": { color: P.ink900 }, "&:focus-visible": { outline: `2px solid ${P.accent}`, outlineOffset: -4 } }}
                      >
                        <Box component="span" sx={{ position: "relative", height: 56, minWidth: 30, display: "grid", placeItems: "center", "&::after": { content: '""', position: "absolute", left: 0, right: 0, bottom: -1, height: 3, borderRadius: 2, background: P.accent, transform: `scaleX(${tab === i ? 1 : 0})`, transition: "transform .25s" } }}>{t}</Box>
                      </ButtonBase>
                    ))}
                  </Box>
                  <Box role="tabpanel" aria-label="Posts" hidden={tab !== 0} sx={{ pt: 1.25, px: { md: `${P.margin}px` } }}>
                    <PostsTab photos={photos} mine={mine} page={page} more={page < pages && !error} onMore={() => load(page + 1)} onChange={changePhoto} />
                  </Box>
                  <Box role="tabpanel" aria-label="Events" hidden={tab !== 1}>{seen.has(1) && <EventsTab userId={id} mine={mine} />}</Box>
                  <Box role="tabpanel" aria-label="Playlists" hidden={tab !== 2}>{seen.has(2) && <PlaylistsTab userId={id} mine={mine} owner={name} />}</Box>
                  {tab !== 0 ? null : error ? (
                    <Retry text="Couldn't load more" onClick={() => load(page + 1)} />
                  ) : (
                    (loadingMore || page >= pages) && (
                      <Box role="status" sx={{ height: 64, display: "flex", alignItems: "center", justifyContent: "center", gap: 1, fontSize: 13, color: P.ink500 }}>
                        {loadingMore && <CircularProgress size={16} sx={{ color: P.accent }} />}
                        {loadingMore ? "Loading more…" : "You're all caught up"}
                      </Box>
                    )
                  )}
                </>
              )}
            </>
          )
        )}
      </Box>

      <FullImage src={image} onClose={() => setImage(null)} />
      <ActionSheet actions={menu} onClose={() => setMenu(null)} />
      <PeopleScreen query={people} onClose={() => setPeople(null)} />
      {mine && <ConnectionsScreen open={connections} onClose={() => setConnections(false)} />}
      {!mine && <ReportScreen userId={report ? id : null} onClose={() => setReport(false)} onReported={() => patch({ is_user_reported: 1 })} />}
    </Box>
  );
}

/* ------------------------------------------------------------------ pieces */

const Glass = ({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) => (
  <ButtonBase aria-label={label} title={label} onClick={onClick} sx={{ width: 44, height: 44, borderRadius: "50%", color: P.ink900, background: "rgba(18,14,11,.55)", backdropFilter: "blur(14px)", border: "1px solid rgba(255,255,255,.25)", boxShadow: P.floatShadow, "&:hover": { background: "rgba(18,14,11,.8)" }, ...press }}>
    <Icon icon={icon} width={21} />
  </ButtonBase>
);

function StatBox({ children, label, onClick }: { children: ReactNode; label?: string; onClick?: () => void }) {
  const sx = { flex: 1, minWidth: 0, height: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0.5, fontFamily: P.font, color: P.ink900 } as const;
  return onClick ? (
    <ButtonBase aria-label={label} onClick={onClick} sx={{ ...sx, "&:hover": { background: P.hover }, "&:focus-visible": { outline: `2px solid ${P.accent}`, outlineOffset: -4 } }}>{children}</ButtonBase>
  ) : (
    <Box sx={sx}>{children}</Box>
  );
}
const Stat = ({ label, value, accent, onClick }: { label: string; value?: number; accent?: boolean; onClick?: () => void }) => (
  <StatBox onClick={onClick}>
    <Box sx={{ fontSize: 22, fontWeight: 600, lineHeight: 1.2, color: accent ? P.accent : P.ink900 }}>{label === "HELLO" ? "—" : (value ?? 0).toLocaleString("en-US")}</Box>
    <Box sx={{ fontSize: { xs: 10.5, sm: 11 }, fontWeight: 500, letterSpacing: { xs: "1.1px", sm: "1.4px" }, textTransform: "uppercase", color: P.ink500 }}>{label}</Box>
  </StatBox>
);

/** First 12 interests; "+N more" opens the rest. */
function Interests({ list }: { list: NonNullable<Profile["UserPreferences"]> }) {
  const [all, setAll] = useState(false);
  const names = list.map((p) => (p.preference_type || p.preference_name || "").trim()).filter(Boolean);
  const chip = { flexShrink: 0, height: 36, px: 1.75, display: "inline-flex", alignItems: "center", borderRadius: "15px", background: P.surface2, color: P.ink700, fontFamily: P.font, fontSize: 15, fontWeight: 500, whiteSpace: "nowrap", "&:first-of-type": { ml: `${P.margin}px` } } as const;
  return (
    <Strip label="Interests" gap={1}>
      {(all ? names : names.slice(0, 12)).map((n, i) => (
        <Box key={`${n}-${i}`} sx={chip}>{n}</Box>
      ))}
      {!all && names.length > 12 && (
        <ButtonBase onClick={() => setAll(true)} sx={{ ...chip, "&:first-of-type": {}, ...press }}>+{names.length - 12} more</ButtonBase>
      )}
      <Box aria-hidden sx={{ flexShrink: 0, width: P.margin - 8 }} />
    </Strip>
  );
}

interface AboutRow {
  icon: string;
  title: string;
  sub?: string;
  /** shown in full instead of on one line */
  long?: boolean;
  tap?: () => void;
}

function aboutRows(d: Profile, mine: boolean, go: { people: (q: PeopleQuery) => void; map: (lat: number, long: number) => void }): AboutRow[] {
  const info: ProfileInfo = d.PersonalInformation ?? {};
  const business = d.is_business_profile === 1;
  const a = info.AddressInformation;
  const rows: AboutRow[] = [];
  if (!business) {
    info.SchoolInformation?.forEach((s) => {
      const school = s.institute_name?.trim();
      if (school) rows.push({ icon: "ph:graduation-cap-fill", title: school, sub: [s.start_date, s.end_date].filter(Boolean).join(" – "), tap: () => go.people({ kind: "school", title: school, value: school }) });
    });
    info.WorkPlaceInformation?.forEach((w) => w.company_name?.trim() && rows.push({ icon: "ph:briefcase-fill", title: w.company_name.trim() }));
    if (info.education_level && (mine || info.is_show_education_level !== 0)) rows.push({ icon: "ph:book-fill", title: info.education_level });
  }
  const city = info.home_town_city?.trim();
  const town = [city, info.home_town_state, info.home_town_country].filter(Boolean).join(", ");
  if (town) rows.push({ icon: "ph:house-fill", title: town, tap: city ? () => go.people({ kind: "hometown", title: city, value: city }) : undefined });
  if (a?.description?.trim()) rows.push({ icon: "ph:text-align-left-bold", title: a.description.trim(), long: true });
  const connected = d.confirmation_status === 1;
  const see = mine || (a?.address_audience === 1 ? false : a?.address_audience === 3 ? connected : true);
  if (a?.address?.trim() && see) {
    const { address_lat: lat, address_long: long } = a;
    rows.push({ icon: "ph:map-pin-fill", title: a.address.trim(), tap: lat && long ? () => go.map(lat, long) : undefined });
  }
  if (a?.business_type_id === 1 && a.school_name?.trim()) rows.push({ icon: "ph:graduation-cap-fill", title: a.school_name.trim() });
  [d.personal_website, d.personal_website_2, d.personal_website_3, d.personal_website_4].forEach((w) => {
    const site = w?.trim();
    if (!site) return;
    const url = /^https?:\/\//i.test(site) ? site : `https://${site}`;
    rows.push({ icon: "ph:link-bold", title: site, tap: () => window.open(url, "_blank", "noopener,noreferrer") });
  });
  return rows;
}

function About({ rows }: { rows: AboutRow[] }) {
  return (
    <Box component="section" aria-label="About" sx={{ mx: `${P.margin}px`, mt: 1.25, p: 2.5, borderRadius: "24px", background: P.surface, border: `1px solid ${P.border}`, boxShadow: P.cardShadow }}>
      <Box component="h2" sx={{ m: 0, mb: 1, fontSize: 17, fontWeight: 600 }}>About</Box>
      {rows.map((r, i) => {
        const inner = (
          <>
            <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: "12px", display: "grid", placeItems: "center", background: "rgba(236,125,48,.16)", color: P.accent }}>
              <Icon icon={r.icon} width={20} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ fontSize: 15, fontWeight: 500, lineHeight: 1.4, color: r.tap ? P.accent : P.ink900, ...(r.long ? { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } : oneLine) }}>{r.title}</Box>
              {r.sub && <Box sx={{ mt: 0.25, fontSize: 13, color: P.ink500 }}>{r.sub}</Box>}
            </Box>
          </>
        );
        const sx = { width: "100%", minHeight: 64, py: 1.5, boxSizing: "border-box", display: "flex", alignItems: r.long ? "flex-start" : "center", justifyContent: "flex-start", gap: 1.5, textAlign: "left", fontFamily: P.font, borderTop: i ? `1px solid ${P.line}` : 0 } as const;
        return r.tap ? (
          <ButtonBase key={i} onClick={r.tap} title={r.title} sx={{ ...sx, "&:hover": { opacity: 0.8 }, "&:focus-visible": { outline: `2px solid ${P.accent}` } }}>{inner}</ButtonBase>
        ) : (
          <Box key={i} sx={sx}>{inner}</Box>
        );
      })}
    </Box>
  );
}
