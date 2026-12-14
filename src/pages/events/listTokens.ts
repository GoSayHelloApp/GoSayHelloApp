import { useEffect } from "react";
import { tokens } from "./invitation/tokens";

/**
 * Dark theme for the public event pages (events list, event details, gallery detail),
 * matching the gosayhelloapp.com website (dark warm brown + brand orange).
 * Also used by the login / sign-up screen.
 * paper and raised must stay 6-digit hex: they are passed to withAlpha()
 * and have alpha suffixes appended (e.g. `${paper}E6`).
 */
export const listTokens = {
  ...tokens,
  color: {
    ...tokens.color,
    paper: "#120E0B",
    raised: "#1E1814",
    inkPrimary: "#FFFFFF",
    inkSecondary: "rgba(255, 255, 255, 0.68)",
    inkMuted: "rgba(255, 255, 255, 0.42)",
    line: "rgba(255, 255, 255, 0.10)",
    // gosayhelloapp.com orange (css/modern.css --gsh-orange / --gsh-orange-deep)
    brandOrange: "#EC7D30",
    brandOrangeDark: "#C9551A",
    fallbackAccent: "#EC7D30",
    // dark form fields (ticket checkout popup)
    iosFieldBg: "#2A231E",
    iosFieldIcon: "#8F8780",
    iosPlaceholder: "#A39C95",
    iosTabInactive: "#A39C95",
  },
  /** the website's orange button gradient (--gsh-grad) */
  brandGrad: "linear-gradient(135deg, #F7A25A 0%, #EC7D30 45%, #D9601F 100%)",
  // Website font (Plus Jakarta Sans) for body text and section headings.
  // Only the event title keeps the invitation serif (`display`).
  font: {
    ...tokens.font,
    display: tokens.font.serif,
    serif: '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif',
    sans: '"Plus Jakarta Sans", "Inter", "Montserrat", system-ui, -apple-system, sans-serif',
    poppins: '"Plus Jakarta Sans", "Poppins", "Inter", system-ui, -apple-system, sans-serif',
  },
  shadow: {
    soft: "0 1px 2px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.35)",
    lift: "0 2px 4px rgba(0,0,0,0.35), 0 12px 32px rgba(0,0,0,0.5)",
    poster: "0 6px 16px rgba(0,0,0,0.35), 0 24px 48px rgba(0,0,0,0.55)",
  },
} as const;

/**
 * Page width matching gosayhelloapp.com (Bootstrap .container + css/modern.css):
 * 1140px from 1200px screens, 1320px from 1400px, min(1560px, 86vw) from 1600px,
 * 12px side padding on desktop. Phones/tablets keep the roomier padding.
 */
export const pageContainerSx = {
  width: "100%",
  mx: "auto",
  px: { xs: 2.5, sm: 4, lg: 1.5 },
  maxWidth: "100%",
  "@media (min-width: 1200px)": { maxWidth: 1140 },
  "@media (min-width: 1400px)": { maxWidth: 1320 },
  "@media (min-width: 1600px)": { maxWidth: "min(1560px, 86vw)" },
} as const;

/** Paint the browser canvas and Safari's bar dark while a dark events page is open (restored on leave). */
export function useDarkCanvas() {
  useEffect(() => {
    const body = document.body;
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const prevBg = body.style.backgroundColor;
    const prevScrollbar = root.style.getPropertyValue("scrollbar-color");
    const prevTheme = meta?.getAttribute("content") ?? null;
    body.style.backgroundColor = listTokens.color.paper;
    // dark scrollbar (thumb, track) so the browser's default light scrollbar doesn't show as a white strip
    root.style.setProperty("scrollbar-color", `#4A3F37 ${listTokens.color.paper}`);
    meta?.setAttribute("content", listTokens.color.paper);
    return () => {
      body.style.backgroundColor = prevBg;
      root.style.setProperty("scrollbar-color", prevScrollbar);
      if (meta && prevTheme !== null) meta.setAttribute("content", prevTheme);
    };
  }, []);
}
