"use client";

import { motion, useReducedMotion } from "motion/react";

export type BackingTickerItem = {
  id: string;
  projectTitle: string;
  units: number;
  totalLabel: string;
};

export function BackingTicker({ items }: { items: BackingTickerItem[] }) {
  const reduceMotion = useReducedMotion();
  const copies = reduceMotion ? [false] : [false, true];

  return (
    <div className="overflow-hidden" aria-label="Recent virtual backings">
      <motion.div
        className="flex w-max items-center gap-8 whitespace-nowrap py-1 text-sm text-indigo-100"
        animate={reduceMotion ? undefined : { x: ["0%", "-50%"] }}
        transition={reduceMotion ? undefined : { duration: Math.max(20, items.length * 4), repeat: Infinity, ease: "linear" }}
      >
        {copies.map((hiddenCopy) => (
          <div key={String(hiddenCopy)} className="flex shrink-0 items-center gap-8" aria-hidden={hiddenCopy}>
            {items.map((item) => (
              <span key={`${item.id}-${String(hiddenCopy)}`} className="inline-flex items-center gap-2">
                <span className="text-teal-200" aria-hidden="true">↗</span>
                A virtual backer supported <strong className="font-semibold text-white">{item.projectTitle}</strong>
                <span className="text-indigo-200">{item.units} units · {item.totalLabel}</span>
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </div>
  );
}