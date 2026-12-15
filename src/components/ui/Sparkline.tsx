"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

export function Sparkline({ values, label, className }: { values: number[]; label: string; className?: string }) {
  const reduceMotion = useReducedMotion();
  const gradientId = `sparkline-gradient-${useId().replace(/:/g, "")}`;
  if (values.length < 2) return <span className={className} aria-label={label} />;
  const min = Math.min(...values);
  const range = Math.max(1, Math.max(...values) - min);
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * 100;
    const y = 28 - ((value - min) / range) * 24;
    return `${x},${y}`;
  });
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${point}`).join(" ");

  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={className} role="img" aria-label={label}>
      <motion.path
        d={path}
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        initial={{ pathLength: reduceMotion ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      />
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#14b8a6" />
        </linearGradient>
      </defs>
    </svg>
  );
}