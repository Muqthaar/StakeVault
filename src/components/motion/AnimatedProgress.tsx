"use client";

import { motion, useReducedMotion } from "motion/react";

export function AnimatedProgress({
  value,
  className = "h-2",
  barClassName = "bg-brand-gradient",
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const progress = Math.max(0, Math.min(100, value));
  const reduceMotion = useReducedMotion();
  return (
    <div
      className={`overflow-hidden rounded-full bg-surface-raised ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
    >
      <motion.div
        className={`h-full rounded-full ${barClassName}`}
        initial={{ width: reduceMotion ? `${progress}%` : 0 }}
        whileInView={{ width: `${progress}%` }}
        viewport={{ once: true }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}