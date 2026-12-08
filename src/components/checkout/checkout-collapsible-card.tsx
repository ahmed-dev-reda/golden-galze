"use client";

import { useId, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type CheckoutCollapsibleCardProps = {
  title: string;
  step?: number;
  variant?: "section" | "summary";
  as?: "section" | "aside";
  children: ReactNode;
};

/** Card with a header button that folds its content with a smooth transition. */
export function CheckoutCollapsibleCard({
  title,
  step,
  variant = "section",
  as,
  children,
}: CheckoutCollapsibleCardProps) {
  const [isOpen, setIsOpen] = useState(true);
  const contentId = useId();
  const isSummary = variant === "summary";
  const Tag = as ?? (isSummary ? "aside" : "section");
  const MotionTag = (
    Tag === "aside" ? motion.aside : motion.section
  ) as typeof motion.section;

  return (
    <MotionTag
      data-reveal=""
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: 0.5,
        delay: step ? (step - 1) * 0.07 : 0.05,
        ease: "easeOut",
      }}
      className={cn(
        "overflow-hidden border border-line",
        isSummary ? "rounded-[10px] bg-white" : "rounded-lg bg-brand-light/40",
      )}
    >
      <h2 className="m-0">
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls={contentId}
          aria-label={`${isOpen ? "تصغير" : "تكبير"} ${title}`}
          className={cn(
            "flex w-full items-center gap-2 p-4 text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset sm:p-5",
            isSummary
              ? "text-[17px] font-semibold text-ink hover:bg-brand-light/40"
              : "text-[15px] font-bold text-brand hover:bg-brand-light/70",
          )}
        >
          {typeof step === "number" && (
            <span
              className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-[12px] font-semibold text-white"
              aria-hidden="true"
            >
              {step}
            </span>
          )}
          <span className="flex-1">{title}</span>
          <ChevronDown
            className={cn(
              "size-5 shrink-0 transition-transform duration-300 ease-out",
              isOpen && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
      </h2>
      <div
        id={contentId}
        inert={!isOpen}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
        </div>
      </div>
    </MotionTag>
  );
}
