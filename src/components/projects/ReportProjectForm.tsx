"use client";

import { useActionState } from "react";
import { reportProjectAction } from "@/actions/social";
import { Button } from "@/components/ui/Button";

export function ReportProjectForm({ projectId }: { projectId: string }) {
  const initialState: { error?: string; success?: string } = {};
  const [state, action, pending] = useActionState(reportProjectAction, initialState);
  return (
    <form action={action} className="mt-5 space-y-2 border-t border-line pt-4">
      <input type="hidden" name="projectId" value={projectId} />
      <label className="block text-sm font-medium">Report this project<textarea name="reason" required minLength={5} maxLength={500} rows={2} className="mt-1 w-full rounded-xl border border-line bg-background p-3 text-sm" placeholder="Tell moderators what needs review" /></label>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>Send report</Button>
      {state.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="text-sm text-success">{state.success}</p> : null}
    </form>
  );
}
