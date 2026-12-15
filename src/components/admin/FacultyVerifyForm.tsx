"use client";

import { useActionState } from "react";
import { verifyAssignedProjectAction } from "@/actions/admin";
import { Button } from "@/components/ui/Button";

export function FacultyVerifyForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState(verifyAssignedProjectAction, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="projectId" value={projectId} />
      <label className="flex items-start gap-2 text-sm"><input name="confirmed" type="checkbox" value="true" required className="mt-1" /><span>I confirm I have checked the guide and the project affiliation.</span></label>
      <Button type="submit" disabled={pending}>Verify assigned project</Button>
      {state.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="text-sm text-success">{state.success}</p> : null}
    </form>
  );
}
