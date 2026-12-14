import { Box, Fade, IconButton, Modal, Typography } from "@mui/material";
import React from "react";
import { Icon } from "@iconify/react";
import { tokens as lightTokens } from "../../pages/events/invitation/tokens";
import { listTokens } from "../../pages/events/listTokens";
import logo from "../../assets/gosayhello_logo.svg";
import { openGoSayHelloApp } from "../../utils/openApp";

interface OpenAppProps {
  eventId?: number | string | null;
  openApp: boolean;
  setOpenApp: (v: boolean) => void;
  text: string;
  /** Dark popup with the website orange (public event pages). Default: light, as in the logged-in app. */
  dark?: boolean;
}

const OpenApp: React.FC<OpenAppProps> = ({
  eventId,
  openApp,
  setOpenApp,
  text,
  dark = false,
}) => {
  const tokens = dark ? listTokens : lightTokens;
  const handleMobileRedirection = () => openGoSayHelloApp(eventId);

  return (
    <Modal
      open={openApp}
      onClose={() => setOpenApp(false)}
      closeAfterTransition
      slotProps={{
        backdrop: {
          sx: {
            backgroundColor: dark ? "rgba(0, 0, 0, 0.65)" : "rgba(20, 19, 26, 0.55)",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
          },
        },
      }}
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: 2,
      }}
    >
      <Fade in={openApp} timeout={280}>
        <Box
          sx={{
            position: "relative",
            width: "100%",
            maxWidth: 420,
            background: dark ? tokens.color.raised : tokens.color.paper,
            border: dark ? "1px solid rgba(255,255,255,0.10)" : undefined,
            borderRadius: `${tokens.radius.xl}px`,
            overflow: "hidden",
            outline: "none",
            boxShadow: dark
              ? "0 24px 48px rgba(0,0,0,0.6)"
              : "0 24px 48px rgba(20,19,26,0.35), 0 1px 0 rgba(255,255,255,0.9) inset",
            // Warm ambient glow behind the logo — signals the brand mood
            // without the modal itself needing to be dark.
            "&::before": {
              content: '""',
              position: "absolute",
              top: -140,
              left: "50%",
              transform: "translateX(-50%)",
              width: 360,
              height: 360,
              borderRadius: "50%",
              background:
                "radial-gradient(closest-side, rgba(221,131,67,0.35) 0%, rgba(221,131,67,0) 70%)",
              pointerEvents: "none",
              zIndex: 0,
            },
          }}
        >
          <IconButton
            onClick={() => setOpenApp(false)}
            aria-label="Close"
            sx={{
              position: "absolute",
              top: 12,
              right: 12,
              zIndex: 2,
              width: 34,
              height: 34,
              color: tokens.color.inkSecondary,
              background: dark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)",
              backdropFilter: "blur(6px)",
              border: `1px solid ${tokens.color.line}`,
              "&:hover": {
                background: dark ? "rgba(255,255,255,0.14)" : "#FFFFFF",
                color: tokens.color.inkPrimary,
              },
            }}
          >
            <Icon icon="ph:x-bold" width={16} />
          </IconButton>

          <Box
            sx={{
              position: "relative",
              zIndex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              px: { xs: 3.5, sm: 4.5 },
              pt: 5,
              pb: 4,
              gap: 2.5,
            }}
          >
            <Box
              sx={{
                width: 84,
                height: 84,
                borderRadius: "50%",
                background: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow:
                  "0 14px 32px rgba(221,131,67,0.35), 0 1px 0 rgba(255,255,255,0.9) inset, 0 0 0 1px rgba(20,19,26,0.05)",
              }}
            >
              <Box
                component="img"
                src={logo}
                alt="GoSayHELLO"
                sx={{ width: 52, height: 52 }}
              />
            </Box>

            <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
              <Typography
                sx={{
                  fontFamily: tokens.font.serif,
                  fontSize: { xs: 22, sm: 24 },
                  fontWeight: 600,
                  lineHeight: 1.2,
                  color: tokens.color.inkPrimary,
                  letterSpacing: "-0.01em",
                }}
              >
                {text}
              </Typography>
              <Typography
                sx={{
                  fontFamily: tokens.font.sans,
                  fontSize: 14,
                  lineHeight: 1.5,
                  color: tokens.color.inkSecondary,
                }}
              >
                Continue in the GoSayHELLO app for the full experience.
              </Typography>
            </Box>

            <Box
              component="button"
              onClick={handleMobileRedirection}
              sx={{
                mt: 0.5,
                appearance: "none",
                cursor: "pointer",
                width: "100%",
                height: 52,
                borderRadius: 999,
                border: "none",
                color: "#FFFFFF",
                fontFamily: tokens.font.sans,
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                background: dark ? listTokens.brandGrad : "#DD8343",
                boxShadow:
                  "0 1px 0 rgba(255,255,255,0.3) inset, 0 -2px 0 rgba(0,0,0,0.12) inset, 0 14px 32px rgba(221,131,67,0.45)",
                transition: `transform 200ms ${tokens.motion.swift}, box-shadow 200ms ${tokens.motion.swift}`,
                "&:hover": {
                  transform: "translateY(-1px)",
                  boxShadow:
                    "0 1px 0 rgba(255,255,255,0.3) inset, 0 -2px 0 rgba(0,0,0,0.12) inset, 0 18px 40px rgba(221,131,67,0.55)",
                },
                "&:active": {
                  transform: "translateY(0)",
                },
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
              }}
            >
              <Icon icon="ph:arrow-square-out-bold" width={16} />
              Open the App
            </Box>

            <Typography
              sx={{
                fontFamily: tokens.font.sans,
                fontSize: 11,
                color: tokens.color.inkMuted,
                lineHeight: 1.5,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              Available on the App Store & Google Play
            </Typography>
          </Box>
        </Box>
      </Fade>
    </Modal>
  );
};

export default OpenApp;
