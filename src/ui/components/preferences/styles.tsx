import { ORANGE } from "../../../components/onboarding/OnboardingKit";
import { listTokens as tokens } from "../../../pages/events/listTokens";
import { withAlpha } from "../../../pages/events/invitation/useColorExtraction";

/** Styles for the Preferences screen (iOS PreferencesVC look on the dark onboarding card). */

const C = tokens.color;

const hideScrollbar = {
  scrollbarWidth: "none",
  "&::-webkit-scrollbar": { display: "none" },
} as const;

export const counterPillSx = {
  flexShrink: 0,
  mt: 0.75,
  px: 1.5,
  height: 30,
  display: "flex",
  alignItems: "center",
  borderRadius: 15,
  background: withAlpha(ORANGE, 0.16),
  border: `1px solid ${withAlpha(ORANGE, 0.4)}`,
  color: ORANGE,
  fontFamily: tokens.font.sans,
  fontWeight: 800,
  fontSize: 13,
  whiteSpace: "nowrap",
} as const;

export const progressTrackSx = {
  height: 6,
  borderRadius: 3,
  background: "rgba(255,255,255,0.10)",
  overflow: "hidden",
  mt: -1,
  mb: 2.5,
} as const;

export const progressFillSx = {
  height: "100%",
  borderRadius: 3,
  background: ORANGE,
  transition: "width 240ms ease",
} as const;

export const categoryStripSx = {
  display: "flex",
  gap: 2.5,
  overflowX: "auto",
  borderBottom: `1px solid ${C.line}`,
  mb: 2,
  ...hideScrollbar,
} as const;

export const categoryTabSx = (selected: boolean) =>
  ({
    flexShrink: 0,
    position: "relative",
    pb: 1.25,
    pt: 0.5,
    whiteSpace: "nowrap",
    fontFamily: tokens.font.sans,
    fontSize: 15,
    fontWeight: selected ? 800 : 600,
    color: selected ? ORANGE : C.inkSecondary,
    "&::after": {
      content: '""',
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: 3,
      borderRadius: 2,
      background: selected ? ORANGE : "transparent",
    },
  }) as const;

export const tagGridSx = {
  display: "flex",
  flexWrap: "wrap",
  gap: 1,
  minHeight: 120,
  alignContent: "flex-start",
} as const;

export const tagSx = (selected: boolean) =>
  ({
    height: 40,
    px: 2,
    gap: 0.75,
    borderRadius: "20px",
    fontFamily: tokens.font.sans,
    fontSize: 14,
    fontWeight: 600,
    maxWidth: "100%",
    background: selected ? ORANGE : C.iosFieldBg,
    color: selected ? "#FFFFFF" : C.inkPrimary,
    border: `1px solid ${selected ? ORANGE : "rgba(255,255,255,0.10)"}`,
    transition: "background 160ms ease, transform 120ms ease",
    "&:active": { transform: "scale(0.96)" },
  }) as const;

export const loadingTextSx = {
  width: "100%",
  py: 4,
  textAlign: "center",
  color: C.inkSecondary,
  fontFamily: tokens.font.sans,
  fontSize: 14,
} as const;

export const trayLabelSx = {
  mt: 3,
  mb: 1,
  fontFamily: tokens.font.sans,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: C.inkSecondary,
} as const;

export const trayRowSx = {
  display: "flex",
  gap: 1,
  overflowX: "auto",
  minHeight: 34,
  mb: 2,
  ...hideScrollbar,
} as const;

export const trayEmptySx = {
  fontFamily: tokens.font.sans,
  fontSize: 13,
  color: C.inkMuted,
  alignSelf: "center",
} as const;

export const trayChipSx = {
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  gap: 0.5,
  height: 34,
  pl: 1.5,
  pr: 0.5,
  borderRadius: 17,
  background: withAlpha(ORANGE, 0.16),
  color: ORANGE,
  fontFamily: tokens.font.sans,
  fontSize: 13,
  fontWeight: 700,
  whiteSpace: "nowrap",
} as const;

export const trayRemoveSx = {
  width: 26,
  height: 26,
  borderRadius: "50%",
  color: ORANGE,
  "&:hover": { background: withAlpha(ORANGE, 0.16) },
} as const;

export const pulseSx = {
  "@keyframes gshPulse": {
    "0%": { transform: "scale(1)" },
    "40%": { transform: "scale(1.04)" },
    "100%": { transform: "scale(1)" },
  },
  animation: "gshPulse 450ms ease",
} as const;
