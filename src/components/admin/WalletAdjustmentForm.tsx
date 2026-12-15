"use client";

import { useActionState } from "react";
import { adjustWalletBalance, type AdminActionState } from "@/actions/admin";
import { Button } from "@/components/ui/Button";

export function WalletAdjustmentForm({ userId }: { userId: string }) {
  const action = adjustWalletBalance.bind(null, userId);
  const [state, formAction, pending] = useActionState(action, {} as AdminActionState);

  return (
    <form action={formAction} className="mt-3 flex flex-wrap items-end gap-2">
      <input type="hidden" name="intent" value="adjust" />
      <label className="text-xs font-medium text-muted">
        Adjustment (₹, +/-)
        <input name="amountRupees" type="number" step="0.01" min="-50000" max="50000" required className="mt-1 block w-32 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm text-foreground" />
      </label>
      <label className="min-w-40 flex-1 text-xs font-medium text-muted">
        Reason
        <input name="reason" minLength={5} maxLength={300} required className="mt-1 block w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm text-foreground" />
      </label>
      <Button type="submit" variant="secondary" size="sm" loading={pending} loadingText="Saving">Adjust wallet</Button>
      {state.error ? <p role="alert" className="w-full text-xs text-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="w-full text-xs text-success">{state.success}</p> : null}
    </form>
  );
}