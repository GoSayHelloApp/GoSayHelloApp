import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { Box, ButtonBase, CircularProgress, Dialog } from "@mui/material";
import { Icon } from "@iconify/react";
import { listTokens as tokens } from "../../pages/events/listTokens";
import { withAlpha } from "../../pages/events/invitation/useColorExtraction";

/**
 * Shared building blocks for the sign-up onboarding screens, matching the iOS app
 * (HomeTownVC, SchoolVC, EducationLevelVC, WorkVC, BusinessInfoVCV, PreferencesVC):
 *  - OnboardingHeader: back chevron (hidden during first sign-up), title, orange "Skip" on the right
 *  - OnboardingCTA: the big bottom button ("Save  →", "Continue  →", "Save & Continue  →")
 *  - useOnboardingAlert: the iOS SignupAlert card (icon, title, message, one button;
 *    tapping outside closes it without running the action)
 */

const C = tokens.color;
export const ORANGE = C.brandOrange;
export const ARROW = "  →";

/* ------------------------------------------------------------------ header */

type HeaderProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** shown only when set (iOS: hidden on first sign-up, shown in edit mode) */
  onBack?: () => void;
  /** shown only when set (iOS: first sign-up only) */
  onSkip?: () => void;
  skipLabel?: string;
  /** "large" = BusinessInfo / Preferences style: big left-aligned title + orange accent pill */
  variant?: "center" | "large";
  /** right-side element for the large variant (e.g. "0 / 10" counter pill) */
  aside?: ReactNode;
};

export function OnboardingHeader({
  title,
  subtitle,
  onBack,
  onSkip,
  skipLabel = "Skip",
  variant = "center",
  aside,
}: HeaderProps) {
  const back = onBack ? (
    <ButtonBase
      onClick={onBack}
      aria-label="Back"
      sx={{
        width: 36,
        height: 36,
        borderRadius: "50%",
        color: C.inkPrimary,
        "&:hover": { background: "rgba(255,255,255,0.06)" },
      }}
    >
      <Icon icon="ph:caret-left-bold" width={20} />
    </ButtonBase>
  ) : (
    <Box sx={{ width: 36, height: 36 }} />
  );
  const skip = onSkip ? (
    <ButtonBase
      onClick={onSkip}
      sx={{
        px: 1,
        height: 36,
        borderRadius: 2,
        color: ORANGE,
        fontFamily: tokens.font.sans,
        fontWeight: variant === "large" ? 700 : 600,
        fontSize: variant === "large" ? 14 : 15,
        "&:hover": { background: withAlpha(ORANGE, 0.1) },
      }}
    >
      {skipLabel}
    </ButtonBase>
  ) : (
    <Box sx={{ width: 36, height: 36 }} />
  );

  if (variant === "large") {
    return (
      <Box sx={{ mb: 3 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 1,
          }}
        >
          {back}
          {skip}
        </Box>
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Box
            component="h1"
            sx={{
              m: 0,
              fontFamily: tokens.font.sans,
              fontWeight: 800,
              fontSize: { xs: 30, md: 34 },
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              color: C.inkPrimary,
            }}
          >
            {title}
          </Box>
          {aside}
        </Box>
        <Box
          sx={{
            width: 40,
            height: 4,
            borderRadius: 4,
            background: ORANGE,
            mt: 1.5,
            mb: 1.5,
          }}
        />
        {subtitle && (
          <Box
            sx={{
              fontSize: 15,
              color: C.inkSecondary,
              fontFamily: tokens.font.sans,
            }}
          >
            {subtitle}
          </Box>
        )}
        <Box sx={{ height: "1px", background: C.line, mt: 2.5 }} />
      </Box>
    );
  }

  return (
    <Box sx={{ mb: 3 }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "auto 1fr auto",
          alignItems: "center",
          gap: 1,
          pb: 1.5,
          borderBottom: `1px solid ${C.line}`,
        }}
      >
        {back}
        <Box
          component="h1"
          sx={{
            m: 0,
            textAlign: "center",
            fontFamily: tokens.font.sans,
            fontWeight: 800,
            fontSize: { xs: 20, md: 22 },
            color: C.inkPrimary,
          }}
        >
          {title}
        </Box>
        {skip}
      </Box>
      {subtitle && (
        <Box
          sx={{
            textAlign: "center",
            fontSize: 14,
            color: C.inkSecondary,
            mt: 2,
            fontFamily: tokens.font.sans,
          }}
        >
          {subtitle}
        </Box>
      )}
    </Box>
  );
}

/** "Business " + orange "Profile" style title */
export const AccentTitle = ({
  plain,
  accent,
}: {
  plain: string;
  accent: string;
}) => (
  <>
    {plain}
    <Box component="span" sx={{ color: ORANGE }}>
      {accent}
    </Box>
  </>
);

/* --------------------------------------------------------------------- CTA */

type CTAProps = {
  children: ReactNode;
  onClick?: () => void;
  loading?: boolean;
  /** iOS keeps the button tappable but greys it (e.g. "Select 3 more to continue") */
  muted?: boolean;
  disabled?: boolean;
  height?: number;
  sx?: object;
};

export function OnboardingCTA({
  children,
  onClick,
  loading,
  muted,
  disabled,
  height = 54,
  sx,
}: CTAProps) {
  return (
    <ButtonBase
      onClick={loading || disabled ? undefined : onClick}
      disabled={disabled}
      sx={{
        width: "100%",
        height,
        borderRadius: "15px",
        background: muted ? "#3A312A" : tokens.brandGrad,
        color: muted ? C.inkSecondary : "#FFFFFF",
        fontFamily: tokens.font.sans,
        fontWeight: 700,
        fontSize: 17,
        whiteSpace: "pre",
        boxShadow: muted ? "none" : `0 10px 24px ${withAlpha(ORANGE, 0.28)}`,
        transition: "transform 120ms ease, filter 160ms ease",
        "&:hover": { filter: muted ? "none" : "brightness(1.06)" },
        "&:active": { transform: "scale(0.96)" },
        ...sx,
      }}
    >
      {loading ? (
        <CircularProgress size={22} sx={{ color: "#FFFFFF" }} />
      ) : (
        children
      )}
    </ButtonBase>
  );
}

/* ------------------------------------------------------------------ alerts */

export type AlertStyle = "warning" | "error" | "success";
type AlertOptions = {
  title: string;
  message: unknown;
  style?: AlertStyle;
  /** iconify name; defaults per style */
  icon?: string;
  button?: string;
  /** runs only when the button is tapped (not when tapping outside) */
  onConfirm?: () => void;
  /** runs when closed by tapping outside (iOS "All set!" still continues) */
  onDismiss?: () => void;
};

const STYLE: Record<AlertStyle, { color: string; icon: string }> = {
  warning: { color: ORANGE, icon: "ph:warning-fill" },
  error: { color: "#FF5A4F", icon: "ph:x-circle-fill" },
  success: { color: "#34C759", icon: "ph:check-circle-fill" },
};

/** Server errors may arrive as objects ({ error_messages, error, message }); always show text. */
export function toMessage(v: unknown, depth = 0): string {
  const fallback = "Something went wrong. Please try again.";
  if (typeof v === "string") return v || fallback;
  if (!v || typeof v !== "object" || depth > 3) return fallback;
  const o = v as {
    error_messages?: unknown;
    error?: unknown;
    message?: unknown;
    data?: unknown;
  };
  const first = Array.isArray(o.error_messages)
    ? o.error_messages[0]
    : undefined;
  for (const c of [first, o.error, o.message, o.data]) {
    if (typeof c === "string" && c) return c;
    if (c && typeof c === "object") return toMessage(c, depth + 1);
  }
  return fallback;
}

const AlertCtx = createContext<(o: AlertOptions) => void>(() => {});

/** Wrap a screen (OnboardingShell does this) so children can call useOnboardingAlert(). */
export function OnboardingAlertProvider({
  children,
  anchorSelector,
}: {
  children: ReactNode;
  /** On wide screens, center the popup over this element (e.g. the login card) instead of the page. */
  anchorSelector?: string;
}) {
  const [opts, setOpts] = useState<AlertOptions | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const show = useCallback(
    (o: AlertOptions) => {
      let next: { x: number; y: number } | null = null;
      const el = anchorSelector ? document.querySelector(anchorSelector) : null;
      if (el && window.innerWidth >= 900) {
        const r = el.getBoundingClientRect();
        // center of the part of the element that is on screen, so the popup is always visible
        const top = Math.max(r.top, 0);
        const bottom = Math.min(r.bottom, window.innerHeight);
        next = {
          x: r.left + r.width / 2,
          y: bottom > top ? (top + bottom) / 2 : window.innerHeight / 2,
        };
      }
      setPos(next);
      setOpts(o);
    },
    [anchorSelector],
  );
  const s = STYLE[opts?.style ?? "warning"];
  const close = () => setOpts(null);
  const value = useMemo(() => show, [show]);

  return (
    <AlertCtx.Provider value={value}>
      {children}
      <Dialog
        open={!!opts}
        onClose={() => {
          const fn = opts?.onDismiss;
          close();
          fn?.();
        }}
        PaperProps={{
          sx: {
            background: C.raised,
            border: `1px solid ${C.line}`,
            borderRadius: "22px",
            width: "100%",
            maxWidth: 340,
            m: 2,
            p: 3,
            textAlign: "center",
            backgroundImage: "none",
            ...(pos && {
              position: "fixed",
              left: pos.x,
              top: pos.y,
              transform: "translate(-50%, -50%)",
              m: 0,
            }),
          },
        }}
        slotProps={{ backdrop: { sx: { background: "rgba(0,0,0,0.6)" } } }}
      >
        {opts && (
          <>
            <Box
              sx={{
                width: 56,
                height: 56,
                mx: "auto",
                mb: 1.5,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                background: withAlpha(
                  s.color.length === 7 ? s.color : ORANGE,
                  0.14,
                ),
                color: s.color,
              }}
            >
              <Icon icon={opts.icon ?? s.icon} width={28} />
            </Box>
            <Box
              sx={{
                fontFamily: tokens.font.sans,
                fontWeight: 800,
                fontSize: 18,
                color: C.inkPrimary,
                mb: 0.75,
              }}
            >
              {toMessage(opts.title)}
            </Box>
            <Box
              sx={{
                fontFamily: tokens.font.sans,
                fontSize: 14,
                lineHeight: 1.5,
                color: C.inkSecondary,
                mb: 2.5,
              }}
            >
              {toMessage(opts.message)}
            </Box>
            <ButtonBase
              onClick={() => {
                const fn = opts.onConfirm;
                close();
                fn?.();
              }}
              sx={{
                width: "100%",
                height: 46,
                borderRadius: "13px",
                background: s.color,
                color: "#FFFFFF",
                fontFamily: tokens.font.sans,
                fontWeight: 700,
                fontSize: 15,
              }}
            >
              {opts.button ?? "OK"}
            </ButtonBase>
          </>
        )}
      </Dialog>
    </AlertCtx.Provider>
  );
}

export const useOnboardingAlert = () => useContext(AlertCtx);

/* ------------------------------------------------------- small shared bits */

/** Section card used inside screens (BusinessInfo "ADDRESS", School input card…) */
export function SectionCard({
  label,
  icon,
  children,
  highlight,
  sx,
}: {
  label?: string;
  icon?: string;
  children: ReactNode;
  highlight?: boolean;
  sx?: object;
}) {
  return (
    <Box
      sx={{
        background: "#241D18",
        border: `1px solid ${highlight ? ORANGE : C.line}`,
        borderRadius: "20px",
        p: 2,
        ...sx,
      }}
    >
      {label && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            mb: 1.5,
            fontFamily: tokens.font.sans,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: C.inkSecondary,
          }}
        >
          {icon && <Icon icon={icon} width={15} color={ORANGE} />}
          {label}
        </Box>
      )}
      {children}
    </Box>
  );
}

/** Numbered saved-entry card with trash button (School / Work lists) */
export function NumberedEntry({
  index,
  name,
  onDelete,
}: {
  index: number;
  name: string;
  onDelete: () => void;
}) {
  return (
    <Box
      sx={{
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        minHeight: 60,
        px: 2,
        borderRadius: "16px",
        background: "#241D18",
        border: `1px solid ${C.line}`,
      }}
    >
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: ORANGE,
        }}
      />
      <Box
        sx={{
          width: 28,
          height: 28,
          flexShrink: 0,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          background: ORANGE,
          color: "#FFFFFF",
          fontWeight: 800,
          fontSize: 13,
          fontFamily: tokens.font.sans,
        }}
      >
        {index}
      </Box>
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          fontFamily: tokens.font.sans,
          fontWeight: 600,
          fontSize: 15,
          color: C.inkPrimary,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {name}
      </Box>
      <ButtonBase
        onClick={onDelete}
        aria-label={`Remove ${name}`}
        sx={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          color: "#FF5A4F",
          "&:hover": { background: "rgba(255,90,79,0.12)" },
        }}
      >
        <Icon icon="ph:trash-fill" width={19} />
      </ButtonBase>
    </Box>
  );
}

/** "Maximum 3 schools added" notice */
export function MaxNotice({ text }: { text: string }) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        p: 2,
        borderRadius: "16px",
        background: withAlpha(ORANGE, 0.1),
        border: `1px solid ${withAlpha(ORANGE, 0.35)}`,
        color: C.inkPrimary,
        fontFamily: tokens.font.sans,
        fontWeight: 600,
        fontSize: 14,
      }}
    >
      <Icon icon="ph:seal-check-fill" width={22} color={ORANGE} />
      {text}
    </Box>
  );
}

/** shared field look for plain inputs inside the kit */
export const fieldSx = {
  width: "100%",
  height: 48,
  px: 1.75,
  borderRadius: "13px",
  border: `1px solid rgba(255,255,255,0.08)`,
  background: C.iosFieldBg,
  color: C.inkPrimary,
  fontFamily: tokens.font.sans,
  fontSize: 15,
  outline: "none",
  boxSizing: "border-box" as const,
  "&::placeholder": { color: C.iosPlaceholder },
  "&:focus": { borderColor: ORANGE },
};
