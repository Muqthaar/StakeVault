"use client";

import { useActionState } from "react";
import {
  approveMentorRequest,
  rejectMentorRequest,
  type AdminActionState,
} from "@/actions/admin";
import { Button } from "@/components/ui/Button";

export function MentorReviewActions({ userId }: { userId: string }) {
  const approve = approveMentorRequest.bind(null, userId);
  const reject = rejectMentorRequest.bind(null, userId);
  const [approveState, approveAction, approvePending] = useActionState(
    approve,
    {} as AdminActionState,
  );
  const [rejectState, rejectAction, rejectPending] = useActionState(
    reject,
    {} as AdminActionState,
  );

  return (
    <div>
      <div className="flex gap-2">
        <form action={approveAction}>
          <input type="hidden" name="intent" value="approve" />
          <Button type="submit" size="sm" disabled={approvePending || rejectPending}>
            {approvePending ? "Approving…" : "Approve mentor"}
          </Button>
        </form>
        <form action={rejectAction}>
          <input type="hidden" name="intent" value="reject" />
          <Button type="submit" size="sm" variant="secondary" disabled={approvePending || rejectPending}>
            {rejectPending ? "Declining…" : "Decline"}
          </Button>
        </form>
      </div>
      {approveState.error || rejectState.error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {approveState.error || rejectState.error}
        </p>
      ) : null}
    </div>
  );
}