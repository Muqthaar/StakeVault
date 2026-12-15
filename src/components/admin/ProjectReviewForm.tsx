"use client";

import { useActionState, useState } from "react";
import { reviewProjectAction } from "@/actions/admin";
import { Button } from "@/components/ui/Button";

const checks = [
  ["identityProofs", "Identity proofs checked"],
  ["facultyGuide", "Faculty guide confirmed"],
  ["originalContent", "Content is original and appropriate"],
  ["realisticMilestones", "Milestones are realistic"],
  ["reasonableFunding", "Funding goal is reasonable"],
  ["workingLinks", "Links work"],
] as const;

export function ProjectReviewForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState(reviewProjectAction, {});
  const [checked, setChecked] = useState<string[]>([]);
  const complete = checked.length === checks.length;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="projectId" value={projectId} />
      {checks.map(([name, label]) => (
        <label key={name} className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name={name}
            value="true"
            checked={checked.includes(name)}
            onChange={(event) => setChecked((current) => event.target.checked ? [...current, name] : current.filter((item) => item !== name))}
            className="mt-1"
          />
          <span>{label}</span>
        </label>
      ))}
      <label className="block text-sm font-medium">
        Decision reason (required for reject/request changes; at least 20 characters)
        <textarea name="reason" rows={4} maxLength={1000} className="mt-1 w-full rounded-xl border border-line bg-background p-3 text-foreground" />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approve" disabled={!complete || pending}>Approve</Button>
        <Button type="submit" name="decision" value="changes" variant="secondary" disabled={pending}>Request changes</Button>
        <Button type="submit" name="decision" value="reject" variant="danger" disabled={pending}>Reject</Button>
      </div>
      <p className="text-xs text-muted">Approval requires every checklist item. A review decision is audited and notifies the owner.</p>
      {state.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="text-sm text-success">{state.success}</p> : null}
    </form>
  );
}
