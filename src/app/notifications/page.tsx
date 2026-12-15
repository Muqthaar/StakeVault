import { redirect } from "next/navigation";
import { markAllNotificationsReadAction } from "@/actions/social";
import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Notifications", robots: { index: false, follow: false } };

export default async function NotificationsPage() {
  const user = await requireUser();
  if (!user) redirect("/login");
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div><h1 className="text-3xl font-semibold">Notifications</h1><p className="text-sm text-muted">Project activity and wallet updates.</p></div>
        {notifications.some((item) => !item.read) ? (
          <ActionStateForm action={markAllNotificationsReadAction} initialState={{}}>
            <Button type="submit" variant="secondary" size="sm">Mark all read</Button>
          </ActionStateForm>
        ) : null}
      </header>
      {notifications.length ? notifications.map((item) => (
        <Card key={item.id} className={item.read ? "opacity-75" : "border-primary/30"}>
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 rounded-full ${item.read ? "bg-line" : "bg-primary"}`} />
            <div>
              <h2 className="font-semibold">{item.title}</h2>
              <p className="mt-1 text-sm text-muted">{item.body}</p>
              <time className="mt-2 block text-xs text-muted" dateTime={item.createdAt.toISOString()}>{item.createdAt.toLocaleString("en-IN")}</time>
            </div>
          </div>
        </Card>
      )) : <Card><p className="text-sm text-muted">You have no notifications yet.</p></Card>}
    </div>
  );
}
