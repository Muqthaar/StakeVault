"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import Image from "next/image";
import { getPublicImageSource } from "@/lib/public-image";

export function ParallaxCover({ src, gradient, title }: { src: string | null; gradient: string; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const reduceMotion = useReducedMotion();
  const y = useTransform(scrollYProgress, [0, 1], [0, reduceMotion ? 0 : 48]);
  const safeSrc = getPublicImageSource(src);
  return (
    <div ref={ref} className="relative h-56 overflow-hidden rounded-2xl border border-line bg-surface-raised md:h-80">
      <motion.div
        aria-label={title}
        role="img"
        className="absolute inset-0 bg-cover bg-center"
        style={{ y, background: safeSrc ? undefined : gradient }}
      >
        {safeSrc ? <Image src={safeSrc} alt={title} fill priority sizes="(max-width: 768px) 100vw, 60vw" className="object-cover" /> : null}
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
    </div>
  );
}
