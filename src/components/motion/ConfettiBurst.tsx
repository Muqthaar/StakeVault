"use client";

import { motion, useReducedMotion } from "motion/react";

const colors = ["#6366F1", "#8B5CF6", "#14B8A6", "#10B981", "#F59E0B"];

export function ConfettiBurst() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion !== false) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 22 }, (_, index) => (
        <motion.span
          key={index}
          className="absolute left-1/2 top-1/4 h-2 w-2 rounded-sm"
          style={{ backgroundColor: colors[index % colors.length] }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{
            x: ((index * 37) % 280) - 140,
            y: 100 + ((index * 53) % 220),
            rotate: index * 47,
            opacity: 0,
          }}
          transition={{ duration: 0.9, delay: index * 0.01, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  );
}
