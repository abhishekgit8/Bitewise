"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Info, ThumbsDown, ThumbsUp } from "lucide-react";

type Item = { title: string; reason: string };

type ProsConsProps = {
  pros: Item[];
  cons: Item[];
};

const listMotion = (reduce: boolean, index: number) => ({
  initial: reduce ? false : { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.28, delay: Math.min(index * 0.06, 0.4) },
});

/** Green pros and amber/rose cons, each item staggering in. */
export function ProsCons({ pros, cons }: ProsConsProps) {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-safe-line bg-safe-soft p-4">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold text-safe-ink">
          <ThumbsUp className="size-4" aria-hidden="true" />
          Pros
        </h3>
        {pros.length === 0 ? (
          <p className="mt-2 text-sm text-safe-ink/80">
            No standout pros for this product.
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2.5">
            {pros.map((item, index) => (
              <motion.li
                key={`${item.title}-${index}`}
                {...listMotion(reduceMotion, index)}
                className="flex gap-2"
              >
                <Check
                  className="mt-0.5 size-4 shrink-0 text-safe-ink"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-safe-ink">
                    {item.title}
                  </p>
                  <p className="text-xs leading-5 text-safe-ink/85">
                    {item.reason}
                  </p>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-caution-line bg-caution-soft p-4">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold text-caution-ink">
          <ThumbsDown className="size-4" aria-hidden="true" />
          Cons
        </h3>
        {cons.length === 0 ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-caution-ink/85">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Nothing notable to flag.
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2.5">
            {cons.map((item, index) => (
              <motion.li
                key={`${item.title}-${index}`}
                {...listMotion(reduceMotion, index)}
                className="flex gap-2"
              >
                <Info
                  className="mt-0.5 size-4 shrink-0 text-caution-ink"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-caution-ink">
                    {item.title}
                  </p>
                  <p className="text-xs leading-5 text-caution-ink/85">
                    {item.reason}
                  </p>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
