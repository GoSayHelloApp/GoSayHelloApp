import React, { ReactNode, useEffect, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress, Dialog, InputBase, useMediaQuery } from "@mui/material";
import { Icon } from "@iconify/react";
import { listTokens } from "../events/listTokens";
import { Recent, recents, RecentStore } from "./homeUtils";

/** iOS Home layout in the colours of the login page: warm dark brown + brand orange. */
export const H = {
  bg: listTokens.color.paper,
  card: listTokens.color.raised,
  panel: "rgba(255,255,255,0.05)",
  chip: listTokens.color.iosFieldBg,
  sheet: listTokens.color.raised,
  line: "rgba(255,255,255,0.10)",
  chipLine: "rgba(255,255,255,0.18)",
  text: "#FFFFFF",
  soft: "rgba(255,255,255,0.72)",
  mute: "rgba(255,255,255,0.55)",
  orange: listTokens.color.brandOrange,
  grad: listTokens.brandGrad,
  green: "#5CAE6B",
  purple: "#6B59CC",
  red: "#FF6666",
  font: listTokens.font.sans,
};

export const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;
export const noScrollbar = { scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } } as const;
const focusRing = { "&:focus-visible": { outline: `2px solid ${H.orange}`, outlineOffset: 2 } };

/* ----------------------------------------------------------------- buttons */

type BtnKind = "orange" | "green" | "purple" | "dark" | "danger" | "red" | "outline";
const KIND: Record<BtnKind, object> = {
  orange: { background: H.grad, color: "#fff", boxShadow: "0 6px 18px rgba(236,125,48,.28)" },
  green: { background: H.green, color: "#fff" },
  purple: { background: H.purple, color: "#fff" },
  dark: { background: "#2F2721", color: "#fff", border: "1px solid rgba(255,255,255,0.25)" },
  outline: { background: "transparent", color: H.orange, border: `1.5px solid ${H.orange}` },
  danger: { background: "#2F2721", color: H.red, border: "1px solid rgba(204,51,51,0.6)" },
  red: { background: "#B82E2E", color: "#fff" },
};

export function Btn({
  kind = "orange",
  children,
  onClick,
  loading,
  disabled,
  icon,
  sx,
}: {
  kind?: BtnKind;
  children: ReactNode;
  onClick?: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  sx?: object;
}) {
  return (
    <ButtonBase
      disabled={disabled || loading}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      sx={{
        height: 40,
        px: 2,
        gap: 0.75,
        borderRadius: 999,
        fontFamily: H.font,
        fontWeight: 700,
        fontSize: 14,
        whiteSpace: "nowrap",
        transition: "transform .15s ease, filter .2s ease",
        "&:hover": { filter: "brightness(1.12)" },
        "&:active": { transform: "scale(.95)" },
        ...focusRing,
        ...KIND[kind],
        ...sx,
      }}
    >
      {loading ? (
        <CircularProgress size={18} sx={{ color: "inherit" }} />
      ) : (
        <>
          {icon && <Icon icon={icon} width={16} />}
          {children}
        </>
      )}
    </ButtonBase>
  );
}

export function Chip({
  children,
  on,
  mine,
  onClick,
  icon,
  endIcon,
  small,
}: {
  children: ReactNode;
  on?: boolean;
  /** an interest you have too: orange star + tint */
  mine?: boolean;
  onClick?: () => void;
  icon?: string;
  endIcon?: string;
  small?: boolean;
}) {
  return (
    <ButtonBase
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      sx={{
        flexShrink: 0,
        height: small ? 30 : 34,
        px: small ? 1.4 : 1.75,
        gap: 0.6,
        borderRadius: 999,
        border: "1px solid",
        borderColor: on ? H.orange : mine ? "rgba(236,125,48,.55)" : H.chipLine,
        background: on ? H.orange : mine ? "rgba(236,125,48,.20)" : H.chip,
        color: "#fff",
        fontFamily: H.font,
        fontWeight: 600,
        fontSize: 13,
        whiteSpace: "nowrap",
        transition: "background .2s, border-color .2s, transform .15s",
        "&:hover": { borderColor: H.orange },
        "&:active": { transform: "scale(.95)" },
        ...focusRing,
      }}
    >
      {mine && <Icon icon="mdi:star" width={14} color={H.orange} />}
      {icon && <Icon icon={icon} width={15} />}
      {children}
      {endIcon && <Icon icon={endIcon} width={13} />}
    </ButtonBase>
  );
}

export function IconBtn({
  icon,
  label,
  onClick,
  size = 38,
  active,
  sx,
}: {
  icon: string;
  label: string;
  onClick?: () => void;
  size?: number;
  active?: boolean;
  sx?: object;
}) {
  return (
    <ButtonBase
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: "50%",
        background: H.chip,
        border: `1px solid ${active ? H.orange : H.chipLine}`,
        color: active ? H.orange : "#fff",
        transition: "border-color .2s, background .2s",
        "&:hover": { borderColor: H.orange },
        ...focusRing,
        ...sx,
      }}
    >
      <Icon icon={icon} width={Math.round(size * 0.46)} />
    </ButtonBase>
  );
}

/* ------------------------------------------------------------------ images */

export function Photo({ src, alt, sx, icon = "mdi:account" }: { src?: string; alt: string; sx?: object; icon?: string }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  const base = { width: "100%", height: "100%", display: "block", background: "#2F2721", ...sx };
  if (!src || bad)
    return (
      <Box role="img" aria-label={alt} sx={{ ...base, display: "grid", placeItems: "center", color: "#7C726A" }}>
        <Icon icon={icon} width="45%" />
      </Box>
    );
  return (
    <Box
      component="img"
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setBad(true)}
      sx={{ ...base, objectFit: "cover" }}
    />
  );
}

/* ------------------------------------------------------------------ sheets */

/** Bottom sheet on phones, centred card on wide screens. */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 520,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const phone = useMediaQuery("(max-width:699px)");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-label={typeof title === "string" ? title : undefined}
      slotProps={{ backdrop: { sx: { background: "rgba(0,0,0,.7)", backdropFilter: "blur(6px)" } } }}
      sx={{ "& .MuiDialog-container": { alignItems: phone ? "flex-end" : "center" } }}
      PaperProps={{
        sx: {
          m: phone ? 0 : 2,
          width: "100%",
          maxWidth: phone ? "100%" : width,
          maxHeight: phone ? "90dvh" : "86vh",
          borderRadius: phone ? "28px 28px 0 0" : "28px",
          background: H.sheet,
          backgroundImage: "none",
          border: `1px solid ${H.line}`,
          color: H.text,
          fontFamily: H.font,
          boxShadow: "0 30px 80px rgba(0,0,0,.7)",
        },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, p: 2.5, pb: 1.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box component="h2" sx={{ m: 0, fontSize: 23, fontWeight: 800, lineHeight: 1.2 }}>
            {title}
          </Box>
          {subtitle && <Box sx={{ mt: 0.5, fontSize: 14, color: H.mute }}>{subtitle}</Box>}
        </Box>
        <IconBtn icon="ph:x-bold" label="Close" onClick={onClose} size={34} />
      </Box>
      <Box sx={{ px: 2.5, pb: 2.5, overflowY: "auto", flex: 1, scrollbarColor: "#4A3F37 transparent" }}>{children}</Box>
      {footer && (
        <Box sx={{ p: 2, display: "flex", gap: 1.5, borderTop: `1px solid ${H.line}`, "&& > *": { flex: 1, height: 48 } }}>
          {footer}
        </Box>
      )}
    </Dialog>
  );
}

/** Pick one row, then Apply (iOS EventCategoryPickerSheetVC). */
export function PickerSheet({
  open,
  onClose,
  title,
  options,
  selected,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  options: string[];
  selected: number;
  onApply: (index: number) => void;
}) {
  const [index, setIndex] = useState(selected);
  useEffect(() => {
    if (open) setIndex(selected);
  }, [open, selected]);
  const apply = (i: number) => {
    onClose();
    onApply(i);
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      width={440}
      footer={
        <>
          <Btn kind="dark" onClick={() => apply(0)}>
            Reset
          </Btn>
          <Btn onClick={() => apply(index)}>Apply</Btn>
        </>
      }
    >
      <Box role="radiogroup" aria-label={title}>
        {options.map((o, i) => (
          <ButtonBase
            key={`${o}-${i}`}
            role="radio"
            aria-checked={i === index}
            onClick={() => setIndex(i)}
            sx={{
              width: "100%",
              minHeight: 50,
              px: 1,
              justifyContent: "space-between",
              borderRadius: 2,
              fontFamily: H.font,
              fontSize: 16,
              fontWeight: i === index ? 700 : 500,
              color: i === index ? H.orange : "#fff",
              "&:hover": { background: H.panel },
              ...focusRing,
            }}
          >
            {o}
            <Icon
              icon={i === index ? "ph:radio-button-fill" : "ph:circle"}
              width={22}
              color={i === index ? H.orange : "#666"}
            />
          </ButtonBase>
        ))}
      </Box>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ search */

export function SearchField({
  value,
  onChange,
  onSubmit,
  onFocus,
  onClear,
  placeholder,
  height = 48,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  onFocus?: () => void;
  onClear: () => void;
  placeholder: string;
  height?: number;
}) {
  return (
    <Box
      component="form"
      role="search"
      onSubmit={(e: React.FormEvent) => {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur(); // closes the phone keyboard
        onSubmit?.();
      }}
      sx={{
        flex: 1,
        minWidth: 0,
        height,
        display: "flex",
        alignItems: "center",
        gap: 1,
        px: 1.75,
        borderRadius: 999,
        border: `1.5px solid ${H.orange}`,
        background: "#2A231E",
        transition: "box-shadow .2s",
        "&:focus-within": { boxShadow: "0 0 0 4px rgba(236,125,48,.18)" },
      }}
    >
      <Icon icon="ph:magnifying-glass" width={20} color="#A39C95" />
      <InputBase
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onClick={onFocus}
        placeholder={placeholder}
        inputProps={{ "aria-label": placeholder, enterKeyHint: "search" }}
        sx={{ flex: 1, minWidth: 0, color: "#fff", fontFamily: H.font, fontSize: 16, "& input": { fontFamily: `${H.font} !important` }, "& input::placeholder": { color: "#A39C95", opacity: 1 } }}
      />
      {value && (
        <ButtonBase type="button" aria-label="Clear search" onClick={onClear} sx={{ borderRadius: "50%", color: "#A39C95", ...focusRing }}>
          <Icon icon="ph:x-circle-fill" width={20} />
        </ButtonBase>
      )}
    </Box>
  );
}

const RECENT_ICON = { ai: "ph:sparkle-fill", interest: "ph:magnifying-glass", name: "ph:user" };

/**
 * iOS SearchSuggestView: recents while the bar is empty, suggestions + AI row while typing.
 * It takes its own space under the search bar; `embedded` = inside the Find your people card.
 */
export function SuggestPanel({
  store,
  query,
  rows,
  embedded,
  message,
  onEmpty,
  onRow,
  onAI,
  onRecent,
}: {
  store: RecentStore;
  /** "" shows the recents */
  query: string;
  rows: string[];
  embedded?: boolean;
  message?: { title: string; subtitle: string } | null;
  /** the last recent search was removed */
  onEmpty?: () => void;
  onRow: (label: string) => void;
  onAI: (query: string) => void;
  onRecent: (r: Recent) => void;
}) {
  const [list, setList] = useState<Recent[]>(() => recents.all(store));
  useEffect(() => setList(recents.all(store)), [store, query]);

  const orange = (t: string) => <Box component="span" sx={{ color: H.orange }}>{t}</Box>;
  const inner = (icon: string, label: ReactNode, sub?: string) => (
    <>
      <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: "11px", display: "grid", placeItems: "center", background: "rgba(255,255,255,.10)" }}>
        <Icon icon={icon} width={20} color={icon.startsWith("ph:sparkle") ? H.orange : "rgba(255,255,255,.7)"} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ fontSize: 16, fontWeight: 700, ...ellipsis }}>{label}</Box>
        {sub && <Box sx={{ fontSize: 13, color: H.mute }}>{sub}</Box>}
      </Box>
    </>
  );
  const pad = embedded ? 0.5 : 1.25;
  const row = (key: string, icon: string, label: ReactNode, onClick: () => void, sub?: string, end?: ReactNode) => (
    <Box key={key} sx={{ display: "flex", alignItems: "center", borderRadius: 3, "&:hover": { background: H.panel } }}>
      <ButtonBase onClick={onClick} sx={{ flex: 1, minWidth: 0, minHeight: 56, px: pad, gap: 1.5, justifyContent: "flex-start", fontFamily: H.font, textAlign: "left", borderRadius: 3, ...focusRing }}>
        {inner(icon, label, sub)}
      </ButtonBase>
      {end}
    </Box>
  );
  const note = (icon: string, title: string, subtitle: string) => (
    <Box role="status" sx={{ minHeight: 56, px: pad, display: "flex", alignItems: "center", gap: 1.5, "& > div:last-of-type > div": { whiteSpace: "normal" } }}>
      {inner(icon, title, subtitle)}
    </Box>
  );

  let body: ReactNode;
  if (message) body = note("ph:magnifying-glass", message.title, message.subtitle);
  else if (!query)
    body = (
      <>
        <Box sx={{ minHeight: 28, display: "flex", justifyContent: "space-between", alignItems: "center", px: pad }}>
          <Box sx={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", color: H.mute }}>RECENT</Box>
          {list.length > 0 && (
            <ButtonBase
              onClick={() => {
                recents.save(store, []);
                setList([]);
                onEmpty?.();
              }}
              sx={{ color: H.orange, fontFamily: H.font, fontWeight: 600, fontSize: 13, p: 0.5, borderRadius: 1, ...focusRing }}
            >
              Clear all
            </ButtonBase>
          )}
        </Box>
        {!list.length && note("ph:clock", "No recent searches", "Your searches show up here")}
        {list.map((r) =>
          row(
            `${r.kind}-${r.label}`,
            r.kind === "name" && store === "events_search_recents_v1" ? "ph:magnifying-glass" : RECENT_ICON[r.kind],
            r.label,
            () => onRecent(r),
            r.kind === "ai" ? "AI search" : undefined,
            <ButtonBase
              aria-label={`Remove ${r.label}`}
              onClick={() => {
                recents.remove(store, r);
                const left = recents.all(store);
                setList(left);
                if (!left.length) onEmpty?.();
              }}
              sx={{ p: 1.25, color: H.mute, borderRadius: "50%", ...focusRing }}
            >
              <Icon icon="ph:x" width={15} />
            </ButtonBase>
          )
        )}
      </>
    );
  else
    body = (
      <>
        {rows.map((r) => row(r, "ph:magnifying-glass", r, () => onRow(r)))}
        {row("ai", "ph:sparkle-fill", <>{orange("Search ")}“{query}”{orange(" with AI")}</>, () => onAI(query))}
      </>
    );

  return (
    <Box data-suggest sx={embedded ? { mt: 1.5 } : { mt: 1, p: 0.75, borderRadius: 4, background: H.card, border: `1px solid ${H.line}` }}>
      {body}
    </Box>
  );
}

/**
 * Leave search mode when the user taps outside the search bar and its suggestions, or presses Escape.
 * Leaving moves the page, so it waits until the tap has reached what was tapped (a Wave button, say).
 */
export function useClickAway<T extends HTMLElement>(active: boolean, onAway: () => void) {
  const ref = useRef<T>(null);
  const cb = useRef(onAway);
  cb.current = onAway;
  useEffect(() => {
    if (!active) return;
    let outside = false;
    let timer = 0;
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      outside = !ref.current?.contains(t) && !t.closest?.("[data-suggest]");
    };
    const up = () => {
      if (outside) timer = window.setTimeout(() => cb.current(), 80);
      outside = false;
    };
    const cancel = () => (outside = false); // a scroll, not a tap
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      (document.activeElement as HTMLElement | null)?.blur();
      cb.current();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", cancel);
    document.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", cancel);
      document.removeEventListener("keydown", key);
    };
  }, [active]);
  return ref;
}

/* ------------------------------------------------------------------ layout */

/** Horizontal strip that swipes on phones and gets arrow buttons with a mouse. */
export function Strip({ children, gap = 1.5, label }: { children: ReactNode; gap?: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const next = { left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 };
    setEdge((p) => (p.left === next.left && p.right === next.right ? p : next));
  };
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [children]);
  const arrow = (dir: -1 | 1) => (
    <IconBtn
      icon={dir < 0 ? "ph:caret-left-bold" : "ph:caret-right-bold"}
      label={dir < 0 ? "Scroll left" : "Scroll right"}
      onClick={() => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" })}
      sx={{
        position: "absolute",
        top: "50%",
        mt: "-19px",
        [dir < 0 ? "left" : "right"]: 4,
        zIndex: 2,
        background: "rgba(42,35,30,.95)",
        boxShadow: "0 6px 18px rgba(0,0,0,.6)",
        display: "none",
        "@media (hover:hover)": { display: "inline-flex" },
      }}
    />
  );
  return (
    <Box sx={{ position: "relative" }}>
      <Box
        ref={ref}
        onScroll={measure}
        role="group"
        aria-label={label}
        sx={{ display: "flex", gap, overflowX: "auto", py: 0.5, ...noScrollbar }}
      >
        {children}
      </Box>
      {edge.left && arrow(-1)}
      {edge.right && arrow(1)}
    </Box>
  );
}

export const SectionTitle = ({ children, sx }: { children: ReactNode; sx?: object }) => (
  <Box component="h2" sx={{ m: 0, fontFamily: H.font, fontSize: { xs: 21, md: 23 }, fontWeight: 800, letterSpacing: "-.01em", ...sx }}>
    {children}
  </Box>
);

export const Shimmer = ({ sx }: { sx?: object }) => (
  <Box
    sx={{
      borderRadius: "20px",
      background: "linear-gradient(100deg,#1E1814 30%,#2A231E 50%,#1E1814 70%)",
      backgroundSize: "200% 100%",
      animation: "gshShimmer 1.4s linear infinite",
      "@keyframes gshShimmer": { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } },
      "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      ...sx,
    }}
  />
);

export function EmptyState({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <Box sx={{ py: 7, px: 2, textAlign: "center" }}>
      <Box sx={{ fontSize: 20, fontWeight: 800 }}>{title}</Box>
      <Box sx={{ mt: 1, mb: 2.5, mx: "auto", maxWidth: 380, color: H.mute, fontSize: 15 }}>{text}</Box>
      {action && <Btn onClick={onAction}>{action}</Btn>}
    </Box>
  );
}
