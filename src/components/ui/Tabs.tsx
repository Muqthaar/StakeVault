"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

export type TabItem = { id: string; label: string; content: ReactNode };

export function Tabs({
  tabs,
  initialTab,
  className,
}: {
  tabs: TabItem[];
  initialTab?: string;
  className?: string;
}) {
  const generatedId = useId();
  const [activeTab, setActiveTab] = useState(initialTab ?? tabs[0]?.id ?? "");
  const active = tabs.find((tab) => tab.id === activeTab);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!tabs.length) return;
    const currentIndex = tabs.findIndex((tab) => tab.id === activeTab);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(tabs[nextIndex].id);
    document.getElementById(`${generatedId}-${tabs[nextIndex].id}-tab`)?.focus();
  }

  return (
    <div className={className}>
      <div role="tablist" aria-label="Content views" className="flex gap-5 border-b border-line">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${generatedId}-${tab.id}-tab`}
            aria-selected={activeTab === tab.id}
            aria-controls={`${generatedId}-${tab.id}-panel`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={handleTabKeyDown}
            className={cn("relative min-h-11 text-sm font-medium transition-colors", activeTab === tab.id ? "text-foreground" : "text-muted hover:text-foreground")}
          >
            {tab.label}
            {activeTab === tab.id ? (
              <motion.span layoutId={`${generatedId}-underline`} className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand-gradient" />
            ) : null}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {active ? (
          <motion.div
            key={active.id}
            role="tabpanel"
            id={`${generatedId}-${active.id}-panel`}
            aria-labelledby={`${generatedId}-${active.id}-tab`}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="pt-4"
          >
            {active.content}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}