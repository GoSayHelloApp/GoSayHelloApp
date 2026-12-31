import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, ButtonBase, InputBase } from "@mui/material";
import { Icon } from "@iconify/react";
import { Playlist, profileApi, Song } from "../../services/profile/profileApi";
import { HomeApiError } from "../../services/home/homeApi";
import { useHome } from "../home-tab/homeContext";
import { player } from "./player";
import { useWhenReady } from "./ready";
import { ActionSheet, BigButton, Empty, MenuAction, oneLine, only, P, Pic, PlayBadge, press, Retry, Screen, Spinner } from "./profileUi";

/** Playlists tab + playlist screens (iOS PTPlaylistRow, PlaylistDetailVC, CreatePlaylistVC, AddToPlaylistSheetVC). */

const songs = (n = 0) => `${n} ${n === 1 ? "song" : "songs"}`;
const card = { background: P.surface, borderRadius: "16px", border: `1px solid ${P.border}`, boxShadow: "0 3px 8px rgba(0,0,0,.35)" };
const opens = (label: string, run: () => void) => ({
  role: "button",
  tabIndex: 0,
  "aria-label": label,
  onClick: run,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      run();
    }
  },
});

function Row({ p, mine, onOpen, onMore }: { p: Playlist; mine: boolean; onOpen: () => void; onMore: () => void }) {
  return (
    <Box {...opens(`${p.name ?? "Untitled"}, ${songs(p.song_count)}`, onOpen)} sx={{ position: "relative", height: 90, boxSizing: "border-box", pl: "9px", pr: 2, display: "flex", alignItems: "center", gap: 1.75, cursor: "pointer", ...card, ...press }}>
      <Box sx={{ position: "relative", width: 72, height: 72, flexShrink: 0 }}>
        <Box sx={{ width: 1, height: 1, boxSizing: "border-box", borderRadius: "12px", overflow: "hidden", border: `1px solid ${P.border}` }}>
          <Pic src={p.image_url} icon="ph:playlist-duotone" bg={P.accentSoft} color={P.accent} />
        </Box>
        <PlayBadge size={28} sx={{ right: 4, bottom: 4 }} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, pr: mine ? 4 : 0 }}>
        <Box sx={{ fontSize: 16, fontWeight: 600, ...oneLine }}>{p.name || "Untitled"}</Box>
        <Box sx={{ mt: 0.75, display: "flex", alignItems: "center", gap: 0.625, fontSize: 13, color: P.ink500 }}>
          <Icon icon="ph:music-note-fill" width={13} color={P.accent} />
          {songs(p.song_count)}
        </Box>
      </Box>
      {mine ? (
        <ButtonBase aria-label={`Options for ${p.name ?? "playlist"}`} onClick={only(onMore)} sx={{ position: "absolute", top: 10, right: 10, width: 28, height: 28, borderRadius: "50%", background: P.surface2, color: P.ink700, "&::after": { content: '""', position: "absolute", inset: -8 }, ...press }}>
          <Icon icon="ph:dots-three-bold" width={20} />
        </ButtonBase>
      ) : (
        <Icon icon="ph:caret-right-bold" width={14} color={P.ink300} />
      )}
    </Box>
  );
}

/** Edit / Delete for my own playlists; used by the tab and by Add To Playlist. */
function usePlaylistMenu(reload: () => void, removed: (id: number) => void) {
  const { show, fail } = useHome();
  const [menu, setMenu] = useState<MenuAction[] | null>(null);
  const [edit, setEdit] = useState<Playlist | null>(null);
  const open = (p: Playlist) =>
    setMenu([
      { label: "Edit", run: () => setEdit(p) },
      {
        label: "Delete",
        danger: true,
        run: () =>
          show({
            title: "Delete Playlist",
            message: `Are you sure you want to delete "${p.name ?? ""}"?`,
            cancel: "Cancel",
            confirm: "Delete",
            onConfirm: () => profileApi.deletePlaylist(p.id).then(() => removed(p.id), fail),
          }),
      },
    ]);
  const node = (
    <>
      <ActionSheet actions={menu} onClose={() => setMenu(null)} />
      <PlaylistForm open={!!edit} playlist={edit ?? undefined} onClose={() => setEdit(null)} onSaved={reload} />
    </>
  );
  return { open, node };
}

function usePlaylists(userId: number, active: boolean) {
  const { fail } = useHome();
  const [list, setList] = useState<Playlist[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    profileApi.playlists(userId).then(setList, (e: Error) => {
      if (e instanceof HomeApiError && e.expired) fail(e);
      setError(e.message);
    });
  }, [userId, fail]);
  useEffect(() => {
    if (active) load();
  }, [active, load]);
  const removed = useCallback((id: number) => setList((l) => l?.filter((p) => p.id !== id) ?? null), []);
  return { list, error, load, removed };
}

export function PlaylistsTab({ userId, mine, owner }: { userId: number; mine: boolean; owner: string }) {
  const { list, error, load, removed } = usePlaylists(userId, true);
  const [open, setOpen] = useState<Playlist | null>(null);
  const menu = usePlaylistMenu(load, removed);
  const whenReady = useWhenReady();
  if (!list) return error ? <Retry text={error} onClick={load} /> : <Spinner />;
  return (
    <>
      {list.length ? (
        <Box sx={{ px: `${P.margin}px`, pt: 1.25, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "repeat(auto-fill, minmax(340px, 1fr))" }, gap: 1.5 }}>
          {list.map((p) => (
            <Row key={p.id} p={p} mine={mine} onOpen={() => whenReady("playlists", () => setOpen(p))} onMore={() => whenReady("playlists", () => menu.open(p))} />
          ))}
        </Box>
      ) : (
        <Empty icon="ph:playlist-fill">No playlists</Empty>
      )}
      <PlaylistScreen playlist={open} mine={mine} owner={owner} onClose={() => setOpen(null)} onChanged={load} />
      {menu.node}
    </>
  );
}

/** The songs of one playlist. */
function PlaylistScreen({ playlist, mine, owner, onClose, onChanged }: { playlist: Playlist | null; mine: boolean; owner: string; onClose: () => void; onChanged: () => void }) {
  const { fail, show, toast } = useHome();
  const [name, setName] = useState("");
  const [list, setList] = useState<Song[] | null>(null);
  const [error, setError] = useState("");
  const id = playlist?.id;
  const load = useCallback(() => {
    if (!id) return;
    setError("");
    profileApi.playlist(id).then(
      (r) => {
        if (r.name) setName(r.name);
        setList(r.list_of_songs ?? []);
      },
      (e: Error) => {
        if (e instanceof HomeApiError && e.expired) fail(e);
        setError(e.message);
      }
    );
  }, [id, fail]);
  useEffect(() => {
    if (!playlist) return;
    setName(playlist.name || "Playlist");
    setList(null);
    load();
  }, [playlist, load]);
  const remove = (s: Song) =>
    show({
      title: "Remove Song",
      message: `Are you sure you want to remove "${s.title ?? "this song"}" from this playlist?`,
      cancel: "Cancel",
      confirm: "Remove",
      onConfirm: async () => {
        if (!id) return;
        try {
          const r = await profileApi.removeFromPlaylist(id, s.id);
          if (r.removed === false) return show({ title: "Info", message: r.message || "Song not found in playlist" });
          toast(r.message || "Song removed from playlist successfully");
          setList((l) => l?.filter((x) => x.id !== s.id) ?? null);
          onChanged();
        } catch (e) {
          fail(e, "Error");
        }
      },
    });
  return (
    <Screen open={!!playlist} onClose={onClose} title={name}>
      {error ? (
        <Retry text={error} onClick={load} />
      ) : !list ? (
        <Spinner />
      ) : !list.length ? (
        <Box sx={{ py: 12, textAlign: "center", fontSize: 16, fontWeight: 500, color: P.ink500 }}>No songs in this playlist</Box>
      ) : (
        <Box sx={{ px: "15px", py: 1, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2 }}>
          {list.map((s, i) => (
            <Box key={s.id} {...opens(`Play ${s.title ?? "song"}`, () => player.play(list, i, owner))} sx={{ position: "relative", height: 129, boxSizing: "border-box", p: 2, display: "flex", alignItems: "center", gap: 2, cursor: "pointer", ...card, ...press }}>
              <Box sx={{ position: "relative", width: 100, height: 100, flexShrink: 0 }}>
                <Box sx={{ width: 1, height: 1, borderRadius: "12px", overflow: "hidden" }}>
                  <Pic src={s.cover_image_url} icon="ph:playlist-fill" bg={P.surface2} color="rgba(221,131,67,.6)" />
                </Box>
                <PlayBadge size={56} sx={{ right: -12, bottom: -12, boxShadow: "none" }} />
              </Box>
              <Box sx={{ alignSelf: "flex-start", flex: 1, minWidth: 0 }}>
                <Box sx={{ fontSize: 17, fontWeight: 600, ...oneLine }}>{s.title}</Box>
                {s.duration && (
                  <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 0.75, fontSize: 13, fontWeight: 500 }}>
                    <Icon icon="ph:waveform-bold" width={15} color={P.accent} />
                    {s.duration}
                  </Box>
                )}
              </Box>
              {mine && (
                <ButtonBase aria-label={`Remove ${s.title ?? "song"}`} title="Remove" onClick={only(() => remove(s))} sx={{ position: "absolute", right: 12, bottom: 12, width: 36, height: 36, borderRadius: "50%", background: P.surface2, color: "#FF6B62", boxShadow: "0 2px 4px rgba(0,0,0,.4)", ...press }}>
                  <Icon icon="ph:trash" width={19} />
                </ButtonBase>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Screen>
  );
}

/** Create Playlist / Edit Playlist: Public or Private, cover image, name. */
function PlaylistForm({ open, playlist, songId, onClose, onSaved }: { open: boolean; playlist?: Playlist; songId?: number; onClose: () => void; onSaved: () => void }) {
  const { fail, show, toast } = useHome();
  const [name, setName] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!open) return;
    setEditing(!!playlist);
    setName(playlist?.name ?? "");
    setPrivate(playlist?.is_private === 1);
    setImage(null);
  }, [open, playlist]);
  useEffect(() => {
    if (!image) return setPreview("");
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  const save = async () => {
    if (!name.trim()) return show({ title: "Error", message: "Please enter a playlist name" });
    setBusy(true);
    try {
      const p = { name: name.trim(), isPrivate, image };
      const r = playlist ? await profileApi.updatePlaylist(playlist.id, p) : await profileApi.createPlaylist({ ...p, songId });
      toast(r.message || (playlist ? "Playlist updated successfully" : "Playlist created successfully"));
      onSaved();
      onClose();
    } catch (e) {
      fail(e, "Error");
    } finally {
      setBusy(false);
    }
  };
  const cover = preview || playlist?.image_url;
  return (
    <Screen
      open={open}
      onClose={onClose}
      title={editing ? "Edit Playlist" : "Create Playlist"}
      footer={
        <BigButton kind="wave" loading={busy} onClick={save}>
          {editing ? "Update" : "Create"}
        </BigButton>
      }
    >
      <Box sx={{ p: 2.5, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2.5 }}>
        <Box role="radiogroup" aria-label="Who can see it" sx={{ display: "flex", p: "4px", borderRadius: "24px", background: P.surface2 }}>
          {["Public", "Private"].map((t, i) => (
            <ButtonBase key={t} role="radio" aria-checked={isPrivate === !!i} onClick={() => setPrivate(!!i)} sx={{ flex: 1, height: 42, borderRadius: "21px", fontFamily: P.font, fontSize: 15, fontWeight: 600, background: isPrivate === !!i ? P.accent : "transparent", color: isPrivate === !!i ? "#fff" : P.ink700, ...press }}>
              {t}
            </ButtonBase>
          ))}
        </Box>
        <ButtonBase onClick={() => file.current?.click()} sx={{ minHeight: 76, borderRadius: "16px", background: P.accentSoft, border: `1.5px dashed ${P.accent}`, fontFamily: P.font, fontSize: 15, fontWeight: 600, lineHeight: 1.5, whiteSpace: "pre-line", color: P.accent, ...press }}>
          {"🎨 Select Cover Image\nJPG / PNG (Optional)"}
        </ButtonBase>
        <input ref={file} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => { setImage(e.target.files?.[0] ?? null); e.target.value = ""; }} />
        <Box sx={{ width: 160, height: 160, mx: "auto", borderRadius: "16px", overflow: "hidden", display: "grid", placeItems: "center", background: P.surface2, fontSize: 14, color: P.ink500 }}>
          {cover ? <Pic src={cover} alt="Cover" /> : "No Image"}
        </Box>
        <InputBase
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="Playlist name"
          inputProps={{ "aria-label": "Playlist name" }}
          sx={{ height: 52, px: 2, borderRadius: "14px", background: P.surface2, border: `1px solid ${P.border}`, fontFamily: P.font, fontSize: 16, color: P.ink900, "& input": { fontFamily: P.font } }}
        />
      </Box>
    </Screen>
  );
}

/** From the music player: put this song in one of my playlists. */
export function AddToPlaylist({ open, onClose, songId }: { open: boolean; onClose: () => void; songId: number }) {
  const { userId, show, fail, toast } = useHome();
  const { list, error, load, removed } = usePlaylists(userId, open);
  const [create, setCreate] = useState(false);
  const menu = usePlaylistMenu(load, removed);
  const add = (p: Playlist) =>
    show({
      title: "Add To Playlist",
      message: `Are you sure you want to add this music to "${p.name ?? ""}"?`,
      cancel: "Cancel",
      confirm: "Add",
      onConfirm: async () => {
        try {
          const r = await profileApi.addToPlaylist(p.id, songId);
          toast(r.message || (r.added ? `Song added to "${p.name ?? ""}"` : "Song already exists in playlist"));
          onClose();
        } catch (e) {
          fail(e, "Error");
        }
      },
    });
  return (
    <Screen open={open} onClose={onClose} title="Add To Playlist" width={480}>
      <Box sx={{ p: 2.5, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 1.5 }}>
        <BigButton kind="black" icon="ph:plus-bold" onClick={() => setCreate(true)}>
          Create New Playlist
        </BigButton>
        {error ? <Retry text={error} onClick={load} /> : !list ? <Spinner /> : list.map((p) => <Row key={p.id} p={p} mine onOpen={() => add(p)} onMore={() => menu.open(p)} />)}
      </Box>
      <PlaylistForm open={create} songId={songId} onClose={() => setCreate(false)} onSaved={onClose} />
      {menu.node}
    </Screen>
  );
}
