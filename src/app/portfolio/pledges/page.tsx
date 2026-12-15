import { redirect } from "next/navigation";
import { createPledgeAction, managePledgeAction } from "@/actions/pledges";
import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { executeDuePledges } from "@/lib/pledges";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatInr } from "@/lib/utils";

export const metadata = { title: "Recurring pledges" };

export default async function PledgesPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const user = await requireUser();
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) await executeDuePledges(user.id);
  const { projectId } = await searchParams;
  const [pledges, projects] = await Promise.all([
    prisma.recurringPledge.findMany({
      where: { userId: user.id },
      include: { project: { select: { title: true, slug: true, unitValuePaise: true, status: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.project.findMany({ where: { status: "APPROVED", ownerId: { not: user.id } }, select: { id: true, title: true, unitValuePaise: true }, orderBy: { title: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold">Recurring pledges</h1><p className="text-sm text-muted">Scheduled simulated backing. Each run uses your available virtual balance.</p></header>
      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">Create a pledge</h2>
        {!user.emailVerifiedAt ? <p className="text-sm text-warning">Verify your email before setting up pledges.</p> : (
          <ActionStateForm action={createPledgeAction} initialState={{}} className="grid gap-3 sm:grid-cols-4">
            <label className="text-sm font-medium sm:col-span-2">Project
              <select name="projectId" defaultValue={projectId ?? ""} required className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2">
                <option value="" disabled>Choose a project</option>
                {projects.map((project) => <option key={project.id} value={project.id}>{project.title} · {formatInr(project.unitValuePaise)} / unit</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">Units per run
              <input name="units" type="number" min={1} max={1_000_000} defaultValue={1} required className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2" />
            </label>
            <label className="text-sm font-medium">Frequency
              <select name="intervalDays" defaultValue="30" className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2">
                <option value="7">Weekly</option><option value="14">Every 2 weeks</option><option value="30">Monthly</option>
              </select>
            </label>
            <div className="sm:col-span-4"><Button type="submit">Create pledge</Button></div>
          </ActionStateForm>
        )}
      </Card>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Your schedule</h2>
        {pledges.length ? pledges.map((pledge) => (
          <Card key={pledge.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">{pledge.project.title}</h3>
              <p className="text-sm text-muted">{pledge.unitsPerRun} units every {pledge.intervalDays} days · next run {pledge.nextRunAt.toLocaleDateString("en-IN")}</p>
              <p className="text-xs text-muted">Estimated at current simulated unit value: {formatInr(pledge.unitsPerRun * pledge.project.unitValuePaise)} · {pledge.active ? "Active" : "Paused"}</p>
            </div>
            <ActionStateForm action={managePledgeAction} initialState={{}} className="flex flex-wrap gap-2">
              <input type="hidden" name="pledgeId" value={pledge.id} />
              {pledge.active ? <Button type="submit" name="intent" value="pause" variant="secondary" size="sm">Pause</Button> : <Button type="submit" name="intent" value="resume" variant="secondary" size="sm">Resume</Button>}
              <Button type="submit" name="intent" value="cancel" variant="danger" size="sm">Cancel</Button>
            </ActionStateForm>
          </Card>
        )) : <Card><p className="text-sm text-muted">No recurring pledges set up yet.</p></Card>}
      </section>
    </div>
  );
}
