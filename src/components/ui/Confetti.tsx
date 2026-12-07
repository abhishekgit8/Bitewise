"use client";

import { motion, useReducedMotion } from "framer-motion";

const COLORS = [
  "#7c3aed",
  "#db2777",
  "#f97316",
  "#10b981",
  "#38bdf8",
  "#fbbf24",
];

/** Deterministic pseudo-random so server and client renders always agree. */
function noise(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * A tiny, dependency-free confetti burst. Rendered only for celebratory
 * moments (never decoration) and skipped entirely for reduced motion.
 */
export function Confetti({ count = 22 }: { count?: number }) {
  const reduceMotion = useReducedMotion();

  const pieces = Array.from({ length: count }, (_, index) => ({
    id: index,
    x: (noise(index + 1) - 0.5) * 170,
    y: -30 - noise(index + 2) * 80,
    rotate: noise(index + 3) * 420 - 210,
    delay: noise(index + 4) * 0.16,
    size: 5 + noise(index + 5) * 5,
    color: COLORS[index % COLORS.length],
  }));

  if (reduceMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center"
    >
      {pieces.map((piece) => (
        <motion.span
          key={piece.id}
          className="absolute rounded-[2px]"
          style={{
            width: piece.size,
            height: piece.size * 1.6,
            backgroundColor: piece.color,
          }}
          initial={{ opacity: 1, x: 0, y: 24, rotate: 0, scale: 1 }}
          animate={{
            opacity: [1, 1, 0],
            x: piece.x,
            y: piece.y,
            rotate: piece.rotate,
            scale: 0.5,
          }}
          transition={{ duration: 1.1, delay: piece.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}
