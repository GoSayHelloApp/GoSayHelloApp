import React, { useEffect, useRef } from "react";

/** Calls `onSeen` when the end of a list is 400px away; `watch` changes when a new page arrives. */
export function NearEnd({ onSeen, watch }: { onSeen: () => void; watch: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onSeen);
  cb.current = onSeen;
  useEffect(() => {
    if (!ref.current) return;
    const o = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && cb.current(), { rootMargin: "400px" });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [watch]);
  return <div ref={ref} aria-hidden style={{ height: 1 }} />;
}
