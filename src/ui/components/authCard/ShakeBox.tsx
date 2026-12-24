import React, { useEffect, useRef } from "react";

/** Shakes its child whenever `trigger` changes to a new non-zero value (iOS PremiumFieldCard.shake). */
export default function ShakeBox({ trigger, children }: { trigger: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!trigger || !ref.current?.animate) return;
    ref.current.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-10px)" },
        { transform: "translateX(10px)" },
        { transform: "translateX(-7px)" },
        { transform: "translateX(7px)" },
        { transform: "translateX(-3px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 420, easing: "ease-out" }
    );
  }, [trigger]);
  return <div ref={ref}>{children}</div>;
}
