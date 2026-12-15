import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { ProfileForms } from "@/components/profile/ProfileForms";
import { prisma } from "@/lib/prisma";
import { formatInr } from "@/lib/utils";

export const metadata = { title: "Profile", robots: { index: false, follow: false } };

export default async function ProfilePage() {
  const user = await requireUser();
  if (!user) redirect("/login");
  const notes = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Profile</h1>
      <Card>
        <p className="text-sm text-muted">{user.email}</p>
        <p className="mt-1 text-sm">
          Virtual Balance {formatInr(user.wallet?.balancePaise ?? 0)}
        </p>
        <ProfileForms name={user.name} />
      </Card>
      <Card>
        <h2 className="font-semibold">Password</h2>
        <p className="mt-1 text-sm text-muted">Other sessions will be signed out after a password change.</p>
      </Card>
      <Card>
        <h2 className="font-semibold">Notifications</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {notes.map((n: typeof notes[0]) => (
            <li key={n.id}>
              <p className="font-medium">{n.title}</p>
              <p className="text-muted">{n.body}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
