import React, { useState } from "react";
import { Box, ButtonBase, CircularProgress, Menu } from "@mui/material";
import { Icon } from "@iconify/react";
import { useSelector } from "react-redux";
import { listTokens as tokens } from "../../pages/events/listTokens";
import { userSelector } from "../../services/auth/authSelectors";
import { getStartUp } from "../../utils/tokenStorage";
import { useLogout } from "../../services/auth/useLogout";

/** The signed-in user, from Redux or (on public pages after a reload) the saved session. */
export function useSignedInUser() {
  const user = useSelector(userSelector);
  return (
    user ?? (getStartUp()?.access_token ? getStartUp() : undefined) ?? null
  );
}

/**
 * Header avatar button for signed-in users. Opens a small menu with the user's
 * name and email and a "Log out" item. Same height as the other header buttons.
 */
export default function AccountMenu() {
  const user = useSignedInUser();
  const { logout, loggingOut } = useLogout();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  if (!user) return null;

  const name =
    [user.first_name, user.last_name].filter(Boolean).join(" ") || "My account";
  const initials =
    (
      (user.first_name?.[0] ?? "") + (user.last_name?.[0] ?? "")
    ).toUpperCase() || "?";
  const showImg = !!user.profile_image && !imgFailed;

  return (
    <>
      <ButtonBase
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        sx={{
          height: { xs: 32, md: 36 },
          pl: "3px",
          pr: { xs: 0.75, md: 1 },
          gap: 0.5,
          borderRadius: 999,
          background: "rgba(255, 255, 255, .06)",
          border: "1px solid rgba(255, 255, 255, .22)",
          boxSizing: "border-box",
          color: "#FFFFFF",
          transition: `background 250ms ${tokens.motion.swift}`,
          "&:hover, &:focus-visible": {
            background: "rgba(255, 255, 255, .14)",
          },
        }}
      >
        <Box
          sx={{
            width: { xs: 24, md: 28 },
            height: { xs: 24, md: 28 },
            borderRadius: "50%",
            overflow: "hidden",
            display: "grid",
            placeItems: "center",
            background: tokens.brandGrad,
            fontFamily: tokens.font.sans,
            fontWeight: 800,
            fontSize: { xs: 10, md: 11 },
          }}
        >
          {showImg ? (
            <Box
              component="img"
              src={user.profile_image}
              alt=""
              onError={() => setImgFailed(true)}
              sx={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            initials
          )}
        </Box>
        <Icon icon="ph:caret-down-bold" width={12} />
      </ButtonBase>

      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              minWidth: 220,
              background: tokens.color.raised,
              backgroundImage: "none",
              border: `1px solid ${tokens.color.line}`,
              borderRadius: "16px",
              color: tokens.color.inkPrimary,
              boxShadow: "0 18px 40px rgba(0,0,0,.45)",
            },
          },
        }}
        MenuListProps={{ sx: { py: 0.75 } }}
      >
        <Box
          sx={{
            px: 2,
            pt: 1,
            pb: 1.25,
            borderBottom: `1px solid ${tokens.color.line}`,
            mb: 0.75,
          }}
        >
          <Box
            sx={{ fontFamily: tokens.font.sans, fontWeight: 700, fontSize: 14 }}
          >
            {name}
          </Box>
          {user.email && (
            <Box
              sx={{
                fontFamily: tokens.font.sans,
                fontSize: 12.5,
                color: tokens.color.inkSecondary,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                maxWidth: 240,
              }}
            >
              {user.email}
            </Box>
          )}
        </Box>
        <ButtonBase
          role="menuitem"
          onClick={() => {
            setAnchor(null);
            logout();
          }}
          disabled={loggingOut}
          sx={{
            width: "100%",
            justifyContent: "flex-start",
            gap: 1.25,
            px: 2,
            py: 1.1,
            fontFamily: tokens.font.sans,
            fontWeight: 600,
            fontSize: 14,
            color: "#FF6B61",
            "&:hover, &:focus-visible": { background: "rgba(255,90,79,0.1)" },
          }}
        >
          {loggingOut ? (
            <CircularProgress size={16} sx={{ color: "#FF6B61" }} />
          ) : (
            <Icon icon="ph:sign-out-bold" width={18} />
          )}
          Log out
        </ButtonBase>
      </Menu>
    </>
  );
}
