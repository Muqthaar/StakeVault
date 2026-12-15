"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard } from "lucide-react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { logoutAction } from "@/actions/auth";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import type { SessionUser } from "@/lib/auth";
import { NotificationBell } from "@/components/layout/NotificationBell";

const links = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/experts", label: "Experts" },
  { href: "/portfolio", label: "Portfolio" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar({
  user,
  initialTheme,
  initialNotifications,
  unreadCount,
}: {
  user: SessionUser | null;
  initialTheme: "dark" | "light";
  initialNotifications: { id: string; title: string; body: string; createdAt: string; read: boolean }[];
  unreadCount: number;
}) {
  const pathname = usePathname();
  const { scrollY } = useScroll();
  const [compact, setCompact] = useState(false);
  useMotionValueEvent(scrollY, "change", (value) => setCompact(value > 12));
  const navLinks = user
    ? [...links, { href: "/home", label: "Dashboard" }, ...(user.role === "ADMIN" ? [{ href: "/admin", label: "Admin" }] : [])]
    : links;

  return (
    <motion.header
      className="glass glass-nav sticky top-0 z-40 border-x-0 border-t-0"
      style={{
        backdropFilter: compact ? "blur(24px)" : "blur(8px)",
        WebkitBackdropFilter: compact ? "blur(24px)" : "blur(8px)",
      }}
      initial={false}
      animate={{ height: compact ? 60 : 72 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4">
        <Logo />
        <nav aria-label="Main navigation" className="hidden h-full items-center gap-6 text-sm md:flex">
          {navLinks.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className="relative flex h-full items-center font-medium text-muted transition-colors hover:text-foreground"
              >
                {link.label}
                {active ? (
                  <motion.span
                    layoutId="navbar-active-link"
                    className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand-gradient"
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2">
          {user ? <NotificationBell initialItems={initialNotifications} unreadCount={unreadCount} /> : null}
          <ThemeToggle initialTheme={initialTheme} />
          {user ? (
            <>
              <Button href="/profile" variant="ghost" size="sm" className="hidden sm:inline-flex">
                {user.name.split(" ")[0]}
              </Button>
              <form action={logoutAction} className="hidden sm:block">
                <Button type="submit" variant="ghost" size="sm">Log out</Button>
              </form>
              <Button href="/home" variant="ghost" size="sm" className="sm:hidden" aria-label="Dashboard">
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              </Button>
            </>
          ) : (
            <>
              <Button href="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">Login</Button>
              <Button href="/register" size="sm">Join</Button>
            </>
          )}
        </div>
      </div>
    </motion.header>
  );
}
