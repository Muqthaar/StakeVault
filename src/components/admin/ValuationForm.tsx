"use client";

import { useActionState } from "react";
import { valuationOverrideAction } from "@/actions/admin";
import { Button } from "@/components/ui/Button";

export function ValuationForm({
  projectId,
  valueRupees,
}: {
  projectId: string;
  valueRupees: number;
}) {
  const [state, action, pending] = useActionState(valuationOverrideAction, {});
  return (
    <form action={action} className="grid gap-3 md:grid-cols-2">
      <input type="hidden" name="projectId" value={projectId} />
      <label className="text-sm font-medium">
        Admin unit value (₹)
        <input name="unitValue" type="number" min="0.01" step="0.01" required defaultValue={valueRupees} className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2" />
      </label>
      <label className="text-sm font-medium">
        Reason (at least 20 characters)
        <input name="reason" minLength={20} maxLength={500} required className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2" />
      </label>
      <label className="flex items-start gap-2 text-sm md:col-span-2">
        <input name="largeChangeConfirmed" type="checkbox" value="true" className="mt-1" />
        <span>I explicitly confirm a valuation change exceeding the 25% limit.</span>
      </label>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>Save audited valuation</Button>
        {state.error ? <p role="alert" className="mt-2 text-sm text-danger">{state.error}</p> : null}
        {state.success ? <p role="status" className="mt-2 text-sm text-success">{state.success}</p> : null}
      </div>
    </form>
  );
}
