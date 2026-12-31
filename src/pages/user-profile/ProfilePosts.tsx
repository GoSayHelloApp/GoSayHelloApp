import React, { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Dialog, useMediaQuery } from "@mui/material";
import { Icon } from "@iconify/react";
import { profileApi, ProfilePhoto } from "../../services/profile/profileApi";
import { useHome } from "../home-tab/homeContext";
import { NearEnd } from "./NearEnd";
import { LikedByScreen } from "./ProfilePeople";
import { CoverButton, only, P, Pic, Spinner } from "./profileUi";

/** Posts tab: 3 photos in a row, and the photo viewer (iOS ptPostsGrid, ListOfImagesVC). */
interface Props {
  photos: ProfilePhoto[];
  mine: boolean;
  /** pages loaded so far; more = there is another page */
  page: number;
  more: boolean;
  onMore: () => void;
  onChange: (id: number, p: Partial<ProfilePhoto> | null) => void;
}

export function PostsTab({ photos, mine, page, more, onMore, onChange }: Props) {
  const { show, fail } = useHome();
  const [open, setOpen] = useState<number | null>(null);
  const [likedBy, setLikedBy] = useState<ProfilePhoto | null>(null);
  const remove = (p: ProfilePhoto) =>
    show({
      title: "Alert",
      message: "Are you sure you want to remove this photo?",
      cancel: "No",
      confirm: "Yes",
      onConfirm: async () => {
        try {
          const r = await profileApi.deletePhoto(p.id);
          onChange(p.id, null);
          show({ title: "Alert", message: r.message || "Post removed Successfully!" });
        } catch (e) {
          fail(e);
        }
      },
    });
  return (
    <>
      <Box sx={{ minHeight: 200, display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", alignContent: "start", gap: "2px" }}>
        {photos.map((p, i) => (
          <Box key={p.id} sx={{ position: "relative", aspectRatio: "1", overflow: "hidden", background: P.surface2 }}>
            <ButtonBase aria-label={`Open photo ${i + 1}`} onClick={() => setOpen(i)} sx={{ position: "absolute", inset: 0, width: 1, height: 1, "&:focus-visible": { outline: `3px solid ${P.accent}`, outlineOffset: -3 } }}>
              <Pic src={p.image} />
            </ButtonBase>
            {mine && (
              <>
                <Box aria-hidden sx={{ position: "absolute", inset: "auto 0 0 0", height: "45%", pointerEvents: "none", background: "linear-gradient(transparent, rgba(0,0,0,.6))" }} />
                <ButtonBase
                  aria-label={`${p.number_of_likes ?? 0} likes, see who liked it`}
                  onClick={only(() => setLikedBy(p))}
                  sx={{ position: "absolute", left: { xs: 6, sm: 12 }, bottom: { xs: 6, sm: 10 }, p: 0.5, gap: 0.75, borderRadius: 2, color: "#fff", fontFamily: P.font, fontSize: 13, fontWeight: 600, "&:focus-visible": { outline: "2px solid #fff" } }}
                >
                  <Icon icon="ph:heart-fill" width={24} color={P.rose} />
                  {!!p.number_of_likes && p.number_of_likes}
                </ButtonBase>
                <CoverButton icon="ph:x-bold" label="Remove photo" color={P.onWhite} size={24} onClick={() => remove(p)} sx={{ top: 7, right: 7, "&::after": { content: '""', position: "absolute", inset: -7 } }} />
              </>
            )}
          </Box>
        ))}
      </Box>
      {more && <NearEnd watch={page} onSeen={onMore} />}
      <Viewer start={open} onClose={() => setOpen(null)} {...{ photos, mine, page, more, onMore, onChange }} onRemove={remove} onLikes={setLikedBy} />
      <LikedByScreen photo={likedBy} onClose={() => setLikedBy(null)} />
    </>
  );
}

/** All photos below each other, starting at the one that was tapped. */
function Viewer({ start, onClose, photos, mine, page, more, onMore, onChange, onRemove, onLikes }: Props & { start: number | null; onClose: () => void; onRemove: (p: ProfilePhoto) => void; onLikes: (p: ProfilePhoto) => void }) {
  const { fail } = useHome();
  const phone = useMediaQuery("(max-width:699px)");
  const busy = useRef(false);
  const first = useRef<HTMLDivElement>(null);
  const open = start !== null;
  const [from, setFrom] = useState(0);
  useEffect(() => {
    if (start !== null) setFrom(start);
  }, [start]);
  useEffect(() => {
    if (open && !photos.length) onClose(); // the last photo was removed
  }, [open, photos.length, onClose]);
  /* photos above the first one load late and push it down: hold it in place until the person scrolls */
  const hold = useRef(true);
  const place = () => hold.current && first.current?.scrollIntoView({ block: "start" });
  const letGo = () => {
    hold.current = false;
  };
  const like = async (p: ProfilePhoto) => {
    if (busy.current) return;
    busy.current = true;
    const liked = p.is_like === 1;
    try {
      await profileApi.likePhoto(p.id, !liked);
      onChange(p.id, { is_like: liked ? 0 : 1 });
    } catch (e) {
      fail(e);
    } finally {
      busy.current = false;
    }
  };
  return (
    <Dialog
      fullScreen={phone}
      open={open}
      onClose={onClose}
      aria-label="Photos"
      TransitionProps={{
        onEnter: () => {
          hold.current = true;
        },
        onEntering: place,
        onEntered: place,
      }}
      PaperProps={{ sx: { m: phone ? 0 : 2, width: "100%", maxWidth: phone ? "none" : 680, height: phone ? "100dvh" : "92vh", borderRadius: phone ? 0 : "24px", background: P.canvas, backgroundImage: "none", fontFamily: P.font } }}
    >
      <Box onWheel={letGo} onTouchMove={letGo} onPointerDown={letGo} onKeyDown={letGo} sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        {photos.map((p, i) => {
          const liked = p.is_like === 1;
          return (
            <Box key={p.id} ref={i === from ? first : undefined} sx={{ position: "relative", minHeight: 160, mb: 1.5, background: P.surface2 }}>
              <Box component="img" src={p.image} alt={`${i + 1} of ${photos.length}`} loading={Math.abs(i - from) < 3 ? "eager" : "lazy"} onLoad={place} sx={{ display: "block", width: "100%" }} />
              <ButtonBase
                aria-label={mine ? "See who liked it" : liked ? "Unlike" : "Like"}
                aria-pressed={mine ? undefined : liked}
                onClick={() => (mine ? onLikes(p) : like(p))}
                sx={{ position: "absolute", left: 14, bottom: 14, width: 46, height: 46, borderRadius: "50%", color: "#fff", background: !mine && liked ? P.accent : "#2D3439", boxShadow: P.floatShadow, "&:active": { transform: "scale(.94)" } }}
              >
                <Icon icon={!mine && liked ? "ph:heart-fill" : "ph:heart-bold"} width={24} />
              </ButtonBase>
              {mine && <CoverButton icon="ph:x-bold" label="Remove photo" color={P.onWhite} onClick={() => onRemove(p)} sx={{ top: 14, right: 14 }} />}
            </Box>
          );
        })}
        {more && (
          <>
            <Spinner py={2} />
            <NearEnd watch={page} onSeen={onMore} />
          </>
        )}
      </Box>
      <CoverButton icon="ph:caret-left-bold" label="Back" color={P.onWhite} size={44} onClick={onClose} sx={{ left: 14, top: "calc(14px + env(safe-area-inset-top))" }} />
    </Dialog>
  );
}
