import React from "react";
import { Box } from "@mui/material";
import { Icon } from "@iconify/react";
import AccountMenu, { useSignedInUser } from "../auth/AccountMenu";
import { listTokens as tokens, pageContainerSx } from "../../pages/events/listTokens";

import logoOrangeWhite from "../../assets/website/gosayhello-logo-orange-white.svg";

/** Header bar from gosayhelloapp.com (css/modern.css "body.gsh header"), shared by all public event pages. */
export const headerBarSx = {
  position: "sticky",
  top: 0,
  zIndex: 20,
  background: [
    "radial-gradient(60% 140% at 50% -30%, rgba(255,140,60,.38), transparent 70%)",
    "radial-gradient(30% 120% at 100% 0%, rgba(236,125,48,.30), transparent 70%)",
    "radial-gradient(25% 120% at 0% 100%, rgba(236,125,48,.22), transparent 70%)",
    "linear-gradient(90deg, rgba(30,17,9,.94), rgba(58,27,9,.94) 50%, rgba(30,17,9,.94))",
  ].join(", "),
  WebkitBackdropFilter: "saturate(160%) blur(18px)",
  backdropFilter: "saturate(160%) blur(18px)",
  boxShadow: "0 10px 30px rgba(40,15,0,.35)",
  "&::after": {
    content: '""',
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "2px",
    background: "linear-gradient(90deg, transparent, #FFA552 25%, #EC7D30 50%, #E5591A 75%, transparent)",
    opacity: 0.9,
    pointerEvents: "none",
  },
} as const;

/** The website's orange + white GoSayHELLO logo. */
export const HeaderLogo: React.FC = () => (
  <Box
    component="img"
    src={logoOrangeWhite}
    alt="GoSayHELLO"
    sx={{
      height: { xs: 24, md: 29 },
      width: "auto",
      display: "block",
      transition: "transform .3s ease",
      "a:hover > &": { transform: "scale(1.03)" },
    }}
  />
);

/** The website's "Join Us / Login" header pill (css/modern.css "body.gsh header .btn-accent"); opens the web app login. */
/** "Join Us / Login" for visitors; the account menu (with Log out) once signed in. */
export const HeaderJoinButton: React.FC = () => {
  const user = useSignedInUser();
  return user ? <AccountMenu /> : <JoinLink />;
};

const JoinLink: React.FC = () => (
  <Box
    component="a"
    href="/login"
    sx={{
      display: "inline-flex",
      alignItems: "center",
      whiteSpace: "nowrap",
      px: { xs: 1.25, md: 2.25 },
      // same fixed height for both header buttons, so every page's header matches
      height: { xs: 32, md: 36 },
      boxSizing: "border-box",
      py: 0,
      borderRadius: 999,
      background: "rgba(255, 255, 255, .06)",
      border: "1px solid rgba(255, 255, 255, .22)",
      color: "#FFFFFF",
      fontFamily: tokens.font.sans,
      fontSize: { xs: 11, md: 12.5 },
      fontWeight: 700,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      textDecoration: "none",
      WebkitTapHighlightColor: "transparent",
      transition: `background 250ms ${tokens.motion.swift}, transform 250ms ${tokens.motion.swift}`,
      "&:hover, &:focus-visible": { background: "rgba(255, 255, 255, .14)", transform: "translateY(-1px)" },
    }}
  >
    <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
      Join Us / Login
    </Box>
    <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
      Login
    </Box>
  </Box>
);

/** Orange "Open app" pill, the last header button (like the website's orange header button). */
export const HeaderOpenAppButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <Box
    component="button"
    type="button"
    onClick={onClick}
    sx={{
      appearance: "none",
      border: "none",
      cursor: "pointer",
      display: "inline-flex",
      alignItems: "center",
      gap: 0.75,
      px: { xs: 1.75, md: 2.25 },
      // same fixed height for both header buttons, so every page's header matches
      height: { xs: 32, md: 36 },
      boxSizing: "border-box",
      py: 0,
      borderRadius: 999,
      background: tokens.brandGrad,
      whiteSpace: "nowrap",
      color: "#FFFFFF",
      fontFamily: tokens.font.sans,
      fontSize: { xs: 11, md: 12.5 },
      fontWeight: 700,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      outline: "none",
      WebkitTapHighlightColor: "transparent",
      boxShadow: "0 4px 12px rgba(236, 125, 48, .25)",
      transition: `transform 200ms ${tokens.motion.swift}, box-shadow 200ms ${tokens.motion.swift}, filter 200ms ${tokens.motion.swift}`,
      "& .chev": { transition: `transform 200ms ${tokens.motion.swift}` },
      "&:hover": {
        transform: "translateY(-1px)",
        filter: "brightness(1.05)",
        boxShadow: "0 8px 20px rgba(236, 125, 48, .35)",
      },
      "&:hover .chev": { transform: "translateX(3px)" },
    }}
  >
    Open app
    {/* phones: no arrow, so Login + Open app fit */}
    <Box component="span" className="chev" sx={{ display: { xs: "none", sm: "inline-flex" } }}>
      <Icon icon="ph:arrow-right-bold" width={12} />
    </Box>
  </Box>
);

// Shared public header for the event / gallery pages: GoSayHELLO logo, an optional Back
// action, "Join Us / Login" and the orange "Open app" pill.
interface PublicHeaderProps {
  accent: string;
  onBack?: () => void;
  backLabel?: string;
  onOpenApp: () => void;
}

const PublicHeader: React.FC<PublicHeaderProps> = ({ accent, onBack, backLabel = "Back", onOpenApp }) => {
  return (
    <Box sx={headerBarSx}>
      <Box
        sx={{
          ...pageContainerSx,
          py: { xs: 1.5, md: 2 },
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        {/* Logo */}
        <Box
          component="a"
          href="/events-list"
          sx={{ display: "inline-flex", alignItems: "center", gap: 1, textDecoration: "none" }}
        >
          <HeaderLogo />
        </Box>

        {/* Actions */}
        <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 1, md: 1.5 } }}>
          {onBack && (
            <Box
              component="button"
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              sx={{
                appearance: "none",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5,
                px: { xs: 0.75, sm: 1.25 },
                py: 1,
                color: tokens.color.inkPrimary,
                fontFamily: tokens.font.sans,
                fontSize: { xs: 12, md: 13 },
                fontWeight: 600,
                outline: "none",
                WebkitTapHighlightColor: "transparent",
                transition: `color 200ms ${tokens.motion.swift}`,
                "& .back": { display: "inline-flex", transition: `transform 220ms ${tokens.motion.swift}` },
                "&:hover, &:focus-visible": { color: accent },
                "&:hover .back, &:focus-visible .back": { transform: "translateX(-3px)" },
              }}
            >
              <Box component="span" className="back">
                <Icon icon="ph:arrow-left-bold" width={12} />
              </Box>
              {/* phones: arrow only, so Login + Open app fit */}
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                {backLabel}
              </Box>
            </Box>
          )}

          <HeaderJoinButton />
          <HeaderOpenAppButton onClick={onOpenApp} />
        </Box>
      </Box>
    </Box>
  );
};

export default PublicHeader;
