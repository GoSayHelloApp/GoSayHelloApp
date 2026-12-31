import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress, Dialog, Menu, MenuItem, Snackbar } from "@mui/material";
import { Icon } from "@iconify/react";
import { createSearchParams, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import logo from "../../assets/website/gosayhello-logo-orange-white.svg";
import OpenApp from "../../components/events/OpenApp";
import { useSignedInUser } from "../../components/auth/AccountMenu";
import { useLogout } from "../../services/auth/useLogout";
import type { UserLoginResponse } from "../../models/responseModels/user";
import {
  AppNotification,
  Coords,
  GoingUser,
  homeApi,
  HomeApiError,
  UserStats,
  WaveRequests,
} from "../../services/home/homeApi";
import { withAlpha } from "../events/invitation/useColorExtraction";
import { useDarkCanvas } from "../events/listTokens";
import { DialogOptions, HomeContext, HomeContextValue, RsvpChange, useHome, WhosGoing } from "./homeContext";
import HomeBackButton from "../events/HomeBackButton";
import GalleryDetailPage from "../events/GalleryDetailPage";
import PublicEventDetails from "../events/publicEventDetails";
import PublicEventTicketsPage from "../events/PublicEventTicketsPage";
import { PlayerBar } from "../user-profile/player";
import ProfileView from "../user-profile/ProfileView";
import { CalendarSheet } from "./eventUi";
import { Btn, ellipsis, EmptyState, H, Photo, Sheet } from "./homeUi";
import { CalendarItem, timeAgo, recents } from "./homeUtils";
import NearbyTab from "./NearbyTab";
import EventsTab from "./EventsTab";
import RsvpsTab from "./RsvpsTab";

/**
 * Home, matching the iOS Home tab (NearByVC): Nearby | Events | RSVPs, the profile / Invite /
 * Tickets / Wallet / Recent / Alerts header.
 */

const TABS = [
  { key: "nearby", label: "Nearby" },
  { key: "events", label: "Events" },
  { key: "rsvps", label: "RSVPs" },
] as const;
type TabKey = typeof TABS[number]["key"];
/** old ?tab= names keep working */
const ALIAS: Record<string, TabKey> = { nearby: "nearby", people: "nearby", events: "events", rsvps: "rsvps", rsvp: "rsvps" };

const HOT_URL = "https://gosayhello.io/mag/stories";
const RAIL = 232;
/** Only Home and the profiles are ready on the web. Everything else shows "Coming soon" until this is true. */
const OTHER_SCREENS_READY: boolean = false;
/** Same for the details popup of external events (RSVP on their cards works). */
const EXTERNAL_DETAILS_READY: boolean = false;

function askPosition(): Promise<Coords | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => resolve(null),
      { timeout: 15000, maximumAge: 60000 }
    );
  });
}

const badge = (n?: number) => (!n ? "" : n > 999 ? "999+" : String(n));

export default function HomePage() {
  useDarkCanvas();
  const navigate = useNavigate();
  const user = useSignedInUser() as UserLoginResponse | null;
  const { logout, loggingOut } = useLogout();
  // `logout` changes while it runs; keep `fail` (and so the tabs) from reloading because of that
  const logoutRef = useRef(logout);
  logoutRef.current = logout;
  const [params] = useSearchParams();
  const tab: TabKey = ALIAS[params.get("tab") ?? ""] ?? "nearby";
  /** ?event=3318: that event's details are shown here instead of the tab */
  const eventId = /^\d+$/.test(params.get("event") ?? "") ? Number(params.get("event")) : 0;
  /** …or its tickets (?view=tickets) or one of its galleries (?gallery=12) */
  const galleryId = eventId && /^\d+$/.test(params.get("gallery") ?? "") ? Number(params.get("gallery")) : 0;
  const inside = galleryId ? `gallery-${galleryId}` : eventId && params.get("view") === "tickets" ? "tickets" : "";
  const userId = user?.id ?? 0;
  /** ?profile=42: that member's profile is shown here; an event opened from it goes on top */
  const profileId = /^\d+$/.test(params.get("profile") ?? "") ? Number(params.get("profile")) : 0;
  const onProfile = !!profileId && !eventId;
  /** phones: an open event (tickets, gallery) or another member takes the whole screen, without Home's bars */
  const full = !!eventId || (onProfile && profileId !== userId);
  const { state, key: viewKey } = useLocation();
  const linkState = state as { fromHome?: boolean; root?: boolean } | null;
  /** profiles opened one from another stay alive below, so Back shows them as they were */
  const [profiles, setProfiles] = useState<number[]>([]);
  useEffect(() => {
    setProfiles((l) => (!profileId ? (l.length ? [] : l) : l.includes(profileId) ? l : [...l, profileId].slice(-6)));
  }, [profileId]);
  const [visited, setVisited] = useState<Set<TabKey>>(() => new Set([tab]));
  useEffect(() => setVisited((v) => (v.has(tab) ? v : new Set(v).add(tab))), [tab]);

  /* location: the server saves whatever is sent, so nothing loads until the real one is known */
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(true);
  const refreshCoords = useCallback(async () => {
    const c = await askPosition();
    if (c) setCoords(c);
    return c;
  }, []);
  const locate = useCallback(async () => {
    setLocating(true);
    await refreshCoords();
    setLocating(false);
  }, [refreshCoords]);
  useEffect(() => {
    locate();
  }, [locate]);
  const hasCoords = !!coords;
  useEffect(() => {
    if (!hasCoords) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      const c = await askPosition();
      if (c) homeApi.updateLocation(c).catch(() => undefined);
    }, 120000);
    return () => clearInterval(t);
  }, [hasCoords]);

  const [stats, setStatsState] = useState<UserStats>({});
  const setStats = useCallback((s?: UserStats) => s && setStatsState(s), []);
  const [dialog, setDialog] = useState<DialogOptions | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const show = useCallback((o: DialogOptions) => {
    setDialog(o);
    setDialogOpen(true);
  }, []);
  const [app, setApp] = useState<{ text: string; eventId?: number } | null>(null);
  const [appOpen, setAppOpen] = useState(false);
  const needApp = useCallback((text: string, eventId?: number) => {
    setApp({ text, eventId });
    setAppOpen(true);
  }, []);
  const [toast, setToastState] = useState({ text: "", id: 0, open: false });
  const setToast = useCallback((text: string) => setToastState((t) => ({ text, id: t.id + 1, open: true })), []);
  const [going, setGoing] = useState<WhosGoing | null>(null);
  /** where each view was scrolled to when something opened on top of it, so Back lands on the same spot */
  const scrollAt = useRef(new Map<string, number>());
  const here = useRef({ tab, profileId, eventId, viewKey });
  here.current = { tab, profileId, eventId, viewKey };
  /** shows something on top of what is on screen now */
  const open = useCallback(
    (what: { profile?: number; event?: number; view?: string; gallery?: string }, root = false) => {
      const { tab, profileId, viewKey } = here.current;
      const profile = what.profile ?? profileId;
      scrollAt.current.set(viewKey, window.scrollY);
      const next: Record<string, string> = { tab };
      if (profile) next.profile = String(profile);
      if (what.event) next.event = String(what.event);
      if (what.view) next.view = what.view;
      if (what.gallery) next.gallery = what.gallery;
      navigate({ search: `?${createSearchParams(next)}` }, { state: { fromHome: true, root } });
    },
    [navigate]
  );
  const openProfile = useCallback(
    (id: number, root = false) => {
      if (id && (id !== here.current.profileId || here.current.eventId)) open({ profile: id }, root);
    },
    [open]
  );
  const openScreen = useCallback(
    (to: string) => {
      const member = to === "/profile" ? userId : Number(/^\/user-profile\/(\d+)$/.exec(to)?.[1] ?? 0);
      if (member) {
        setGoing(null);
        openProfile(member);
      } else if (!OTHER_SCREENS_READY) setToast("Coming soon");
      else if (/^https:/.test(to)) window.open(to, "_blank", "noopener");
      else navigate(to);
    },
    [navigate, setToast, openProfile, userId]
  );
  const openExternal = useCallback((show: () => void) => (EXTERNAL_DETAILS_READY ? show() : setToast("Coming soon")), [setToast]);
  const openEvent = useCallback((id: number | undefined) => id && open({ event: id }), [open]);
  const openInEvent = (what: { view: "tickets" } | { gallery: string }) => open({ event: eventId, ...what });
  /** tickets / gallery → event → profile → tab */
  const back = () => {
    if (linkState?.fromHome) return navigate(-1);
    const next: Record<string, string> = { tab };
    if (inside) next.event = String(eventId);
    if (profileId && eventId) next.profile = String(profileId);
    navigate({ search: `?${createSearchParams(next)}` }, { replace: true });
  };
  useEffect(() => {
    if (!eventId && !profileId) document.title = "GoSayHELLO"; // events and profiles put their own name there
  }, [eventId, profileId]);
  useLayoutEffect(() => {
    window.scrollTo(0, scrollAt.current.get(viewKey) ?? 0);
  }, [viewKey, profiles]);
  const [place, setPlace] = useState<Coords | null>(null);
  const [cal, setCal] = useState<CalendarItem | null>(null);
  const [change, setChange] = useState<RsvpChange | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [addAnchor, setAddAnchor] = useState<HTMLElement | null>(null);
  const [gearAnchor, setGearAnchor] = useState<HTMLElement | null>(null);

  const expired = useRef(false);
  const fail = useCallback(
    (e: unknown, title = "Alert") => {
      if (e instanceof HomeApiError && e.expired) {
        if (expired.current) return;
        expired.current = true;
        show({ title: "Alert", message: "Your session expired. Please login again", confirm: "OK", onConfirm: () => logoutRef.current() });
        return;
      }
      show({ title, message: e instanceof Error ? e.message : "Something went wrong. Please try again." });
    },
    [show]
  );

  const share = useCallback(async (url: string, title: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ url, title });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setToast("Link copied");
    } catch {
      setToast(url);
    }
  }, [setToast]);

  const directions = useCallback((c: { latitude?: number; longitude?: number }) => {
    if (c.latitude && c.longitude) setPlace({ latitude: c.latitude, longitude: c.longitude });
    else setToast("This event has no map location");
  }, [setToast]);

  const prefs = user?.UserPreferences;
  const myInterestIds = useMemo(() => new Set((prefs ?? []).map((p) => p.preference_type_id)), [prefs]);

  const ctx = useMemo<HomeContextValue>(
    () => ({
      userId,
      myInterestIds,
      coords,
      refreshCoords,
      show,
      toast: setToast,
      fail,
      needApp,
      openScreen,
      openEvent,
      openExternal,
      directions,
      calendar: setCal,
      whosGoing: setGoing,
      share,
      setStats,
      change,
      setChange,
    }),
    [userId, myInterestIds, coords, refreshCoords, show, setToast, fail, needApp, openScreen, openEvent, openExternal, directions, share, setStats, change]
  );

  const goTab = (k: TabKey) => {
    navigate({ search: `?tab=${k}` });
    window.scrollTo({ top: 0 });
  };
  const openAlerts = () => {
    if (!OTHER_SCREENS_READY) return openScreen("/notifications");
    setStatsState((s) => ({ ...s, new_notifications: 0 }));
    setAlertsOpen(true);
  };
  const chat = () => (OTHER_SCREENS_READY ? needApp("Open the app to see your chats.") : openScreen("/messages"));
  const openAdd = (e: React.MouseEvent<HTMLElement>) => (OTHER_SCREENS_READY ? setAddAnchor(e.currentTarget) : openScreen("/create-post"));

  const actions = [
    { label: "Tickets", icon: "ph:ticket-fill", n: 0, go: () => openScreen("/my-tickets") },
    { label: "Wallet", icon: "ph:wallet-fill", n: stats.new_wallet_notifications, go: () => openScreen("/wallet") },
    { label: "Recent", icon: "ph:heart-fill", n: stats.new_recent_count, go: () => openScreen("/waves") },
    { label: "Alerts", icon: "ph:bell-fill", n: stats.new_notifications, go: openAlerts },
  ];
  const onMe = onProfile && profileId === userId;
  const openMe = () => (onMe ? window.scrollTo({ top: 0, behavior: "smooth" }) : openProfile(userId, true));
  const nav = [
    { label: "Home", icon: <Icon icon="ph:house-fill" width={24} />, on: !onMe, go: () => goTab("nearby") },
    { label: "Mag", icon: <span style={{ fontSize: 20, lineHeight: "24px" }}>🔥</span>, go: () => openScreen(HOT_URL) },
    { label: "Chat", icon: <Icon icon="ph:chat-circle" width={24} />, go: chat },
    {
      label: "Profile",
      icon: (
        <Box sx={{ width: 26, height: 26, borderRadius: "50%", overflow: "hidden", border: `2px solid ${onMe ? H.orange : "#8A8A8A"}` }}>
          <Photo src={user?.profile_image} alt="" />
        </Box>
      ),
      on: onMe,
      go: openMe,
    },
  ];
  const gearItems = [
    { label: "Settings", icon: "ph:gear", go: () => openScreen("/settings") },
    {
      label: loggingOut ? "Logging out…" : "Log out",
      icon: "ph:sign-out",
      go: () => {
        // like iOS: recent searches go away with the account
        recents.save("nearby_search_recents_v1", []);
        recents.save("events_search_recents_v1", []);
        logout();
      },
    },
  ];
  const addItems = [
    { label: "Add Event", icon: "ph:calendar-plus", go: () => openScreen("/event-scheduler") },
    { label: "Add Photo", icon: "ph:image", go: () => openScreen("/create-post") },
    { label: "Add Music", icon: "ph:music-notes", go: () => needApp("Open the app to add music.") },
  ];

  /* wide screens: the top bar is see-through until the page scrolls under it */
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const segmented = (
    <Box
      role="tablist"
      aria-label="Home"
      sx={{ position: "relative", display: "flex", width: "100%", p: "4px", borderRadius: 999, background: "#1E1814", border: `1px solid ${H.line}` }}
    >
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          top: 4,
          bottom: 4,
          left: 4,
          width: "calc((100% - 8px) / 3)",
          borderRadius: 999,
          background: H.grad,
          boxShadow: "0 6px 20px rgba(236,125,48,.35)",
          transform: `translateX(${TABS.findIndex((t) => t.key === tab) * 100}%)`,
          transition: "transform .32s cubic-bezier(.2,.9,.3,1.1)",
        }}
      />
      {TABS.map((t) => (
        <ButtonBase
          key={t.key}
          role="tab"
          id={`home-tab-${t.key}`}
          aria-selected={tab === t.key}
          aria-controls={`home-panel-${t.key}`}
          onClick={() => goTab(t.key)}
          sx={{
            flex: 1,
            height: 42,
            zIndex: 1,
            borderRadius: 999,
            fontFamily: H.font,
            fontWeight: 700,
            fontSize: 15,
            color: tab === t.key ? "#fff" : H.mute,
            transition: "color .2s",
            "&:hover": { color: "#fff" },
            "&:focus-visible": { outline: `2px solid ${H.orange}` },
          }}
        >
          {t.label}
        </ButtonBase>
      ))}
    </Box>
  );

  const locationOff = (
    <EmptyState
      title="📍 Location is off"
      text="Turn on location for GoSayHELLO in your browser to see the people and events around you."
      action="Try again"
      onAction={locate}
    />
  );
  const finding = (
    <Box sx={{ py: 10, display: "grid", placeItems: "center", gap: 2, color: H.mute }}>
      <CircularProgress sx={{ color: H.orange }} />
      Finding your location…
    </Box>
  );
  const panel = (k: TabKey, node: React.ReactNode) => (
    <Box key={k} role="tabpanel" id={`home-panel-${k}`} aria-labelledby={`home-tab-${k}`} hidden={tab !== k || !!eventId || !!profileId}>
      {visited.has(k) && (k === "rsvps" || coords ? node : locating ? finding : locationOff)}
    </Box>
  );

  return (
    <HomeContext.Provider value={ctx}>
      <Box sx={{ position: "relative", minHeight: "100dvh", background: H.bg, color: H.text, fontFamily: H.font, overflowX: "clip" }}>
        {/* same orange wash as the login page (AuthLayout) */}
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            inset: "0 0 auto 0",
            height: 640,
            pointerEvents: "none",
            background: `radial-gradient(60% 80% at 80% 15%, ${withAlpha(H.orange, 0.14)} 0%, ${withAlpha(H.orange, 0)} 70%), linear-gradient(180deg, ${withAlpha(H.orange, 0.04)} 0%, ${H.bg} 100%)`,
          }}
        />

        {/* wide screens: side rail */}
        <Box
          component="nav"
          aria-label="Main"
          sx={{
            display: { xs: "none", md: "flex" },
            position: "fixed",
            zIndex: 20,
            inset: "0 auto 0 0",
            width: RAIL,
            p: 2.5,
            flexDirection: "column",
            gap: 0.75,
            boxSizing: "border-box",
            borderRight: `1px solid ${H.line}`,
            background: "rgba(18,14,11,.8)",
            backdropFilter: "blur(20px)",
          }}
        >
          <Box component="img" src={logo} alt="GoSayHELLO" sx={{ width: 164, mb: 3, mt: 0.5, ml: 1 }} />
          {nav.map((n) => (
            <ButtonBase
              key={n.label}
              aria-current={n.on ? "page" : undefined}
              onClick={n.go}
              sx={{
                height: 50,
                px: 1.75,
                gap: 1.75,
                justifyContent: "flex-start",
                borderRadius: 3.5,
                fontFamily: H.font,
                fontSize: 16,
                fontWeight: n.on ? 700 : 600,
                color: n.on ? H.orange : H.soft,
                background: n.on ? "rgba(236,125,48,.13)" : "transparent",
                transition: "background .2s, color .2s",
                "&:hover": { background: n.on ? "rgba(236,125,48,.18)" : H.panel, color: n.on ? H.orange : "#fff" },
                "&:focus-visible": { outline: `2px solid ${H.orange}` },
              }}
            >
              <Box sx={{ width: 28, display: "grid", placeItems: "center" }}>{n.icon}</Box>
              {n.label}
            </ButtonBase>
          ))}
          <ButtonBase
            aria-haspopup="menu"
            onClick={openAdd}
            sx={{ mt: 2, height: 50, gap: 1, borderRadius: 999, background: H.grad, fontFamily: H.font, fontWeight: 800, fontSize: 16, color: "#fff", boxShadow: "0 10px 26px rgba(236,125,48,.32)", transition: "transform .15s, filter .2s", "&:hover": { filter: "brightness(1.08)" }, "&:active": { transform: "scale(.97)" } }}
          >
            <Icon icon="ph:plus-bold" width={20} /> Add
          </ButtonBase>
        </Box>

        <Box sx={{ position: "relative", ml: { md: `${RAIL}px` }, pb: onProfile ? 0 : { xs: full ? 0 : 15, md: 8 } }}>
          {/* header */}
          <Box
            component="header"
            sx={{
              display: { xs: full || onProfile ? "none" : "block", md: "block" },
              position: { xs: "relative", md: "sticky" },
              top: 0,
              zIndex: 15,
              px: { xs: 2, sm: 3, lg: 5 },
              pt: { xs: 2, md: 2.25 },
              pb: 1.5,
              background: { md: scrolled ? "rgba(24,18,14,.92)" : "transparent" },
              backdropFilter: { md: scrolled ? "blur(18px)" : "none" },
              borderBottom: { md: `1px solid ${H.line}` },
              transition: "background .2s",
            }}
          >
            <Box sx={{ maxWidth: 1240, mx: "auto", display: "flex", alignItems: "center", gap: { xs: 1, md: 3 } }}>
              {/* the photo opens my profile, the gear opens Settings / Log out */}
              <Box sx={{ position: "relative", flexShrink: 0, width: 54, height: 54 }}>
                <ButtonBase
                  aria-label="My profile"
                  onClick={openMe}
                  sx={{ width: 1, height: 1, boxSizing: "border-box", borderRadius: "50%", p: "4px", border: `2.5px solid ${H.orange}`, "&:hover": { filter: "brightness(1.08)" }, "&:focus-visible": { outline: "2px solid #fff" } }}
                >
                  <Photo src={user?.profile_image} alt="" sx={{ borderRadius: "50%" }} />
                </ButtonBase>
                <ButtonBase
                  aria-label="Settings and log out"
                  aria-haspopup="menu"
                  onClick={(e) => setGearAnchor(e.currentTarget)}
                  sx={{ position: "absolute", right: -5, bottom: -3, width: 25, height: 25, boxSizing: "border-box", borderRadius: "50%", background: "#3A302A", border: `2px solid ${H.bg}`, color: "#D5D5D5", "&::after": { content: '""', position: "absolute", inset: "-3px -9px -9px -3px" }, "&:hover": { color: H.orange }, "&:focus-visible": { outline: "2px solid #fff" } }}
                >
                  <Icon icon="ph:gear-fill" width={14} />
                </ButtonBase>
              </Box>
              <ButtonBase
                onClick={() => setInviteOpen(true)}
                sx={{ height: 34, px: 1.5, gap: 0.75, borderRadius: 999, background: H.chip, border: `1px solid ${H.chipLine}`, color: "#fff", fontFamily: H.font, fontWeight: 700, fontSize: 13, "&:hover": { borderColor: H.orange }, "@media (max-width:379px)": { "& span": { display: "none" } } }}
              >
                <span>Invite</span> <Icon icon="ph:share-fat-fill" width={15} />
              </ButtonBase>
              <Box sx={{ flex: 1 }} />
              <Box sx={{ display: "flex", gap: { xs: 1, sm: 1.25 }, "@media (max-width:349px)": { gap: "5px", "& button": { fontSize: 10 }, "& .sq": { width: 37, height: 37 } } }}>
                {actions.map((a) => (
                  <ButtonBase
                    key={a.label}
                    aria-label={a.n ? `${a.label}, ${a.n} new` : a.label}
                    onClick={a.go}
                    sx={{ flexDirection: "column", gap: 0.5, fontFamily: H.font, fontSize: 11.5, fontWeight: 600, color: "#fff", borderRadius: 2, "&:hover .sq": { transform: "translateY(-2px)", filter: "brightness(1.08)" }, "&:focus-visible": { outline: `2px solid ${H.orange}`, outlineOffset: 3 } }}
                  >
                    <Box className="sq" sx={{ position: "relative", width: { xs: 41, sm: 48 }, height: { xs: 41, sm: 48 }, borderRadius: "14px", display: "grid", placeItems: "center", background: H.grad, transition: "transform .2s, filter .2s" }}>
                      <Icon icon={a.icon} width={25} />
                      {badge(a.n) && (
                        <Box sx={{ position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, px: 0.5, boxSizing: "border-box", borderRadius: 999, display: "grid", placeItems: "center", background: "#E53935", border: `2px solid ${H.bg}`, fontSize: 10, fontWeight: 800 }}>
                          {badge(a.n)}
                        </Box>
                      )}
                    </Box>
                    {a.label}
                  </ButtonBase>
                ))}
              </Box>
            </Box>
          </Box>
          {profiles.map((id) => (
            <div key={id} hidden={!onProfile || id !== profileId}>
              <ProfileView id={id} active={onProfile && id === profileId} onBack={linkState?.root || (id === userId && !linkState?.fromHome) ? undefined : back} rail={RAIL} />
            </div>
          ))}
          {/* tabs: their own row under the header, not on events and profiles. Phones keep them on top while scrolling; wide screens scroll them away */}
          <Box sx={{ display: onProfile || eventId ? "none" : "block", position: { xs: "sticky", md: "relative" }, top: 0, zIndex: 14, px: { xs: 2, sm: 3, lg: 5 }, py: 1, pt: { md: 2 } }}>
            <Box sx={{ maxWidth: 1240, mx: "auto" }}>{segmented}</Box>
          </Box>

          <Box component="main" sx={{ display: onProfile ? "none" : "block", boxSizing: "content-box", maxWidth: 1240, mx: "auto", px: { xs: 2, sm: 3, lg: 5 }, pt: { xs: full ? "calc(8px + env(safe-area-inset-top))" : 1, md: 1, lg: 3 } }}>
            {!!eventId && !inside && (
              <HomeBackButton
                onClick={back}
                sx={{ display: { xs: "grid", md: "none" }, position: "fixed", zIndex: 18, left: { xs: 28, sm: 36 }, top: "calc(28px + env(safe-area-inset-top))" }}
              />
            )}
            {!!eventId && (
              <Box key={eventId} hidden={!!inside}>
                <PublicEventDetails
                  homeEventId={eventId}
                  onBack={back}
                  onOpenTickets={() => openInEvent({ view: "tickets" })}
                  onOpenGallery={(id) => openInEvent({ gallery: String(id) })}
                />
              </Box>
            )}
            {inside === "tickets" && <PublicEventTicketsPage key={eventId} homeEventId={eventId} onBack={back} />}
            {!!galleryId && <GalleryDetailPage key={galleryId} home={{ eventId, galleryId }} onBack={back} />}
            {panel("nearby", <NearbyTab active={tab === "nearby" && !eventId && !profileId} />)}
            {panel("events", <EventsTab active={tab === "events" && !eventId && !profileId} />)}
            {panel("rsvps", <RsvpsTab active={tab === "rsvps" && !eventId && !profileId} />)}
          </Box>
        </Box>

        <PlayerBar sx={{ left: { xs: 0, md: RAIL }, bottom: { xs: full ? 0 : "calc(64px + env(safe-area-inset-bottom))", md: 0 } }} />

        {/* phones: tab bar, same as the app */}
        <Box
          component="nav"
          aria-label="Main"
          sx={{ display: { xs: full ? "none" : "flex", md: "none" }, position: "fixed", zIndex: 19, inset: "auto 0 0 0", alignItems: "center", px: 1, pt: 0.75, pb: "calc(8px + env(safe-area-inset-bottom))", background: "rgba(24,19,16,.95)", backdropFilter: "blur(18px)", borderTop: `1px solid ${H.line}` }}
        >
          {[...nav.slice(0, 2), null, ...nav.slice(2)].map((n) =>
            n ? (
              <ButtonBase
                key={n.label}
                aria-current={n.on ? "page" : undefined}
                onClick={n.go}
                sx={{ flex: 1, minHeight: 50, flexDirection: "column", gap: 0.25, fontFamily: H.font, fontSize: 11.5, fontWeight: 600, color: n.on ? H.orange : "#A39C95" }}
              >
                {n.icon}
                {n.label}
              </ButtonBase>
            ) : (
              <Box key="add" sx={{ flex: 1, display: "grid", placeItems: "center" }}>
                <ButtonBase
                  aria-label="Add"
                  aria-haspopup="menu"
                  onClick={openAdd}
                  sx={{ width: 56, height: 56, mt: -3, borderRadius: "50%", background: H.grad, color: "#fff", boxShadow: "0 8px 22px rgba(236,125,48,.45)" }}
                >
                  <Icon icon="ph:plus-bold" width={24} />
                </ButtonBase>
              </Box>
            )
          )}
        </Box>
      </Box>

      <Menu
        open={!!addAnchor}
        anchorEl={addAnchor}
        onClose={() => setAddAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        transformOrigin={{ vertical: "bottom", horizontal: "center" }}
        slotProps={{ paper: { sx: { mt: -1, borderRadius: 4, background: "#241D18", backgroundImage: "none", border: `1px solid ${H.line}`, color: "#fff", minWidth: 190 } } }}
      >
        {addItems.map((i) => (
          <MenuItem
            key={i.label}
            onClick={() => {
              setAddAnchor(null);
              i.go();
            }}
            sx={{ gap: 1.5, py: 1.25, fontFamily: H.font, fontWeight: 600, "&:hover": { background: H.panel } }}
          >
            <Icon icon={i.icon} width={20} color={H.orange} />
            {i.label}
          </MenuItem>
        ))}
      </Menu>

      <Menu
        open={!!gearAnchor}
        anchorEl={gearAnchor}
        onClose={() => setGearAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { mt: 1, borderRadius: 4, background: "#241D18", backgroundImage: "none", border: `1px solid ${H.line}`, color: "#fff", minWidth: 170 } } }}
      >
        {gearItems.map((i) => (
          <MenuItem
            key={i.icon}
            disabled={loggingOut}
            onClick={() => {
              setGearAnchor(null);
              i.go();
            }}
            sx={{ gap: 1.5, py: 1.25, fontFamily: H.font, fontWeight: 600, "&:hover": { background: H.panel } }}
          >
            <Icon icon={i.icon} width={20} color={H.orange} />
            {i.label}
          </MenuItem>
        ))}
      </Menu>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        slotProps={{ backdrop: { sx: { background: "rgba(0,0,0,.7)", backdropFilter: "blur(6px)" } } }}
        PaperProps={{ role: "alertdialog", sx: { width: 350, maxWidth: "calc(100% - 32px)", p: 3, borderRadius: 6, textAlign: "center", background: "#241D18", backgroundImage: "none", border: `1px solid ${H.line}`, color: "#fff", fontFamily: H.font } }}
      >
        <Box sx={{ fontWeight: 800, fontSize: 19 }}>{dialog?.title}</Box>
        {dialog?.message && <Box sx={{ mt: 1, fontSize: 15, lineHeight: 1.5, color: H.soft }}>{dialog.message}</Box>}
        <Box sx={{ mt: 2.5, display: "flex", gap: 1.25, "&& > *": { flex: 1 } }}>
          {dialog?.cancel && (
            <Btn kind="dark" onClick={() => setDialogOpen(false)}>
              {dialog.cancel}
            </Btn>
          )}
          <Btn
            onClick={() => {
              setDialogOpen(false);
              dialog?.onConfirm?.();
            }}
          >
            {dialog?.confirm ?? "OK"}
          </Btn>
        </Box>
      </Dialog>

      <OpenApp dark openApp={appOpen} setOpenApp={setAppOpen} text={app?.text ?? ""} eventId={app?.eventId} />
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} user={user} needApp={needApp} share={share} />
      <AlertsSheet
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        needApp={needApp}
        fail={fail}
        go={(to) => {
          setAlertsOpen(false);
          if (to === "hot") openScreen(HOT_URL);
          else if (to === "rsvps") goTab("rsvps");
          else openScreen(to);
        }}
      />
      <GoingSheet event={going} onClose={() => setGoing(null)} />

      <Sheet open={!!place} onClose={() => setPlace(null)} title="Directions" width={400}>
        <Box sx={{ display: "grid", gap: 1.25, "&& > *": { height: 48 } }}>
          <Btn kind="dark" icon="ph:apple-logo-fill" onClick={() => place && window.open(`https://maps.apple.com/?daddr=${place.latitude},${place.longitude}`, "_blank", "noopener")}>
            Open in Apple Maps
          </Btn>
          <Btn kind="dark" icon="ph:google-logo-bold" onClick={() => place && window.open(`https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`, "_blank", "noopener")}>
            Open in Google Maps
          </Btn>
          <Btn kind="dark" icon="ph:paper-plane-tilt-fill" onClick={() => place && share(`https://maps.apple.com/?daddr=${place.latitude},${place.longitude}`, "Address")}>
            Send Address
          </Btn>
        </Box>
      </Sheet>

      <CalendarSheet item={cal} onClose={() => setCal(null)} />

      <Snackbar
        key={toast.id}
        open={toast.open}
        autoHideDuration={2200}
        onClose={(_, why) => why !== "clickaway" && setToastState((t) => ({ ...t, open: false }))}
        message={toast.text}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ width: "max-content", maxWidth: "calc(100% - 32px)", left: "50% !important", right: "auto !important", transform: "translateX(-50%)", bottom: { xs: "calc(112px + env(safe-area-inset-bottom)) !important", md: "32px !important" } }}
        ContentProps={{ sx: { minWidth: "0 !important", justifyContent: "center", px: 3, background: "#2F2721", color: "#fff", border: `1px solid ${H.orange}`, borderRadius: 999, fontFamily: H.font, fontSize: 15, fontWeight: 700 } }}
      />
    </HomeContext.Provider>
  );
}

/* ------------------------------------------------------------------ popups */

function InviteSheet({ open, onClose, user, needApp, share }: { open: boolean; onClose: () => void; user: UserLoginResponse | null; needApp: (t: string) => void; share: (u: string, t: string) => void }) {
  const link = `https://gosayhello.page.link/?ibi=com.saee.GoSayHELLO&isi=1585044833&apn=com.gosayhello&efr=1&link=https://gosayhello.page.link/Share?id=${user?.referral_code ?? ""}`;
  return (
    <Sheet open={open} onClose={onClose} title="Invite friends" subtitle="Invite people to join GoSayHELLO and connect in the same place at the same time." width={420}>
      <Box sx={{ display: "grid", gap: 1.25, "&& > *": { height: 48 } }}>
        <Btn icon="ph:user-plus-fill" onClick={() => { onClose(); needApp("Open the app to invite your contacts."); }}>Invite</Btn>
        <Btn kind="dark" icon="ph:share-fat-fill" onClick={() => { onClose(); share(link, `${user?.first_name ?? "A friend"} wants you to join GoSayHELLO`); }}>Share</Btn>
      </Box>
    </Sheet>
  );
}

const Loading = () => (
  <Box sx={{ py: 5, display: "grid", placeItems: "center" }}>
    <CircularProgress sx={{ color: H.orange }} />
  </Box>
);

const TEAM_IMAGE = "https://gosayhellodevelopment.s3.amazonaws.com/userimages/-PROFILEID-503_1001634001108.211035.jpg";

/** Where a tapped alert goes (iOS NotifictaionsVC). */
function alertTarget(n: AppNotification): string | null {
  const m = n.message;
  switch (m?.unique_id) {
    case 1008:
      return m.price ? `/events/${Math.trunc(m.price)}/details` : null; // iOS sends the event id in `price`
    case 1001:
    case 1002:
    case 1006:
      return m.notfication_from_user_id ? `/user-profile/${m.notfication_from_user_id}` : null;
    case 1003:
      return "rsvps";
    case 1004:
      return "hot";
    default:
      return "/wallet";
  }
}

function AlertsSheet({ open, onClose, go, needApp, fail }: { open: boolean; onClose: () => void; go: (to: string) => void; needApp: (t: string) => void; fail: (e: unknown) => void }) {
  const [list, setList] = useState<AppNotification[]>([]);
  const [waves, setWaves] = useState<WaveRequests | null>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (p: number) => {
    setBusy(true);
    setError("");
    if (p === 1) {
      setList([]);
      setPage(0);
    }
    try {
      const r = await homeApi.notifications(p);
      setList((l) => {
        const seen = new Set(p === 1 ? [] : l.map((x) => x.id));
        return [...(p === 1 ? [] : l), ...(r.notifications ?? []).filter((x) => !seen.has(x.id))];
      });
      setPages(r.total_pages ?? 1);
      setPage(p);
    } catch (e) {
      if (e instanceof HomeApiError && e.expired) fail(e);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [fail]);
  useEffect(() => {
    if (!open) return;
    load(1);
    homeApi.waveRequests().then(setWaves, () => undefined);
  }, [open, load]);
  const tap = (n: AppNotification) => {
    if (!n.is_read) {
      setList((l) => l.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x)));
      homeApi.markNotification(n.id, 1).catch(() => undefined);
    }
    const to = alertTarget(n);
    if (to) go(to);
  };
  const remove = async (n: AppNotification) => {
    try {
      await homeApi.markNotification(n.id, 2);
      setList((l) => l.filter((x) => x.id !== n.id));
    } catch (e) {
      fail(e);
    }
  };
  const row = { flex: 1, minWidth: 0, gap: 1.5, p: 1.25, justifyContent: "flex-start", textAlign: "left", borderRadius: 3, fontFamily: H.font, "&:hover": { background: H.panel }, "&:focus-visible": { outline: `2px solid ${H.orange}` } } as const;
  return (
    <Sheet open={open} onClose={onClose} title="Alerts">
      <ButtonBase onClick={() => { onClose(); needApp("Open the app to see your wave requests."); }} sx={{ ...row, width: "100%", mb: 1, background: H.panel, border: `1px solid ${H.line}` }}>
        <Box sx={{ width: 44, height: 44, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 22, background: "rgba(236,125,48,.18)" }}>👋</Box>
        <Box sx={{ flex: 1, fontSize: 16, fontWeight: 700 }}>Wave Requests</Box>
        <Box sx={{ display: "flex" }}>
          {waves?.requesters?.slice(0, 3).map((r, i) => (
            <Box key={r.id ?? i} sx={{ width: 30, height: 30, ml: i ? "-10px" : 0, borderRadius: "50%", overflow: "hidden", border: `2px solid ${H.sheet}` }}>
              <Photo src={r.picture} alt="" />
            </Box>
          ))}
        </Box>
        {waves && <Box sx={{ minWidth: 24, height: 24, px: 0.75, boxSizing: "border-box", borderRadius: 999, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, background: H.orange }}>{waves.count ?? 0}</Box>}
      </ButtonBase>
      {list.map((n) => {
        const m = n.message;
        const img = m?.notification_images?.[0]?.image;
        const money = m?.unique_id === 1005 || m?.unique_id === 1007 || m?.unique_id === 1009;
        return (
          <Box key={n.id} sx={{ display: "flex", alignItems: "center", borderBottom: `1px solid ${H.line}` }}>
            <ButtonBase onClick={() => tap(n)} sx={row}>
              <Box sx={{ width: 46, height: 46, flexShrink: 0, borderRadius: "50%", overflow: "hidden" }}>
                {money ? (
                  <Box sx={{ width: 1, height: 1, display: "grid", placeItems: "center", background: H.grad }}>
                    <Icon icon={m?.unique_id === 1005 ? "ph:coin-fill" : "ph:money-fill"} width={24} />
                  </Box>
                ) : (
                  <Photo src={img === TEAM_IMAGE ? undefined : img} alt="" />
                )}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: 1.45, fontWeight: n.is_read ? 400 : 700 }}>
                {m?.notification_message}
                <Box sx={{ mt: 0.25, fontSize: 12.5, fontWeight: 400, color: H.mute }}>{m?.unique_id === 1007 ? `$${(m.price ?? 0).toFixed(2)}` : timeAgo(n.createdAt)}</Box>
              </Box>
              {!n.is_read && <Box aria-label="New" role="img" sx={{ width: 9, height: 9, flexShrink: 0, borderRadius: "50%", background: H.orange }} />}
            </ButtonBase>
            <ButtonBase aria-label="Delete alert" title="Delete" onClick={() => remove(n)} sx={{ p: 1.25, borderRadius: "50%", color: "#777", "&:hover": { color: H.red } }}>
              <Icon icon="ph:trash" width={18} />
            </ButtonBase>
          </Box>
        );
      })}
      {busy ? (
        <Loading />
      ) : error ? (
        <EmptyState title="Couldn't load alerts" text={error} action="Try again" onAction={() => load(page + 1)} />
      ) : !list.length ? (
        <EmptyState title="No alerts yet" text="New alerts show up here." />
      ) : (
        page < pages && (
          <Btn kind="dark" sx={{ width: "100%", mt: 2 }} onClick={() => load(page + 1)}>
            Show more
          </Btn>
        )
      )}
    </Sheet>
  );
}

function GoingSheet({ event, onClose }: { event: WhosGoing | null; onClose: () => void }) {
  const { openScreen } = useHome();
  const [list, setList] = useState<GoingUser[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!event) return;
    let live = true;
    setList(null);
    setError("");
    homeApi
      .whosGoing({ id: event.id, apiId: event.apiId })
      .then((r) => {
        if (live)
          setList(
            (r.UsersList ?? []).map((u) => ({
              user_id: u.user_id ?? u.id,
              user_name: u.user_name ?? u.name,
              user_image: u.user_image ?? u.image,
            }))
          );
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [event]);
  return (
    <Sheet open={!!event} onClose={onClose} title="Who's going" subtitle={event?.title} width={440}>
      {error ? (
        <EmptyState title="Couldn't load the list" text={error} />
      ) : !list ? (
        <Loading />
      ) : !list.length ? (
        <EmptyState title="No one yet" text="People who RSVP show up here." />
      ) : (
        list.map((u, i) => (
          <ButtonBase
            key={u.user_id ?? i}
            onClick={() => u.user_id && openScreen(`/user-profile/${u.user_id}`)}
            sx={{ width: "100%", gap: 1.5, p: 1, justifyContent: "flex-start", borderRadius: 3, fontFamily: H.font, fontSize: 16, fontWeight: 600, "&:hover": { background: H.panel } }}
          >
            <Box sx={{ width: 44, height: 44, borderRadius: "50%", overflow: "hidden", flexShrink: 0 }}>
              <Photo src={u.user_image} alt="" />
            </Box>
            <Box sx={ellipsis}>{u.user_name}</Box>
          </ButtonBase>
        ))
      )}
    </Sheet>
  );
}
