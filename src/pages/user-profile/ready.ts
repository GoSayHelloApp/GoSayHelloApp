import { useCallback } from "react";
import { useHome } from "../home-tab/homeContext";

/**
 * Parts of the profile that are built but not released yet: a click shows "Coming soon".
 * Set one to true to switch it on.
 */
export const READY: Record<"music" | "playlists" | "address" | "school" | "connections", boolean> = {
  music: false,
  playlists: false,
  /** hometown (people from there) and business address (directions) */
  address: false,
  school: false,
  connections: false,
};

/** Runs the action when that part is on, otherwise shows "Coming soon". */
export function useWhenReady() {
  const { toast } = useHome();
  return useCallback((part: keyof typeof READY, run: () => void) => (READY[part] ? run() : toast("Coming soon")), [toast]);
}
