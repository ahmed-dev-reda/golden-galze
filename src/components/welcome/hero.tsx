"use client";

import { motion } from "motion/react";

export default function Hero({
  content,
}: {
  content: { welcomeMessage: string; welcomeParagraph: string };
}) {
  return (
    <section className="relative mx-auto mt-4 max-w-6xl overflow-hidden rounded-xl px-6 sm:mt-[30px] sm:px-12 ">
      <motion.h1
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="my-2 text-[25px] font-bold leading-relaxed sm:text-[38px] w-fit mx-auto"
      >
        {content.welcomeMessage}
      </motion.h1>
      <motion.p
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="mb-5 mt-0 max-w-[490px] text-sm text-[#725e56] sm:text-base w-fit mx-auto"
      >
        {content.welcomeParagraph}
      </motion.p>
    </section>
  );
}
