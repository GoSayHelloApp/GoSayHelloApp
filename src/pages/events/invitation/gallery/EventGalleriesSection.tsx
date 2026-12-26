import React from "react";
import { Box } from "@mui/material";
import { Icon } from "@iconify/react";
import { useNavigate } from "react-router-dom";
import { useGetPublicEventGalleriesQuery } from "../../../../services/events/galleryApi";
import type { Gallery } from "../../../../models/responseModels/galleries";
import { listTokens as tokens } from "../../listTokens";
import { Reveal, SectionLabel } from "../Primitives";

// The public event page's "Event gallery" section. Renders only public galleries (the
// backend already filters for anonymous callers; we re-filter for safety), auto-hides when
// there are none, and opens a full viewer (photo lightbox or video reel) on tap.

interface EventGalleriesSectionProps {
  /** Home opens the gallery inside its own page */
  onOpen?: (galleryId: number) => void;
  eventId: number;
  accent: string;
  numeral?: string;
}

const GalleryTile: React.FC<{ gallery: Gallery; accent: string; onOpen: () => void }> = ({
  gallery,
  onOpen,
}) => {
  const isVideo = gallery.gallery_type === "video";
  const isMixed = gallery.gallery_type === "mixed";
  // Mixed holds photos AND videos → use a neutral "item" noun; others are photo/video specific.
  const noun = isMixed ? "item" : isVideo ? "video" : "photo";
  const count = gallery.photo_count ?? 0;
  const metaText = count === 0 ? `No ${noun}s yet` : `${count} ${noun}${count === 1 ? "" : "s"}`;
  const hasImage = !!gallery.cover_image;

  // Two-zone card, matching iOS: cover photo on top, a clean white info shelf below.
  return (
    <Box
      onClick={onOpen}
      sx={{
        display: "flex",
        flexDirection: "column",
        borderRadius: "18px",
        overflow: "hidden",
        cursor: "pointer",
        background: tokens.color.raised,
        border: "0.5px solid rgba(255,255,255,0.10)",
        boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
        transition: "transform 200ms ease, box-shadow 200ms ease",
        "&:hover": { transform: "translateY(-3px)", boxShadow: "0 8px 22px rgba(0,0,0,0.5)" },
        "&:active": { transform: "scale(0.98)" },
      }}
    >
      {/* Photo zone */}
      <Box sx={{ position: "relative", width: "100%", aspectRatio: "5 / 4", background: "#2A231E" }}>
        {hasImage ? (
          <Box
            component="img"
            src={gallery.cover_image as string}
            alt={gallery.title}
            loading="lazy"
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.5,
              color: tokens.color.inkMuted,
            }}
          >
            <Icon icon={isMixed ? "mdi:image-multiple-outline" : isVideo ? "mdi:play-box-multiple-outline" : "mdi:image-multiple-outline"} width={34} height={34} />
            <Box sx={{ fontFamily: tokens.font.sans, fontSize: 11, fontWeight: 600, color: tokens.color.inkMuted }}>
              {`No ${noun}s yet`}
            </Box>
          </Box>
        )}

        {/* Centered play badge over the poster (video galleries) */}
        {isVideo && hasImage && (
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))",
            }}
          >
            <Icon icon="mdi:play-circle" width={44} height={44} color="rgba(255,255,255,0.96)" />
          </Box>
        )}
      </Box>

      {/* White info shelf */}
      <Box sx={{ px: 1.5, pt: 1.25, pb: 1.5, background: tokens.color.raised }}>
        <Box
          sx={{
            fontFamily: tokens.font.sans,
            fontWeight: 800,
            fontSize: 15,
            color: tokens.color.inkPrimary,
            lineHeight: 1.2,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {gallery.title}
        </Box>
        <Box sx={{ fontFamily: tokens.font.sans, fontWeight: 500, fontSize: 12, color: tokens.color.inkSecondary, mt: 0.4 }}>
          {metaText}
        </Box>
      </Box>
    </Box>
  );
};

const EventGalleriesSection: React.FC<EventGalleriesSectionProps> = ({ eventId, accent, numeral, onOpen }) => {
  const { data } = useGetPublicEventGalleriesQuery({ event_id: eventId });
  const navigate = useNavigate();
  const openGallery = (g: Gallery) =>
    onOpen ? onOpen(g.id) : navigate(`/event-details/${eventId}/gallery/${g.id}`, { state: { accent } });

  // Show every public gallery — even when it has no photos/videos yet (empty card).
  const galleries = (data?.galleries ?? []).filter((g) => g.visibility === "public");

  if (galleries.length === 0) return null;

  return (
    <Box sx={{ mb: { xs: 0, md: 8 } }}>
      <Reveal>
        <Box>
          <SectionLabel
            numeral={numeral}
            title={galleries.length === 1 ? "Photo and Video Gallery" : "Photo and Video Galleries"}
            accent={accent}
          />
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(auto-fill, minmax(150px, 1fr))",
                sm: "repeat(auto-fill, minmax(200px, 1fr))",
                lg: "repeat(auto-fill, minmax(240px, 1fr))",
              },
              gap: { xs: 1.5, md: 2 },
            }}
          >
            {galleries.map((g) => (
              <GalleryTile key={g.id} gallery={g} accent={accent} onOpen={() => openGallery(g)} />
            ))}
          </Box>
        </Box>
      </Reveal>
    </Box>
  );
};

export default EventGalleriesSection;
