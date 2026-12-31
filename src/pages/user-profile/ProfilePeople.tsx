import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, ButtonBase, InputBase } from "@mui/material";
import { Icon } from "@iconify/react";
import { Member, profileApi, ProfilePhoto } from "../../services/profile/profileApi";
import { HomeApiError } from "../../services/home/homeApi";
import { useHome } from "../home-tab/homeContext";
import { proximityLabel, walkMinutes } from "../home-tab/homeUtils";
import { NearEnd } from "./NearEnd";
import { useOnline } from "./online";
import { Avatar, BigButton, Empty, FullImage, oneLine, only, P, Pic, press, Retry, Screen, Spinner } from "./profileUi";

/** The lists of people that open from a profile, and Report (iOS UserFroHomeTownVC, LikedPhotoUserVC, ConnectionsVC, ReportVC). */

function Row({ m, tier, online, onOpen, onMessage }: { m: Member; tier?: boolean; online?: boolean; onOpen: () => void; onMessage?: () => void }) {
  const { userId } = useHome();
  const status = useOnline(userId, m.id, !!online);
  const label = tier && m.id !== userId && m.distance != null ? proximityLabel(walkMinutes(m.distance)) : "";
  return (
    <Box sx={{ display: "flex", alignItems: "center", borderBottom: `1px solid ${P.line}`, "&:hover": { background: P.hover } }}>
      <ButtonBase onClick={onOpen} sx={{ flex: 1, minWidth: 0, minHeight: 76, px: 2.5, gap: 1.75, justifyContent: "flex-start", textAlign: "left", fontFamily: P.font, color: P.ink900, ...press }}>
        <Box sx={{ position: "relative" }}>
          <Avatar src={m.image} size={52} />
          {status && <Box role="img" aria-label={status === "online" ? "Online" : "Offline"} sx={{ position: "absolute", right: 1, bottom: 1, width: 12, height: 12, borderRadius: "50%", border: `2px solid ${P.canvas}`, background: status === "online" ? P.sage : P.offline }} />}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ fontSize: 16, fontWeight: 600, ...oneLine }}>{m.name}</Box>
          {label && <Box sx={{ mt: 0.25, fontSize: 13, fontWeight: 600, color: P.accent }}>{label}</Box>}
          <Box sx={{ mt: 0.25, fontSize: 13, color: P.ink500 }}>{walkMinutes(m.distance)} minute walk</Box>
        </Box>
      </ButtonBase>
      {onMessage && (
        <ButtonBase aria-label={`Message ${m.name ?? ""}`} title="Message" onClick={only(onMessage)} sx={{ mr: 1.5, width: 44, height: 44, borderRadius: "50%", color: P.accent, ...press }}>
          <Icon icon="ph:chat-circle-dots-fill" width={26} />
        </ButtonBase>
      )}
    </Box>
  );
}

const useOpenMember = (onClose: () => void) => {
  const { openScreen, userId } = useHome();
  return (id: number) => {
    if (!id) return;
    onClose();
    openScreen(id === userId ? "/profile" : `/user-profile/${id}`);
  };
};

function useMembers(load: (() => Promise<Member[]>) | null) {
  const { fail } = useHome();
  const [list, setList] = useState<Member[] | null>(null);
  const [error, setError] = useState("");
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!load) return;
    let live = true;
    setList(null);
    setError("");
    load().then(
      (l) => live && setList(l),
      (e: Error) => {
        if (!live) return;
        if (e instanceof HomeApiError && e.expired) fail(e);
        setError(e.message);
      }
    );
    return () => {
      live = false;
    };
  }, [load, again, fail]);
  return { list, error, retry: () => setAgain((n) => n + 1) };
}

export interface PeopleQuery {
  kind: "school" | "hometown";
  title: string;
  value: string;
}
/** Everyone from the same school or hometown. */
export function PeopleScreen({ query, onClose }: { query: PeopleQuery | null; onClose: () => void }) {
  const load = useMemo(() => query && (() => (query.kind === "school" ? profileApi.sameSchool(query.value) : profileApi.sameHometown(query.value))), [query]);
  const { list, error, retry } = useMembers(load);
  const open = useOpenMember(onClose);
  return (
    <Screen open={!!query} onClose={onClose} title={query?.title ?? ""}>
      {error ? <Retry text={error} onClick={retry} /> : !list ? <Spinner /> : !list.length ? <Empty icon="ph:users">No user found</Empty> : list.map((m) => <Row key={m.id} m={m} tier onOpen={() => open(m.id)} />)}
    </Screen>
  );
}

/** Who liked my photo. */
export function LikedByScreen({ photo, onClose }: { photo: ProfilePhoto | null; onClose: () => void }) {
  const load = useMemo(() => photo && (() => profileApi.likedBy(photo.id)), [photo]);
  const { list, error, retry } = useMembers(load);
  const open = useOpenMember(onClose);
  const [big, setBig] = useState<string | null>(null);
  return (
    <Screen open={!!photo} onClose={onClose} title={list ? `Liked by ${list.length}` : "Liked by"}>
      <ButtonBase aria-label="Open photo" onClick={() => setBig(photo?.image ?? null)} sx={{ display: "block", width: "100%", height: 240 }}>
        <Pic src={photo?.image} />
      </ButtonBase>
      {error ? <Retry text={error} onClick={retry} /> : !list ? <Spinner /> : list.map((m) => <Row key={m.id} m={m} onOpen={() => open(m.id)} />)}
      <FullImage src={big} onClose={() => setBig(null)} />
    </Screen>
  );
}

/** My connections, with search. */
export function ConnectionsScreen({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { userId, fail, needApp } = useHome();
  const [list, setList] = useState<Member[]>([]);
  const [everyone, setEveryone] = useState<Member[]>([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const busy = useRef(false);
  const load = useCallback(
    async (p: number) => {
      if (busy.current) return;
      busy.current = true;
      setError("");
      try {
        const r = await profileApi.connections(userId, p);
        setList((l) => {
          const old = p === 1 ? [] : l;
          const seen = new Set(old.map((m) => m.id));
          return [...old, ...r.list.filter((m) => !seen.has(m.id))];
        });
        if (p === 1) setEveryone(r.everyone);
        setPages(r.pages);
        setPage(p);
      } catch (e) {
        if (e instanceof HomeApiError && e.expired) fail(e);
        setError((e as Error).message);
      } finally {
        busy.current = false;
      }
    },
    [userId, fail]
  );
  useEffect(() => {
    if (!open) return;
    setQ("");
    setPage(0);
    setList([]);
    load(1);
  }, [open, load]);
  const go = useOpenMember(onClose);
  const text = q.toUpperCase();
  const shown = text ? everyone.filter((m) => m.name?.toUpperCase().includes(text)) : list;
  return (
    <Screen open={open} onClose={onClose} title="Connections">
      <Box sx={{ position: "sticky", top: 0, zIndex: 1, px: 2.5, py: 1.5, background: P.canvas }}>
        <Box sx={{ height: 44, px: 1.75, display: "flex", alignItems: "center", gap: 1, borderRadius: "22px", background: P.surface2 }}>
          <Icon icon="ph:magnifying-glass" width={18} color={P.ink500} />
          <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" inputProps={{ "aria-label": "Search connections" }} sx={{ flex: 1, fontSize: 16, color: P.ink900, "&, & input": { fontFamily: P.font } }} />
        </Box>
      </Box>
      {shown.map((m) => (
        <Row key={m.id} m={m} online onOpen={() => go(m.id)} onMessage={() => needApp(`Open the app to message ${m.name ?? "them"}.`)} />
      ))}
      {error ? (
        <Retry text={error} onClick={() => load(page + 1)} />
      ) : !page ? (
        <Spinner />
      ) : !shown.length ? (
        <Empty icon="ph:users">No user found</Empty>
      ) : (
        !text && page < pages && (
          <>
            <Spinner py={2} />
            <NearEnd watch={page} onSeen={() => load(page + 1)} />
          </>
        )
      )}
    </Screen>
  );
}

/** Report a member: pick a reason, then Report. */
export function ReportScreen({ userId, onClose, onReported }: { userId: number | null; onClose: () => void; onReported: () => void }) {
  const { fail, show } = useHome();
  const [reasons, setReasons] = useState<{ reason_id: number; reason?: string }[] | null>(null);
  const [error, setError] = useState("");
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setReasons(null);
    setError("");
    setPick(0);
    profileApi.reportReasons().then(
      (r) => setReasons(r.reasons ?? []),
      (e: Error) => {
        if (e instanceof HomeApiError && e.expired) fail(e);
        setError(e.message);
      }
    );
  }, [fail]);
  useEffect(() => {
    if (userId) load();
  }, [userId, load]);
  const send = async () => {
    const reason = reasons?.[pick];
    if (!userId || !reason) return;
    setBusy(true);
    try {
      const r = await profileApi.report(userId, reason.reason_id);
      onReported();
      onClose();
      show({ title: "Alert", message: r.message || "Successfully reported" });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  let body: ReactNode = <Spinner />;
  if (error) body = <Retry text={error} onClick={load} />;
  else if (reasons)
    body = (
      <Box role="radiogroup" aria-label="Reason" sx={{ p: 2.5, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 1.25 }}>
        {reasons.map((r, i) => (
          <ButtonBase
            key={r.reason_id}
            role="radio"
            aria-checked={i === pick}
            onClick={() => setPick(i)}
            sx={{ minHeight: 56, px: 2, py: 1.5, gap: 1.5, justifyContent: "flex-start", textAlign: "left", borderRadius: "16px", background: P.surface, border: `1px solid ${i === pick ? P.accent : P.border}`, fontFamily: P.font, fontSize: 15, color: P.ink900, ...press }}
          >
            <Box sx={{ width: 20, height: 20, flexShrink: 0, boxSizing: "border-box", borderRadius: "50%", border: `2px solid ${i === pick ? P.accent : P.ink300}`, display: "grid", placeItems: "center" }}>
              {i === pick && <Box sx={{ width: 10, height: 10, borderRadius: "50%", background: P.accent }} />}
            </Box>
            {r.reason}
          </ButtonBase>
        ))}
      </Box>
    );
  return (
    <Screen open={!!userId} onClose={onClose} title="Report User" footer={!!reasons?.length && <BigButton kind="wave" loading={busy} onClick={send}>Report</BigButton>}>
      {body}
    </Screen>
  );
}
