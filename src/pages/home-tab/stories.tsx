import React, { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { homeApi } from "../../services/home/homeApi";
import { H } from "./homeUi";

/**
 * Members with a published GoSayHELLO Mag story, for the "🔥 Mag" button (same as iOS and Android):
 * the list is saved in the browser, shown right away, and refreshed in the background at most every 2 minutes.
 */
type Slugs = Record<number, string>;
const KEY = "mag_member_slugs_v1";
const FRESH_MS = 2 * 60 * 1000;
/** built-in Mag features about a member (Monte Applewhite) */
const FEATURES: Slugs = { 51: "the-story-behind-gosayhello" };

function saved(): Slugs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/* one list for the whole page, so an answer is never lost when a screen closes or reopens while loading */
let slugs = saved();
let askedAt = 0;
const listeners = new Set<() => void>();

function refresh() {
  if (document.hidden || Date.now() - askedAt < FRESH_MS) return;
  askedAt = Date.now();
  homeApi.storyMembers().then(
    (r) => {
      const next: Slugs = {};
      r.members?.forEach((m) => (next[m.user_id] = m.slug));
      slugs = next;
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage full or off */
      }
      listeners.forEach((l) => l());
    },
    () => {
      askedAt = 0; // keep the saved list and ask again next time
    }
  );
}

/** Gives the story slug of a member, if they have one. */
export function useStories(active: boolean): (userId: number) => string | undefined {
  const [, redraw] = useState(0);
  useEffect(() => {
    const l = () => redraw((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    refresh();
    const t = window.setInterval(refresh, 30000); // asks the server only when the list is 2 minutes old
    return () => window.clearInterval(t);
  }, [active]);
  return (id) => slugs[id] ?? FEATURES[id];
}

/** "🔥 Mag" button; opens the story on the Mag website in a new tab. White pill, or a black badge on Spotlight cards. */
export function StoryPill({ slug, name, badge }: { slug: string; name: string; badge?: boolean }) {
  return (
    <Box
      component="a"
      href={`https://gosayhello.io/mag/stories/${encodeURIComponent(slug)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`View ${name}'s Mag story (opens in a new tab)`}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      sx={{
        position: "relative", flexShrink: 0, display: "inline-flex", alignItems: "center", borderRadius: 999, color: H.orange, fontFamily: H.font, whiteSpace: "nowrap", textDecoration: "none", transition: "background .2s",
        "&:focus-visible": { outline: `2px solid ${H.orange}`, outlineOffset: 2 },
        ...(badge
          ? { flexDirection: "column", justifyContent: "center", gap: "2px", width: 34, height: 44, background: "#000", fontSize: 11.5, lineHeight: 1.15, fontWeight: 600, "&:hover": { background: "#241A13" }, "&::after": { content: '""', position: "absolute", inset: -8 } }
          : { gap: 0.5, height: 30, px: 1.5, background: "#fff", fontSize: 12.5, fontWeight: 700, "&:hover": { background: "#FFE9DA" } }),
      }}
    >
      <span aria-hidden style={badge ? { fontSize: 14 } : undefined}>🔥</span>Mag
    </Box>
  );
}
