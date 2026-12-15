"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Bell } from "lucide-react";
import { markNotificationReadAction } from "@/actions/social";

type BellItem = { id: string; title: string; body: string; createdAt: string; read: boolean };

export function NotificationBell({
  initialItems,
  unreadCount,
}: {
  initialItems: BellItem[];
  unreadCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(initialItems);
  const [unread, setUnread] = useState(unreadCount);
  const [pending, startTransition] = useTransition();

  function openNotification(item: BellItem) {
    if (item.read) return;
    setItems((current) => current.map((notification) => notification.id === item.id ? { ...notification, read: true } : notification));
    setUnread((count) => Math.max(0, count - 1));
    startTransition(async () => {
      const result = await markNotificationReadAction(item.id);
      if (result.error) {
        setItems((current) => current.map((notification) => notification.id === item.id ? { ...notification, read: false } : notification));
        setUnread((count) => count + 1);
      }
    });
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} className="relative grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:bg-surface-raised hover:text-foreground" aria-label={`${unread} unread notifications`} aria-expanded={open}>
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unread ? <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-700 px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span> : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold">Notifications</p>
            <Link href="/notifications" onClick={() => setOpen(false)} className="text-xs font-medium text-primary">View all</Link>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {items.length ? items.map((item) => (
              <li key={item.id}>
                <button type="button" disabled={pending} onClick={() => openNotification(item)} className={`w-full border-b border-line px-4 py-3 text-left hover:bg-surface-raised ${item.read ? "opacity-70" : ""}`}>
                  <span className="block text-sm font-semibold">{item.title}</span>
                  <span className="mt-1 block text-xs text-muted">{item.body}</span>
                  <time className="mt-1 block text-[10px] text-muted" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString("en-IN")}</time>
                </button>
              </li>
            )) : <li className="p-4 text-sm text-muted">You’re all caught up.</li>}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
