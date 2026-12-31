import React, { CSSProperties, ReactNode, useEffect, useState } from "react";
import { Box, ButtonBase, CircularProgress, Dialog, useMediaQuery } from "@mui/material";
import { Icon } from "@iconify/react";
import { H } from "../home-tab/homeUi";

/** Sizes and type of the iOS profile (ProfileDesignTokens.swift) in the dark colours of web Home. */
export const P = {
  canvas: H.bg,
  surface: H.card,
  surface2: H.chip,
  line: H.line,
  /** text, from strongest to weakest */
  ink900: H.text,
  ink700: "rgba(255,255,255,.85)",
  ink500: "rgba(255,255,255,.6)",
  ink300: "rgba(255,255,255,.4)",
  /** icons and text on the white buttons that lie on pictures */
  onWhite: "#0B0B0F",
  hover: "rgba(255,255,255,.05)",
  accent: H.orange,
  accentDark: "#C96E2F",
  accentSoft: "rgba(236,125,48,.14)",
  sage: "#7DB892",
  offline: "#8E8A86",
  rose: "#F0605F",
  green: H.green,
  link: "#4DB8E8",
  border: H.line,
  margin: 20,
  cardShadow: "0 4px 14px rgba(0,0,0,.35)",
  floatShadow: "0 4px 12px rgba(0,0,0,.4)",
  font: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, sans-serif',
};

export const oneLine = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;
export const press = {
  transition: "transform .15s ease, filter .2s ease, opacity .2s",
  "&:active": { transform: "scale(.97)" },
  "&:focus-visible": { outline: `2px solid ${P.accent}`, outlineOffset: 2 },
};
/** a tap on a button inside a card must not also open the card */
export const only = (f?: () => void) => (e: React.MouseEvent) => {
  e.stopPropagation();
  f?.();
};
export const fullName = (p?: { first_name?: string; last_name?: string } | null) =>
  [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();

/* ----------------------------------------------------------------- buttons */

/** "black" is black on iOS; on the dark page it turns white to stay the strongest button */
type Kind = "wave" | "black" | "green" | "plain" | "plainGlow";
const KIND: Record<Kind, CSSProperties> = {
  wave: { background: `linear-gradient(100deg, ${P.accent}, ${P.accentDark})`, color: "#fff", boxShadow: "0 8px 18px rgba(221,131,67,.28)" },
  black: { background: "#fff", color: P.onWhite, boxShadow: "0 8px 18px rgba(0,0,0,.35)" },
  green: { background: P.green, color: "#fff", boxShadow: "0 8px 18px rgba(92,174,107,.28)" },
  plain: { background: P.surface2, color: P.ink900 },
  plainGlow: { background: P.surface2, color: P.ink900, boxShadow: "0 8px 18px rgba(221,131,67,.28)" },
};
export function BigButton({ kind, children, onClick, loading, disabled, icon }: { kind: Kind; children: ReactNode; onClick: () => void; loading?: boolean; disabled?: boolean; icon?: string }) {
  return (
    <ButtonBase
      disabled={loading || disabled}
      onClick={onClick}
      style={KIND[kind]}
      sx={{ flex: 1, width: "100%", height: 52, gap: 1.25, borderRadius: "26px", fontFamily: P.font, fontSize: 15, fontWeight: 600, "&:hover": { filter: "brightness(1.05)" }, "&.Mui-disabled": { opacity: 0.7 }, ...press }}
    >
      {loading ? (
        <CircularProgress size={20} sx={{ color: "inherit" }} />
      ) : (
        <>
          {icon && <Icon icon={icon} width={18} />}
          {children}
        </>
      )}
    </ButtonBase>
  );
}

/** Round white button on top of a picture. */
export function CoverButton({ icon, label, color, onClick, size = 36, sx }: { icon: string; label: string; color: string; onClick: () => void; size?: number; sx?: object }) {
  return (
    <ButtonBase
      aria-label={label}
      title={label}
      onClick={only(onClick)}
      sx={{ position: "absolute", width: size, height: size, borderRadius: "50%", background: "#fff", color, boxShadow: "0 3px 8px rgba(0,0,0,.45)", ...press, ...sx }}
    >
      <Icon icon={icon} width={Math.round(size * 0.52)} />
    </ButtonBase>
  );
}

/** Black circle with an orange triangle. */
export const PlayBadge = ({ size, sx }: { size: number; sx?: object }) => (
  <Box aria-hidden sx={{ position: "absolute", width: size, height: size, borderRadius: "50%", display: "grid", placeItems: "center", background: "#000", color: P.accent, boxShadow: "0 0 6px rgba(255,255,255,.9)", ...sx }}>
    <Icon icon="ph:play-fill" width={Math.round(size * 0.46)} />
  </Box>
);

/* ------------------------------------------------------------------ images */

export function Pic({ src, alt = "", icon = "ph:image", bg = P.surface2, color = P.ink300, sx }: { src?: string | null; alt?: string; icon?: string; bg?: string; color?: string; sx?: object }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  const base = { display: "block", width: "100%", height: "100%", background: bg, ...sx };
  if (!src || bad)
    return (
      <Box role={alt ? "img" : undefined} aria-label={alt || undefined} sx={{ ...base, display: "grid", placeItems: "center", color }}>
        <Icon icon={icon} width="40%" />
      </Box>
    );
  return <Box component="img" src={src} alt={alt} loading="lazy" draggable={false} onError={() => setBad(true)} sx={{ ...base, objectFit: "cover" }} />;
}

export const Avatar = ({ src, size, sx }: { src?: string; size: number; sx?: object }) => (
  <Box sx={{ width: size, height: size, flexShrink: 0, borderRadius: "50%", overflow: "hidden", ...sx }}>
    <Pic src={src} icon="ph:user-fill" />
  </Box>
);

/** One picture on a black screen; a tap anywhere closes it. */
export function FullImage({ src, onClose }: { src: string | null; onClose: () => void }) {
  const [shown, setShown] = useState(src);
  useEffect(() => {
    if (src) setShown(src);
  }, [src]);
  return (
    <Dialog fullScreen open={!!src} onClose={onClose} aria-label="Photo" PaperProps={{ sx: { background: "#000", backgroundImage: "none" } }}>
      <Box onClick={onClose} sx={{ height: "100dvh", display: "grid", placeItems: "center", cursor: "zoom-out" }}>
        {shown && <Box component="img" src={shown} alt="" sx={{ maxWidth: "100%", maxHeight: "100dvh", objectFit: "contain" }} />}
      </Box>
      <CoverButton icon="ph:caret-left-bold" label="Back" color={P.onWhite} size={44} onClick={onClose} sx={{ position: "fixed", left: 20, top: "calc(12px + env(safe-area-inset-top))" }} />
    </Dialog>
  );
}

/* ----------------------------------------------------------------- screens */

/** A screen pushed on top of the profile: full screen on phones, a centred card on wide screens. */
export function Screen({ open, onClose, title, children, footer, width = 560 }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; width?: number }) {
  const phone = useMediaQuery("(max-width:699px)");
  return (
    <Dialog
      fullScreen={phone}
      open={open}
      onClose={onClose}
      aria-label={title}
      PaperProps={{ sx: { m: phone ? 0 : 2, width: "100%", maxWidth: phone ? "none" : width, height: phone ? "100dvh" : "86vh", borderRadius: phone ? 0 : "24px", background: P.canvas, backgroundImage: "none", color: P.ink900, fontFamily: P.font } }}
    >
      <Box sx={{ flexShrink: 0, display: "grid", gridTemplateColumns: "44px 1fr 44px", alignItems: "center", gap: 1, px: 2, pb: 1.5, pt: phone ? "calc(12px + env(safe-area-inset-top))" : 1.5, borderBottom: `1px solid ${P.line}` }}>
        <ButtonBase aria-label="Back" onClick={onClose} sx={{ width: 44, height: 44, borderRadius: "50%", ...press }}>
          <Icon icon="ph:caret-left-bold" width={22} />
        </ButtonBase>
        <Box component="h2" sx={{ m: 0, textAlign: "center", fontSize: 19, fontWeight: 700, ...oneLine }}>
          {title}
        </Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", scrollbarColor: "#4A3F37 transparent" }}>{children}</Box>
      {footer && <Box sx={{ flexShrink: 0, p: 2, pb: "calc(16px + env(safe-area-inset-bottom))", display: "flex", borderTop: `1px solid ${P.line}` }}>{footer}</Box>}
    </Dialog>
  );
}

export interface MenuAction {
  label: string;
  danger?: boolean;
  disabled?: boolean;
  run: () => void;
}
/** iOS action sheet; Cancel is always there. */
export function ActionSheet({ actions, onClose }: { actions: MenuAction[] | null; onClose: () => void }) {
  const phone = useMediaQuery("(max-width:699px)");
  const [list, setList] = useState<MenuAction[]>([]);
  useEffect(() => {
    if (actions) setList(actions); // keep the rows while the sheet closes
  }, [actions]);
  const row = { width: "100%", height: 56, fontFamily: P.font, fontSize: 18, "&:hover": { background: "rgba(255,255,255,.05)" }, "&:focus-visible": { background: "rgba(255,255,255,.1)" } };
  return (
    <Dialog
      open={!!actions}
      onClose={onClose}
      aria-label="Options"
      sx={{ "& .MuiDialog-container": { alignItems: phone ? "flex-end" : "center" } }}
      PaperProps={{ sx: { m: 1, mb: phone ? "calc(8px + env(safe-area-inset-bottom))" : 1, width: "calc(100% - 16px)", maxWidth: 380, background: "transparent", boxShadow: "none", backgroundImage: "none" } }}
    >
      <Box sx={{ borderRadius: "14px", overflow: "hidden", background: P.surface2, "& > * + *": { borderTop: `1px solid ${P.line}` } }}>
        {list.map((a) => (
          <ButtonBase
            key={a.label}
            disabled={a.disabled}
            onClick={() => {
              onClose();
              a.run();
            }}
            sx={{ ...row, color: a.danger ? "#FF6B62" : P.ink900, "&.Mui-disabled": { opacity: 0.4 } }}
          >
            {a.label}
          </ButtonBase>
        ))}
      </Box>
      <ButtonBase onClick={onClose} sx={{ ...row, mt: 1, borderRadius: "14px", background: P.surface2, fontWeight: 600, color: P.ink900, "&:hover": { background: "#352C26" } }}>
        Cancel
      </ButtonBase>
    </Dialog>
  );
}

/* ------------------------------------------------------------------- small */

export const Spinner = ({ py = 5 }: { py?: number }) => (
  <Box role="status" aria-label="Loading" sx={{ py, display: "grid", placeItems: "center" }}>
    <CircularProgress size={30} sx={{ color: P.accent }} />
  </Box>
);

export const Empty = ({ icon, children }: { icon: string; children: ReactNode }) => (
  <Box sx={{ height: 160, pt: 5, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5, fontSize: 14, color: P.ink500, textAlign: "center" }}>
    <Icon icon={icon} width={44} color={P.ink300} />
    {children}
  </Box>
);

export const Retry = ({ text, onClick }: { text: string; onClick: () => void }) => (
  <Box role="alert" sx={{ minHeight: 64, py: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 1.5, fontSize: 13, color: P.ink500 }}>
    {text}
    <ButtonBase onClick={onClick} sx={{ fontFamily: P.font, fontSize: 13, fontWeight: 600, color: P.accent, p: 0.5, borderRadius: 1, ...press }}>
      Retry
    </ButtonBase>
  </Box>
);
