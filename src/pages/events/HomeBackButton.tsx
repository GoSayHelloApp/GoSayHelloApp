import React from "react";
import { Box } from "@mui/material";
import { Icon } from "@iconify/react";
import { listTokens as tokens } from "./listTokens";

/** Round back arrow, used when an event, its tickets or a gallery is shown inside Home (no header). */
const HomeBackButton = ({ onClick, sx }: { onClick: () => void; sx?: object }) => (
  <Box
    component="button"
    type="button"
    aria-label="Back"
    onClick={onClick}
    sx={{
      appearance: "none",
      flexShrink: 0,
      width: 42,
      height: 42,
      p: 0,
      display: "grid",
      placeItems: "center",
      borderRadius: "50%",
      border: "1px solid rgba(255,255,255,.18)",
      background: "rgba(0,0,0,.6)",
      color: "#fff",
      cursor: "pointer",
      WebkitTapHighlightColor: "transparent",
      "&:hover": { background: "rgba(0,0,0,.8)" },
      "&:focus-visible": { outline: `2px solid ${tokens.color.brandOrange}` },
      ...sx,
    }}
  >
    <Icon icon="ph:arrow-left-bold" width={20} />
  </Box>
);

export default HomeBackButton;
