import { createContext, useContext } from "react";
import type { Coords, UserStats } from "../../services/home/homeApi";
import type { CalendarItem } from "./homeUtils";

export interface DialogOptions {
  title: string;
  message?: string;
  confirm?: string;
  cancel?: string;
  onConfirm?: () => void;
}
/** An RSVP made or cancelled in one place, so the tabs can follow. */
export interface RsvpChange {
  id: number | string;
  external: boolean;
  saved: boolean;
  from: "events" | "rsvps" | "profile";
}
export interface WhosGoing {
  id?: number;
  apiId?: string;
  title: string;
}

export interface HomeContextValue {
  userId: number;
  /** interests on the signed-in user's profile */
  myInterestIds: Set<number>;
  coords: Coords | null;
  /** asks the browser again; null when location is off */
  refreshCoords: () => Promise<Coords | null>;
  show: (o: DialogOptions) => void;
  /** short message at the bottom of the screen */
  toast: (text: string) => void;
  /** error popup, or "session expired" → log out */
  fail: (e: unknown, title?: string) => void;
  /** features that only live in the app (chat, mixer, …) */
  needApp: (text: string, eventId?: number) => void;
  /** a member's profile opens inside Home; every other page shows "Coming soon" while those are not ready */
  openScreen: (to: string) => void;
  /** our own event: its details, shown inside Home */
  openEvent: (id: number | undefined) => void;
  /** an external event's details; shows "Coming soon" while those are not ready */
  openExternal: (show: () => void) => void;
  directions: (c: { latitude?: number; longitude?: number }) => void;
  calendar: (c: CalendarItem) => void;
  whosGoing: (e: WhosGoing) => void;
  share: (url: string, title: string) => void;
  setStats: (s?: UserStats) => void;
  change: RsvpChange | null;
  setChange: (c: RsvpChange) => void;
}

export const HomeContext = createContext<HomeContextValue | null>(null);
export function useHome(): HomeContextValue {
  const v = useContext(HomeContext);
  if (!v) throw new Error("useHome must be used inside HomePage");
  return v;
}
