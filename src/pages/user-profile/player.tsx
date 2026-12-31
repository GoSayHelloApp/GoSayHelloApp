import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Box, ButtonBase, Dialog, Slider } from "@mui/material";
import { Icon } from "@iconify/react";
import { profileApi, Song } from "../../services/profile/profileApi";
import { useHome } from "../home-tab/homeContext";
import { AddToPlaylist } from "./ProfilePlaylists";
import { oneLine, only, P, Pic, press } from "./profileUi";

/**
 * Music player, same as iOS MusicPlayerManager + MusicPlayerView + FullMusicPlayerVC.
 * One player for the whole page: the music goes on when the profile closes.
 */
interface State {
  songs: Song[];
  index: number;
  playing: boolean;
  time: number;
  duration: number;
  repeat: boolean;
  volume: number;
  /** shown under the title when the song has no owner name */
  owner: string;
  full: boolean;
  error: string;
  /** likes changed on this page; every card and the player read them from here */
  likes: Record<number, { liked: boolean; count: number }>;
}
let state: State = { songs: [], index: 0, playing: false, time: 0, duration: 0, repeat: false, volume: 1, owner: "", full: false, error: "", likes: {} };
const listeners = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const usePlayer = () => useSyncExternalStore(subscribe, () => state);

let audio: HTMLAudioElement | null = null;
function getAudio() {
  if (audio) return audio;
  const a = new Audio();
  a.preload = "metadata";
  a.ontimeupdate = () => set({ time: a.currentTime });
  a.ondurationchange = () => set({ duration: Number.isFinite(a.duration) ? a.duration : 0 });
  a.onplay = () => set({ playing: true });
  a.onpause = () => set({ playing: false });
  a.onerror = () => state.songs.length && set({ playing: false, error: "This song can't be played right now." });
  a.onended = () => {
    if (state.repeat) start(state.index);
    else if (state.index < state.songs.length - 1) start(state.index + 1);
    else set({ playing: false });
  };
  audio = a;
  return a;
}
const resume = () =>
  getAudio()
    .play()
    .catch((e: Error) => e.name !== "AbortError" && set({ playing: false }));

function start(index: number) {
  const song = state.songs[index];
  if (!song) return;
  set({ index, time: 0, duration: 0, error: "" });
  const a = getAudio();
  a.src = song.audio_url ?? "";
  resume();
}

export const player = {
  play(songs: Song[], index: number, owner: string) {
    const same = state.songs[state.index]?.id === songs[index]?.id;
    set({ songs, index, owner });
    if (!same) start(index);
    else if (!state.playing) resume();
  },
  toggle: () => (state.playing ? getAudio().pause() : resume()),
  next: () => state.index < state.songs.length - 1 && start(state.index + 1),
  previous: () => state.index > 0 && start(state.index - 1),
  /** back to the start of the song; plays it again when it has stopped */
  rewind: () => (state.playing ? player.seek(0) : start(state.index)),
  seek(t: number) {
    getAudio().currentTime = t;
    set({ time: t });
  },
  volume(v: number) {
    getAudio().volume = v;
    set({ volume: v });
  },
  repeat: () => set({ repeat: !state.repeat }),
  expand: (full: boolean) => set({ full }),
  close() {
    set({ songs: [], index: 0, playing: false, time: 0, duration: 0, full: false, error: "" });
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
  },
};

/* ------------------------------------------------------------------- likes */

export const likeOf = (s: Song, likes: State["likes"]) => likes[s.id] ?? { liked: s.is_liked === 1, count: s.like_count ?? 0 };

const busy = new Set<number>();
/** Shows the like right away and takes it back when the server says no. */
export async function toggleLike(s: Song) {
  if (busy.has(s.id)) return;
  busy.add(s.id);
  const was = likeOf(s, state.likes);
  const put = (v: { liked: boolean; count: number }) => set({ likes: { ...state.likes, [s.id]: v } });
  put({ liked: !was.liked, count: Math.max(0, was.count + (was.liked ? -1 : 1)) });
  try {
    const r = await profileApi.likeSong(s.id, !was.liked);
    if (r.liked !== undefined && r.like_count !== undefined) put({ liked: r.liked, count: r.like_count });
  } catch (e) {
    put(was);
    throw e;
  } finally {
    busy.delete(s.id);
  }
}
export const songLink = (s: Song) => `https://events.gosayhello.app/songs/${s.user_id}/${s.id}`;

/* --------------------------------------------------------------------- bar */

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

function RoundBtn({ icon, label, onClick, size = 44, icon2 = 0.5, color = "#fff", disabled }: { icon: string; label: string; onClick: () => void; size?: number; icon2?: number; color?: string; disabled?: boolean }) {
  return (
    <ButtonBase aria-label={label} title={label} disabled={disabled} onClick={only(onClick)} sx={{ width: size, height: size, flexShrink: 0, borderRadius: "50%", color, "&.Mui-disabled": { opacity: 0.35 }, ...press }}>
      <Icon icon={icon} width={Math.round(size * icon2)} />
    </ButtonBase>
  );
}

/** Mini player at the bottom of the page + the full screen player. `sx` places it above the tab bar. */
export function PlayerBar({ sx }: { sx?: object }) {
  const s = usePlayer();
  const home = useHome();
  const { show } = home;
  useEffect(() => {
    if (!s.error) return;
    show({ title: "Alert", message: s.error });
    set({ error: "" });
  }, [s.error, show]);
  const song = s.songs[s.index];
  if (!song) return null;
  const first = s.index === 0;
  const last = s.index === s.songs.length - 1;
  return (
    <>
      <Box
        role="region"
        aria-label="Music player"
        onClick={() => player.expand(true)}
        sx={{ position: "fixed", right: 0, zIndex: 18, height: 70, px: 1.5, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 1.5, background: "#2A231E", borderTop: `1px solid ${P.border}`, color: "#fff", fontFamily: P.font, cursor: "pointer", ...sx }}
      >
        <Box sx={{ width: 50, height: 50, flexShrink: 0, borderRadius: 1, overflow: "hidden" }}>
          <Pic src={song.cover_image_url} icon="ph:playlist-fill" bg="#3A3A3C" color="#fff" />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 700, ...oneLine }}>{song.title}</Box>
        <Box sx={{ display: "flex", gap: { xs: 0.5, sm: 1.5 } }}>
          <RoundBtn size={36} icon="ph:skip-back-fill" label="Previous song" disabled={first} onClick={player.previous} />
          <RoundBtn size={36} icon={s.playing ? "ph:pause-fill" : "ph:play-fill"} label={s.playing ? "Pause" : "Play"} onClick={player.toggle} />
          <RoundBtn size={36} icon="ph:skip-forward-fill" label="Next song" disabled={last} onClick={player.next} />
          <RoundBtn size={36} icon="ph:x-bold" label="Close player" onClick={player.close} />
        </Box>
        <Box aria-hidden sx={{ position: "absolute", left: 0, bottom: 0, height: 2, width: `${s.duration ? (s.time / s.duration) * 100 : 0}%`, background: P.accent }} />
      </Box>
      <FullPlayer s={s} song={song} first={first} last={last} />
    </>
  );
}

function FullPlayer({ s, song, first, last }: { s: State; song: Song; first: boolean; last: boolean }) {
  const home = useHome();
  const [drag, setDrag] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const like = likeOf(song, s.likes);
  const time = drag ?? s.time;
  return (
    <Dialog
      fullScreen
      open={s.full}
      onClose={() => player.expand(false)}
      aria-label={`Playing ${song.title ?? ""}`}
      PaperProps={{ sx: { background: "#33261A", backgroundImage: "none", color: "#fff", fontFamily: P.font } }}
    >
      <Box sx={{ width: "100%", maxWidth: 520, minHeight: "100dvh", mx: "auto", px: 2.5, pt: "calc(12px + env(safe-area-inset-top))", pb: "calc(20px + env(safe-area-inset-bottom))", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", "& > *": { flexShrink: 0 } }}>
        <Box sx={{ width: "100%", display: "flex", alignItems: "center" }}>
          <RoundBtn icon="ph:caret-down-bold" label="Close" onClick={() => player.expand(false)} />
          <Box sx={{ flex: 1 }} />
          <Box sx={{ fontSize: 14, fontWeight: 600 }}>{short(like.count)}</Box>
          <RoundBtn icon={like.liked ? "ph:heart-fill" : "ph:heart"} label={like.liked ? "Unlike" : "Like"} color={like.liked ? P.accent : "#fff"} onClick={() => toggleLike(song).catch((e) => home.fail(e, "Error"))} />
          <Box sx={{ width: 16 }} />
          <RoundBtn icon="ph:export" label="Share" onClick={() => home.share(songLink(song), song.title ?? "Song")} />
        </Box>
        <Box sx={{ mt: 2, width: "min(320px, 80vw, 34dvh)", aspectRatio: "1", flexShrink: 0, borderRadius: "20px", overflow: "hidden" }}>
          <Pic src={song.cover_image_url} icon="ph:playlist-fill" bg="#4A3D31" color="rgba(255,255,255,.5)" />
        </Box>
        <Box sx={{ minHeight: 40, pt: 1.5, boxSizing: "border-box" }}>
          {!!song.is_explicit_content && (
            <Box title="Explicit" sx={{ width: 20, height: 20, borderRadius: "3px", display: "grid", placeItems: "center", background: "#fff", color: "#000", fontSize: 10, fontWeight: 700 }}>
              E
            </Box>
          )}
        </Box>
        <Box component="h2" sx={{ m: 0, px: 2.5, maxWidth: "100%", boxSizing: "border-box", fontSize: 28, fontWeight: 700, lineHeight: 1.25, ...oneLine }}>
          {song.title}
        </Box>
        <Box sx={{ mt: 1, fontSize: 16, fontWeight: 500, color: "rgba(255,255,255,.8)" }}>{song.song_owner_name || s.owner || "Music"}</Box>
        <Box sx={{ width: "100%", px: 2.5, mt: 2, boxSizing: "border-box" }}>
          <Slider
            aria-label="Position"
            value={Math.min(time, s.duration || 0)}
            min={0}
            max={s.duration || 1}
            step={1}
            onChange={(_, v) => setDrag(v as number)}
            onChangeCommitted={(_, v) => {
              player.seek(v as number);
              setDrag(null);
            }}
            sx={{ color: "rgba(255,255,255,.6)", "& .MuiSlider-rail": { color: "rgba(255,255,255,.2)", opacity: 1 }, "& .MuiSlider-thumb": { width: 18, height: 18, color: "#fff" } }}
          />
          <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 500 }}>
            <span>{clock(time)}</span>
            <span>-{clock(Math.max(0, s.duration - time))}</span>
          </Box>
        </Box>
        <Box sx={{ mt: 2, display: "flex", alignItems: "center", gap: 4 }}>
          <RoundBtn size={50} icon="ph:skip-back-fill" label="Previous song" disabled={first} onClick={player.previous} />
          <RoundBtn size={60} icon2={0.7} icon={s.playing ? "ph:pause-fill" : "ph:play-fill"} label={s.playing ? "Pause" : "Play"} onClick={player.toggle} />
          <RoundBtn size={50} icon="ph:skip-forward-fill" label="Next song" disabled={last} onClick={player.next} />
        </Box>
        <Box sx={{ my: 2, display: "flex", gap: 3 }}>
          <RoundBtn icon="ph:arrow-counter-clockwise-bold" label="Start again" onClick={player.rewind} />
          <RoundBtn icon={s.repeat ? "ph:repeat-once-bold" : "ph:repeat-bold"} label={s.repeat ? "Repeat is on" : "Repeat is off"} color={s.repeat ? P.accent : "#fff"} onClick={player.repeat} />
        </Box>
        <Box sx={{ width: "100%", px: 2.5, mb: 2, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 2, color: "rgba(255,255,255,.6)" }}>
          <Icon icon="ph:speaker-low-fill" width={18} />
          <Slider
            aria-label="Volume"
            value={s.volume}
            min={0}
            max={1}
            step={0.01}
            onChange={(_, v) => player.volume(v as number)}
            sx={{ color: "rgba(255,255,255,.6)", "& .MuiSlider-rail": { color: "rgba(255,255,255,.2)", opacity: 1 }, "& .MuiSlider-thumb": { width: 18, height: 18, color: "#fff" } }}
          />
          <Icon icon="ph:speaker-high-fill" width={18} />
        </Box>
        <ButtonBase onClick={() => setAdding(true)} sx={{ mt: "auto", flexShrink: 0, width: "100%", height: 50, borderRadius: "12px", background: P.accent, fontFamily: P.font, fontSize: 16, fontWeight: 600, ...press }}>
          + Add To Playlist
        </ButtonBase>
      </Box>
      <AddToPlaylist open={adding} onClose={() => setAdding(false)} songId={song.id} />
    </Dialog>
  );
}
