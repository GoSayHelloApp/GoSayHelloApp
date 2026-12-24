import { ReactNode, useMemo } from "react";
import { Box, ThemeOptions, ThemeProvider, createTheme } from "@mui/material";
import { merge } from "lodash";
import { palette } from "../../ui/theme/palette";
import { shadows } from "../../ui/theme/shadows";
import { customShadows } from "../../ui/theme/custom-shadows";
import { typography } from "../../ui/theme/typography";
import { componentsOverrides } from "../../ui/theme/overrides";
import { HeaderLogo, headerBarSx } from "../events/PublicHeader";
import { OnboardingAlertProvider } from "./OnboardingKit";
import AccountMenu from "../auth/AccountMenu";
import {
  listTokens as tokens,
  pageContainerSx,
  useDarkCanvas,
} from "../../pages/events/listTokens";
import { withAlpha } from "../../pages/events/invitation/useColorExtraction";

/**
 * Dark website look for the sign-up onboarding screens
 * (home town, school, education level, work, business info, preferences).
 *
 * The screens colour themselves from the MUI theme (grey[300], primary.main,
 * background.default…), so this swaps in a dark theme for them: greys are
 * remapped so "light grey chip / dark grey text" becomes "dark chip / light text".
 */

const C = tokens.color;

// light-theme grey roles → dark equivalents
const DARK_GREY = {
  0: C.raised,
  50: "#17120F",
  100: C.raised,
  200: "#2A231E",
  300: "#2A231E", // unselected chip / field background
  400: "#3A312A", // borders, hover
  500: "#8F8780",
  600: "#A39C95", // subtitles
  700: "#E8E2DC", // text on unselected chips
  800: "#FFFFFF", // titles
  900: "#FFFFFF",
};

function buildOnboardingTheme() {
  const base = palette("dark");
  const options = {
    palette: {
      ...base,
      primary: {
        lighter: withAlpha(C.brandOrange, 0.16),
        light: "#F7A25A",
        main: C.brandOrange,
        dark: "#D9601F",
        darker: "#B84C02",
        contrastText: "#FFFFFF",
      },
      grey: DARK_GREY,
      text: {
        primary: C.inkPrimary,
        secondary: C.inkSecondary,
        disabled: C.inkMuted,
      },
      background: { default: C.paper, paper: C.raised, neutral: "#2A231E" },
      divider: C.line,
    },
    shadows: shadows("dark"),
    customShadows: customShadows("dark"),
    typography: {
      ...typography,
      fontFamily: tokens.font.sans,
    },
    shape: { borderRadius: 12 },
  };
  const theme = createTheme(options as ThemeOptions);
  theme.components = merge(componentsOverrides(theme), {
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontFamily: tokens.font.sans,
          fontWeight: 700,
        },
        containedPrimary: {
          background: tokens.brandGrad,
          color: "#FFFFFF",
          boxShadow: `0 10px 24px ${withAlpha(C.brandOrange, 0.28)}`,
          "&:hover": {
            background: tokens.brandGrad,
            filter: "brightness(1.06)",
          },
          "&.Mui-disabled": {
            background: "#3A312A",
            color: C.inkMuted,
            boxShadow: "none",
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: C.iosFieldBg,
          borderRadius: 14,
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: "rgba(255,255,255,0.08)",
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: "rgba(255,255,255,0.18)",
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: C.brandOrange,
          },
        },
        input: { "&::placeholder": { color: C.iosPlaceholder, opacity: 1 } },
      },
    },
    MuiInputLabel: { styleOverrides: { root: { color: C.iosPlaceholder } } },
    MuiMenu: {
      styleOverrides: {
        paper: { background: C.raised, border: `1px solid ${C.line}` },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        paper: { background: C.raised, border: `1px solid ${C.line}` },
      },
    },
  });
  return theme;
}

export default function OnboardingShell({ children }: { children: ReactNode }) {
  useDarkCanvas();
  const theme = useMemo(buildOnboardingTheme, []);

  return (
    <ThemeProvider theme={theme}>
      <OnboardingAlertProvider>
        <Box
          sx={{
            minHeight: "100vh",
            background: C.paper,
            color: C.inkPrimary,
            fontFamily: tokens.font.sans,
            position: "relative",
            overflowX: "clip",
          }}
        >
          {/* warm glow like the website / login page */}
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              inset: "0 0 auto 0",
              height: 520,
              pointerEvents: "none",
              background: `radial-gradient(60% 70% at 50% 0%, ${withAlpha(C.brandOrange, 0.16)} 0%, transparent 70%)`,
            }}
          />

          <Box sx={headerBarSx}>
            <Box
              sx={{
                ...pageContainerSx,
                py: { xs: 1.5, md: 2 },
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                minHeight: { xs: 56, md: 68 },
                boxSizing: "border-box",
              }}
            >
              <HeaderLogo />
              <AccountMenu />
            </Box>
          </Box>

          <Box
            sx={{
              position: "relative",
              ...pageContainerSx,
              pt: { xs: 3, md: 6 },
              pb: { xs: 5, md: 8 },
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <Box sx={{ width: "100%", maxWidth: 560 }}>
              <Box
                sx={{
                  background: C.raised,
                  border: `1px solid ${C.line}`,
                  borderRadius: `${tokens.radius.xl}px`,
                  boxShadow: `${tokens.shadow.poster}, 0 0 0 1px ${withAlpha(C.brandOrange, 0.06)}`,
                  p: { xs: 2.5, sm: 3.5, md: 4.5 },
                }}
              >
                {children}
              </Box>
            </Box>
          </Box>
        </Box>
      </OnboardingAlertProvider>
    </ThemeProvider>
  );
}
