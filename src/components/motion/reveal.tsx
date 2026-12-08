"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

const motionElements = {
  div: motion.div,
  article: motion.article,
  section: motion.section,
  aside: motion.aside,
  header: motion.header,
};

type RevealElement = keyof typeof motionElements;

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Element rendered as the animated wrapper. Defaults to a `div`. */
  as?: RevealElement;
  /** Seconds to wait before the animation starts. */
  delay?: number;
  /** Vertical travel in pixels. */
  y?: number;
  /** Animation length in seconds. */
  duration?: number;
  /** Portion of the element that must be visible before it animates. */
  amount?: number;
};

/**
 * Fades and lifts its children into view the first time they enter the
 * viewport. It is a client component, so server components can keep rendering
 * their own markup and pass it through `children`.
 *
 * Reduced-motion users are handled in `globals.css` so the server and client
 * markup always match.
 */
export function Reveal({
  children,
  className,
  as = "div",
  delay = 0,
  y = 18,
  duration = 0.5,
  amount = 0.2,
}: RevealProps) {
  const Element = motionElements[as] as typeof motion.div;

  return (
    <Element
      data-reveal=""
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ delay, duration, ease: "easeOut" }}
    >
      {children}
    </Element>
  );
}
