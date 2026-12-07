"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  className?: string;

  delay?: number;

  y?: number;

  duration?: number;

  amount?: number;
};

export function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
  duration = 0.5,
  amount = 0.2,
}: RevealProps) {
  return (
    <motion.div
      data-reveal=""
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ delay, duration, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
