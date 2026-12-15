"use client";

import { useState } from "react";
import { toggleMilestoneAction } from "@/actions/owner";
import { Button } from "@/components/ui/Button";
import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { ProjectFilePicker } from "@/components/owner/ProjectFilePicker";
import type { OwnerState } from "@/actions/owner";

export function MilestoneProofForm({
  milestoneId,
  done,
}: {
  milestoneId: string;
  done: boolean;
}) {
  const [proofFileId, setProofFileId] = useState("");
  const action = toggleMilestoneAction.bind(null, milestoneId);

  return (
    <ActionStateForm action={action} initialState={{} satisfies OwnerState} className="space-y-2">
      <input type="hidden" name="intent" value={done ? "reopen" : "complete"} />
      {!done ? (
        <>
          <label className="block text-xs font-medium text-foreground">
            Proof link (https)
            <input name="proofUrl" type="url" placeholder="https://…" className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
          </label>
          <ProjectFilePicker
            label="Or upload a PDF proof"
            kind="document"
            accept="application/pdf"
            fileIds={proofFileId ? [proofFileId] : []}
            onChange={(ids) => setProofFileId(ids[0] ?? "")}
          />
          <input type="hidden" name="proofFileId" value={proofFileId} />
        </>
      ) : (
        <>
          <input type="hidden" name="proofUrl" value="" />
          <input type="hidden" name="proofFileId" value="" />
        </>
      )}
      <Button type="submit" size="sm" variant="secondary">{done ? "Reopen" : "Mark complete"}</Button>
    </ActionStateForm>
  );
}
