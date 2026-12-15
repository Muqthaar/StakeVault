"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export function TiltCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={{ perspective: 900, transformStyle: "preserve-3d" }}
      whileHover={reduceMotion ? undefined : {
        rotateX: 2,
        rotateY: -2,
        y: -3,
        boxShadow: "0 18px 44px rgba(99, 102, 241, 0.2)",
      }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}