"use client";

import { useEffect, useRef } from "react";

/**
 * Animates a number by writing to a DOM node directly. Avoids a React render
 * per frame, which keeps the macro rings smooth on cheap phones.
 *
 * Attach the returned ref to an `<svg><text>` (or any element with text).
 */
export function useCountUp(target: number, reduceMotion: boolean) {
  const ref = useRef<SVGTextElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (reduceMotion) {
      node.textContent = String(Math.round(target));
      return;
    }

    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / 850);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = String(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);

  return ref;
}
