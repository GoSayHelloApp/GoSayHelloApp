import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, CircularProgress, Snackbar, Slide } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate, useParams, useLocation, useSearchParams } from "react-router-dom";
import { useGetPublicGalleryQuery } from "../../services/events/galleryApi";
import type { GalleryPost, PublicGalleryResponse } from "../../models/responseModels/galleries";
import { listTokens as tokens, useDarkCanvas, pageContainerSx } from "./listTokens";
import HomeBackButton from "./HomeBackButton";
import { withAlpha } from "./invitation/useColorExtraction";
import PublicHeader from "../../components/events/PublicHeader";
import OpenApp from "../../components/events/OpenApp";
import MediaReel from "./invitation/gallery/MediaReel";
import GalleryPostCard from "./invitation/gallery/GalleryPostCard";
import { usePullToRefresh } from "./invitation/gallery/usePullToRefresh";
import { PullSpinner } from "./invitation/gallery/PullSpinner";

// Public gallery detail page (its own URL): /event-details/:eventId/gallery/:galleryId
// Same header as the event page (logo + back + Join Us / Login + Open app). Photo/cover galleries render as a
// card feed; video galleries as a one-card-per-screen reel.
interface Props {
  /** Set by the web app's Home, which shows the gallery inside its own page: no website header. */
  home?: { eventId: number; galleryId: number };
  onBack?: () => void;
}

const GalleryDetailPage = ({ home, onBack }: Props) => {
  useDarkCanvas();
  const params = useParams<{ eventId: string; galleryId: string }>();
  const inHome = !!home;
  const eventId = home ? String(home.eventId) : params.eventId;
  const galleryId = home ? String(home.galleryId) : params.galleryId;
  const navigate = useNavigate();
  const location = useLocation();
  const accent =
    (location.state as { accent?: string } | null)?.accent || (inHome ? tokens.color.brandOrange : tokens.color.fallbackAccent);

  // Inside Home the feed fills what is left under Home's bars.
  const rootRef = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    if (!inHome) return;
    const measure = () => rootRef.current && setTop(Math.round(rootRef.current.getBoundingClientRect().top + window.scrollY));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [inHome]);

  const [openApp, setOpenApp] = useState(false);
  const [openAppText, setOpenAppText] = useState("Open the GoSayHELLO app to continue.");
  const [toast, setToast] = useState<string | null>(null);

  const promptOpenApp = (text: string) => {
    setOpenAppText(text);
    setOpenApp(true);
  };
  const PAGE_SIZE = 10;
  const [pageNo, setPageNo] = useState(1);
  const { data, isFetching, isError, refetch } = useGetPublicGalleryQuery({
    gallery_id: Number(galleryId),
    page_no: pageNo,
  });

  // Accumulate posts across pages (the API returns 10 per page). Keep the gallery meta
  // stable so it doesn't blank while a later page is fetching.
  const [allPosts, setAllPosts] = useState<GalleryPost[]>([]);
  const [galleryMeta, setGalleryMeta] = useState<PublicGalleryResponse["gallery"] | null>(null);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    if (!data) return;
    if (data.gallery) setGalleryMeta(data.gallery);
    const pagePosts = data.posts ?? [];
    setHasMore(pageNo * PAGE_SIZE < (data.total_posts ?? 0));
    setAllPosts((prev) => {
      if (pageNo === 1) return pagePosts;
      const seen = new Set(prev.map((p) => p.id));
      return [...prev, ...pagePosts.filter((p) => !seen.has(p.id))];
    });
  }, [data, pageNo]);

  const gallery = galleryMeta;
  const isVideo = gallery?.gallery_type === "video";
  const isMixed = gallery?.gallery_type === "mixed";
  const isReel = isVideo || isMixed;   // reel-style (one card/screen, snap) for video + mixed
  const posts = allPosts;
  const title = gallery?.title || "Gallery";
  const loadingMore = isFetching && pageNo > 1;

  const loadMore = () => {
    if (isFetching || !hasMore) return;
    setPageNo((p) => p + 1);
  };
  const refresh = () => {
    setPageNo(1);
    return refetch();
  };

  const feedRef = useRef<HTMLDivElement>(null);
  const { pull, refreshing } = usePullToRefresh(feedRef, () => refresh());

  // A shared post link (…?post=<id>) → scroll to that post once it's loaded.
  const [searchParams] = useSearchParams();
  const targetPostId = Number(searchParams.get("post")) || null;
  const scrolledRef = useRef(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [galleryId]);

  useEffect(() => {
    if (!targetPostId || isReel || isFetching || posts.length === 0 || scrolledRef.current) return;
    const el = document.getElementById(`gpost-${targetPostId}`);
    if (el) {
      scrolledRef.current = true;
      // wait a tick for layout, then scroll the target card into view
      setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    }
  }, [targetPostId, isReel, isFetching, posts.length]);

  const goBack = () => {
    if (onBack) return onBack();
    if (window.history.length > 1) navigate(-1);
    else navigate(`/event-details/${eventId}`);
  };

  const goToEvent = () => (onBack ? onBack() : navigate(`/event-details/${eventId}`));

  // Share the same link iOS shares: the /share-gallery/{token} unfurl page (rich preview,
  // opens the app / App Store). Uses the native share sheet, else copies the link.
  const shareGallery = async () => {
    const token = gallery?.share_token;
    if (!token) {
      setToast("Share link isn't ready yet");
      return;
    }
    const base = (process.env.REACT_APP_PYTHON_API_BASE_URL || "https://pythonapi.gosayhelloapp.com/").replace(
      /\/?$/,
      "/"
    );
    const url = `${base}share-gallery/${encodeURIComponent(token)}`;
    const shareTitle = `${gallery?.event_name || "Event"} — ${gallery?.title || "Gallery"}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url });
      } else {
        await navigator.clipboard.writeText(url);
        setToast("Link copied ✓");
      }
    } catch {
      /* user dismissed the share sheet — ignore */
    }
  };

  // Share a single post — same gallery link with ?post=<id> (matches the iOS per-post share).
  const sharePost = async (postId: number) => {
    const token = gallery?.share_token;
    if (!token) {
      setToast("Share link isn't ready yet");
      return;
    }
    const base = (process.env.REACT_APP_PYTHON_API_BASE_URL || "https://pythonapi.gosayhelloapp.com/").replace(
      /\/?$/,
      "/"
    );
    const url = `${base}share-gallery/${encodeURIComponent(token)}?post=${postId}`;
    const shareTitle = `${gallery?.event_name || "Event"} — ${gallery?.title || "Gallery"}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url });
      } else {
        await navigator.clipboard.writeText(url);
        setToast("Link copied ✓");
      }
    } catch {
      /* dismissed — ignore */
    }
  };

  return (
    <Box
      ref={rootRef}
      sx={{
        position: "relative",
        boxSizing: "border-box", // passed on to everything inside (Home's main is content-box)
        // Home: phones use the whole screen; wider ones stop just above the bottom, eating Home's own bottom padding
        height: inHome
          ? { xs: `calc(100dvh - ${top}px)`, md: `calc(100dvh - ${top + 16}px)` }
          : "100vh",
        minHeight: inHome ? 380 : undefined,
        mb: inHome ? { md: "-48px" } : 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        background: inHome ? "none" : tokens.color.paper,
        color: tokens.color.inkPrimary,
        fontFamily: tokens.font.sans,
      }}
    >
      {/* Ambient accent wash — same as the event detail page */}
      <Box
        aria-hidden
        sx={{
          display: inHome ? "none" : "block",
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 520,
          zIndex: 0,
          pointerEvents: "none",
          background: `radial-gradient(60% 80% at 70% 10%, ${withAlpha(accent, 0.18)} 0%, ${withAlpha(
            accent,
            0
          )} 70%), linear-gradient(180deg, ${withAlpha(accent, 0.06)} 0%, ${withAlpha(accent, 0)} 100%)`,
        }}
      />

      {/* Shared public header */}
      {!inHome && (
        <Box sx={{ flexShrink: 0, position: "relative", zIndex: 2 }}>
          <PublicHeader
            accent={accent}
            onBack={goBack}
            onOpenApp={() => promptOpenApp("Open the GoSayHELLO app to continue.")}
            backLabel="Back"
          />
        </Box>
      )}

      {/* Gallery title */}
      <Box
        sx={{
          flexShrink: 0,
          position: "relative",
          zIndex: 2,
          ...(inHome ? { pt: 1, pl: "54px" } : { ...pageContainerSx, pt: { xs: 2, md: 3 } }),
          pb: { xs: 1.5, md: 2 },
        }}
      >
        {inHome && <HomeBackButton onClick={goBack} sx={{ position: "absolute", left: 0, top: 8 }} />}
        {gallery?.event_name && (
          <Box
            sx={{
              fontFamily: tokens.font.sans,
              fontSize: { xs: 11, md: 12 },
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: accent,
              mb: 0.75,
            }}
          >
            {gallery.event_name}
          </Box>
        )}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            flexWrap: "nowrap",
          }}
        >
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              fontFamily: tokens.font.serif,
              fontWeight: 500,
              fontSize: { xs: 18, md: 24 },
              letterSpacing: "-0.01em",
              lineHeight: 1.15,
              color: tokens.color.inkPrimary,
            }}
          >
            {title}
          </Box>

          {/* Event detail + Share (right side) */}
          <Box sx={{ display: "flex", gap: 1.25, flexShrink: 0 }}>
          <Box
            component="button"
            type="button"
            onClick={goToEvent}
            sx={{
              appearance: "none",
              cursor: "pointer",
              // phones, inside Home: the back arrow already goes there, leave the room to the title
              display: { xs: inHome ? "none" : "inline-flex", sm: "inline-flex" },
              alignItems: "center",
              gap: 0.75,
              px: 1.75,
              py: 0.875,
              borderRadius: 999,
              border: `1px solid ${withAlpha(accent, 0.35)}`,
              background: withAlpha(accent, 0.06),
              color: accent,
              fontFamily: tokens.font.sans,
              fontSize: 13,
              fontWeight: 700,
              WebkitTapHighlightColor: "transparent",
              transition: "background 0.15s ease, transform 0.1s ease",
              "&:hover": { background: withAlpha(accent, 0.12) },
              "&:active": { transform: "scale(0.97)" },
            }}
          >
            <Icon icon="mdi:calendar-blank-outline" width={16} height={16} />
            Event detail
          </Box>

          <Box
            component="button"
            type="button"
            onClick={shareGallery}
            sx={{
              appearance: "none",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              px: 1.75,
              py: 0.875,
              borderRadius: 999,
              border: "none",
              background: accent,
              color: "#fff",
              fontFamily: tokens.font.sans,
              fontSize: 13,
              fontWeight: 700,
              boxShadow: `0 4px 12px ${withAlpha(accent, 0.25)}`,
              WebkitTapHighlightColor: "transparent",
              transition: "transform 0.1s ease, box-shadow 0.15s ease, filter 0.15s ease",
              "&:hover": { filter: "brightness(1.05)", boxShadow: `0 6px 16px ${withAlpha(accent, 0.35)}` },
              "&:active": { transform: "scale(0.97)" },
            }}
          >
            <Icon icon="mdi:share-variant" width={16} height={16} />
            Share
          </Box>
          </Box>
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ position: "relative", zIndex: 1, flex: 1, minHeight: 0 }}>
        {posts.length === 0 && isFetching ? (
          <Box sx={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CircularProgress sx={{ color: accent }} />
          </Box>
        ) : isError || posts.length === 0 ? (
          <Box
            sx={{
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: tokens.color.inkMuted,
              fontFamily: tokens.font.sans,
            }}
          >
            {isMixed ? "No posts yet." : isVideo ? "No videos yet." : "No photos yet."}
          </Box>
        ) : isReel ? (
          <MediaReel
            posts={posts}
            accent={accent}
            mixed={isMixed}
            onToast={setToast}
            onSave={() =>
              promptOpenApp(
                `Open the GoSayHELLO app to save ${isMixed ? "media" : "videos"} to your gallery.`
              )
            }
            onSharePost={(pid) => sharePost(pid)}
            onRefresh={() => refresh()}
            targetPostId={targetPostId}
            onLoadMore={loadMore}
            loadingMore={loadingMore}
            hasMore={hasMore}
          />
        ) : (
          <Box sx={{ position: "relative", height: "100%", overflow: "hidden" }}>
            <PullSpinner pull={pull} refreshing={refreshing} />
            <Box
              ref={feedRef}
              sx={{
                height: "100%",
                overflowY: "auto",
                px: { xs: 2, sm: 3 },
                pt: 2,
                pb: 3,
                display: "flex",
                flexDirection: "column",
                gap: 2.5,
              }}
            >
              {posts.map((p) => (
                <Box key={p.id} id={`gpost-${p.id}`} sx={{ flexShrink: 0, scrollMarginTop: "8px" }}>
                  <GalleryPostCard
                    post={p}
                    accent={accent}
                    onToast={setToast}
                    onSave={() => promptOpenApp("Open the GoSayHELLO app to save photos to your gallery.")}
                    onSharePost={() => sharePost(p.id)}
                  />
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </Box>

      <Snackbar
        open={!!toast}
        autoHideDuration={2400}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        TransitionComponent={(props) => <Slide {...props} direction="up" />}
        sx={{ bottom: { xs: 24, sm: 32 } }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            pl: 1.25,
            pr: 2,
            py: 1.25,
            borderRadius: "999px",
            background: "rgba(28,27,34,0.96)",
            color: "#fff",
            boxShadow: "0 10px 30px rgba(0,0,0,0.28)",
            backdropFilter: "blur(6px)",
            fontFamily: tokens.font.sans,
            fontSize: 14,
            fontWeight: 600,
            maxWidth: "88vw",
          }}
        >
          <Box
            sx={{
              width: 26,
              height: 26,
              borderRadius: "50%",
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: toast?.startsWith("Couldn't")
                ? "rgba(235,90,60,0.18)"
                : "rgba(62,213,152,0.18)",
            }}
          >
            <Icon
              icon={toast?.startsWith("Couldn't") ? "mdi:alert-circle" : "mdi:check-bold"}
              width={16}
              height={16}
              color={toast?.startsWith("Couldn't") ? "#FF6B4A" : "#3ED598"}
            />
          </Box>
          <Box component="span" sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {toast?.replace(" ✓", "")}
          </Box>
        </Box>
      </Snackbar>

      {/* Add-media FAB → prompt to open the app. Aligned right with the header's content
          (same max-width + padding), so it lines up under the "Open app" button. */}
      <Box
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: { xs: 24, md: 32 },
          zIndex: 6,
          ...(inHome ? { px: 2 } : pageContainerSx),
          display: "flex",
          justifyContent: "flex-end",
          pointerEvents: "none",
        }}
      >
        <Box
          onClick={() =>
            promptOpenApp(
              `Open the GoSayHELLO app to add ${
                isMixed ? "photos or videos" : isVideo ? "videos" : "photos"
              } to this gallery.`
            )
          }
          aria-label={isMixed ? "Add posts" : isVideo ? "Add videos" : "Add photos"}
          sx={{
            pointerEvents: "auto",
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: accent,
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: `0 8px 22px ${withAlpha(accent, 0.42)}`,
            transition: "transform 0.15s ease, box-shadow 0.15s ease",
            "&:hover": { transform: "translateY(-2px)", boxShadow: `0 12px 28px ${withAlpha(accent, 0.5)}` },
            "&:active": { transform: "scale(0.94)" },
          }}
        >
          <Icon icon="mdi:plus" width={30} height={30} color="#fff" />
        </Box>
      </Box>

      <OpenApp dark eventId={eventId} openApp={openApp} setOpenApp={setOpenApp} text={openAppText} />
    </Box>
  );
};

export default GalleryDetailPage;
