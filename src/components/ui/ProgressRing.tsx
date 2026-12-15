"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

export function ProgressRing({ value, label, size = 112 }: { value: number; label: string; size?: number }) {
  const progress = Math.max(0, Math.min(100, value));
  const reduceMotion = useReducedMotion();
  const center = size / 2;
  const radius = center - 7;
  const gradientId = `ring-gradient-${useId().replace(/:/g, "")}`;

  return (
    <div className="relative inline-grid place-items-center" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="50%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#14b8a6" />
          </linearGradient>
        </defs>
        <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--surface-raised)" strokeWidth="5" />
        <motion.circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={100}
          initial={{ strokeDashoffset: reduceMotion ? 100 - progress : 100 }}
          whileInView={{ strokeDashoffset: 100 - progress }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="absolute text-sm font-semibold text-foreground">{Math.round(progress)}%</span>
    </div>
  );
}