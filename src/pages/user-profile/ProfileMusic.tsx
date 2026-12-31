import React, { useEffect, useRef } from "react";
import { Box, ButtonBase } from "@mui/material";
import { Icon } from "@iconify/react";
import { Song } from "../../services/profile/profileApi";
import { useHome } from "../home-tab/homeContext";
import { Strip } from "../home-tab/homeUi";
import { likeOf, player, songLink, toggleLike, usePlayer } from "./player";
import { useWhenReady } from "./ready";
import { CoverButton, oneLine, only, P, Pic, PlayBadge, press } from "./profileUi";

/** "Music (N)" and its cards, below the interests (iOS PTMusicCard). */
export function MusicSection({ songs, owner }: { songs: Song[]; owner: string }) {
  const whenReady = useWhenReady();
  return (
    <Box component="section" aria-label="Music" sx={{ mb: "-12px" }}>
      <Box component="h2" sx={{ m: 0, px: `${P.margin}px`, fontSize: 17, fontWeight: 600 }}>
        Music <Box component="span" sx={{ color: P.ink300 }}>({songs.length})</Box>
      </Box>
      <Strip label="Music" gap={1.5}>
        {songs.map((s, i) => (
          <Card key={s.id} s={s} onPlay={() => whenReady("music", () => player.play(songs, i, owner))} />
        ))}
      </Strip>
    </Box>
  );
}

function Card({ s, onPlay }: { s: Song; onPlay: () => void }) {
  const { share } = useHome();
  const { likes } = usePlayer();
  const like = likeOf(s, likes);
  const heart = () => toggleLike(s).catch(() => undefined); // the heart goes back by itself
  /* one tap plays, two quick taps on the picture like the song */
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const tapCover = () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = 0;
      heart();
      return;
    }
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      onPlay();
    }, 260);
  };
  const title = s.title || "Untitled";
  return (
    <Box onClick={onPlay} sx={{ position: "relative", width: 170, height: 192, flexShrink: 0, boxSizing: "border-box", mt: 0.75, mb: 1.75, "&:first-of-type": { ml: `${P.margin}px` }, "&:last-of-type": { mr: `${P.margin}px` }, p: "10px", borderRadius: "18px", background: P.surface, border: `1px solid ${P.border}`, boxShadow: "0 4px 10px rgba(0,0,0,.35)", cursor: "pointer" }}>
      <Box sx={{ position: "relative", height: 130 }}>
        <ButtonBase aria-label={`Play ${title}`} onClick={(e) => { e.stopPropagation(); if (e.detail) tapCover(); else onPlay(); }} sx={{ display: "block", width: 1, height: 1, boxSizing: "border-box", borderRadius: "14px", overflow: "hidden", border: `1px solid ${P.border}`, ...press }}>
          <Pic src={s.cover_image_url} icon="ph:music-note" />
        </ButtonBase>
        <CoverButton icon="ph:export-bold" label={`Share ${title}`} color={P.onWhite} size={30} onClick={() => share(songLink(s), title)} sx={{ top: 8, right: 8 }} />
        <PlayBadge size={36} sx={{ right: 8, bottom: 8, pointerEvents: "none" }} />
      </Box>
      <Box sx={{ mt: "6px", px: "2px", fontSize: 14, lineHeight: "18px", fontWeight: 500, ...oneLine }}>{title}</Box>
      <ButtonBase aria-label={like.liked ? "Unlike" : "Like"} aria-pressed={like.liked} onClick={only(heart)} sx={{ position: "relative", mt: 0, height: 18, px: "2px", gap: 0.5, borderRadius: 1, fontFamily: P.font, fontSize: 11, fontWeight: 500, color: P.ink500, "&::after": { content: '""', position: "absolute", inset: "-6px -10px" }, ...press }}>
        <Icon icon="ph:heart-fill" width={18} color={like.liked ? P.rose : P.ink300} />
        {like.count}
      </ButtonBase>
    </Box>
  );
}
