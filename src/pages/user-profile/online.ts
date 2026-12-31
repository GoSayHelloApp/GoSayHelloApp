import { useEffect, useState } from "react";

/**
 * Online status, read from the same Firebase place as iOS: users/<id>/info { online, is_Show_Online }.
 * Nothing is shown when the member, or the person looking, has turned "show online" off.
 */
const DB = (process.env.REACT_APP_FIREBASE_DB_URL || "https://gosayhellodevelopment-default-rtdb.firebaseio.com").replace(/\/$/, "");
const EVERY_MS = 30000;
export type Online = "online" | "offline" | null;

async function read(id: number, field: "online" | "is_Show_Online"): Promise<boolean | null> {
  try {
    const r = await fetch(`${DB}/users/${id}/info/${field}.json`);
    const v = r.ok ? await r.json() : null;
    return typeof v === "boolean" ? v : null;
  } catch {
    return null;
  }
}

/** my own switch, asked once per person per page load */
const mine = new Map<number, Promise<boolean>>();
function iShowOnline(me: number) {
  let p = mine.get(me);
  if (!p) {
    p = read(me, "is_Show_Online").then((v) => v !== false);
    mine.set(me, p);
  }
  return p;
}

export function useOnline(me: number, id: number, active: boolean, live = false): Online {
  const [status, setStatus] = useState<Online>(null);
  useEffect(() => {
    if (!active || !me || !id) return;
    let on = true;
    const ask = async () => {
      if (document.hidden) return;
      const [i, they, online] = await Promise.all([iShowOnline(me), read(id, "is_Show_Online"), read(id, "online")]);
      if (on) setStatus(!i || they === false ? null : online ? "online" : "offline");
    };
    ask();
    const t = live ? window.setInterval(ask, EVERY_MS) : 0;
    return () => {
      on = false;
      window.clearInterval(t);
    };
  }, [me, id, active, live]);
  return status;
}
