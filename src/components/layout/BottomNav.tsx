"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, Home, PieChart, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";

const items = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/portfolio", label: "Portfolio", icon: PieChart },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Mobile navigation" className="glass mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const active =
            path === item.href || path.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center gap-1 py-3 text-[11px] transition-all duration-250",
                  active
                    ? "text-foreground font-semibold"
                    : "text-muted hover:text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                {active ? <motion.span layoutId="bottom-nav-active" className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-brand-gradient" transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }} /> : null}
                <Icon size={18} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
