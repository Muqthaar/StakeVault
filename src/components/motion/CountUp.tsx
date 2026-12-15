"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef } from "react";
import { formatInr } from "@/lib/utils";

export function CountUp({
  value,
  format = "number",
  duration = 0.45,
  className,
}: {
  value: number;
  format?: "number" | "inr";
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const formatted = useTransform(count, (current) =>
    format === "inr"
      ? formatInr(Math.round(current))
      : Math.round(current).toLocaleString("en-IN"),
  );

  useEffect(() => {
    if (!inView) return;
    if (reduceMotion) {
      count.set(value);
      return;
    }
    const controls = animate(count, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [count, duration, inView, reduceMotion, value]);

  return <motion.span ref={ref} className={className}>{formatted}</motion.span>;
}