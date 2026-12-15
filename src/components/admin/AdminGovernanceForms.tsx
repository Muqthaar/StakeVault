"use client";

import { useActionState } from "react";
import {
  assignFacultyAction,
  changeUserRoleAction,
  moderateReportAction,
  saveAdminSettingsAction,
  setUserActiveAction,
  verifyFacultyAccountAction,
  type AdminActionState,
} from "@/actions/admin";
import { Button } from "@/components/ui/Button";

function Feedback({ state }: { state: AdminActionState }) {
  return state.error
    ? <p role="alert" className="text-xs text-danger">{state.error}</p>
    : state.success
      ? <p role="status" className="text-xs text-success">{state.success}</p>
      : null;
}

export function UserRoleForm({ userId, role }: { userId: string; role: string }) {
  const [state, action, pending] = useActionState(changeUserRoleAction, {});
  return <form action={action} className="mt-2 flex flex-wrap items-end gap-2">
    <input type="hidden" name="userId" value={userId} />
    <label className="text-xs">Role<select name="role" defaultValue={role} className="ml-2 rounded-lg border border-line bg-background px-2 py-1">{["MEMBER", "EXPERT", "FACULTY", "ADMIN"].map((item) => <option key={item}>{item}</option>)}</select></label>
    <label className="text-xs">Reason<input name="reason" required minLength={20} maxLength={500} className="ml-2 rounded-lg border border-line bg-background px-2 py-1" /></label>
    <Button type="submit" size="sm" variant="secondary" disabled={pending}>Change role</Button><Feedback state={state} />
  </form>;
}

export function UserActiveForm({ userId, active }: { userId: string; active: boolean }) {
  const [state, action, pending] = useActionState(setUserActiveAction, {});
  return <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
    <input type="hidden" name="userId" value={userId} /><input type="hidden" name="active" value={String(!active)} />
    <Button type="submit" size="sm" variant="secondary" disabled={pending}>{active ? "Deactivate" : "Activate"}</Button><Feedback state={state} />
  </form>;
}

export function FacultyAccountVerifyForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState(verifyFacultyAccountAction, {});
  return <form action={action}><input type="hidden" name="userId" value={userId} /><Button type="submit" size="sm" variant="secondary" disabled={pending}>Verify faculty account</Button><Feedback state={state} /></form>;
}

export function FacultyAssignmentForm({ projectId, faculty }: { projectId: string; faculty: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(assignFacultyAction, {});
  return <form action={action} className="flex flex-wrap items-center gap-2">
    <input type="hidden" name="projectId" value={projectId} />
    <label className="text-xs">Assign verified faculty<select name="facultyUserId" required className="ml-2 rounded-lg border border-line bg-background px-2 py-1"><option value="">Choose</option>{faculty.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
    <Button type="submit" size="sm" variant="secondary" disabled={pending || !faculty.length}>Assign</Button><Feedback state={state} />
  </form>;
}

export function ReportModerationForm({ reportId, targetType = "COMMENT" }: { reportId: string; targetType?: string }) {
  const [state, action, pending] = useActionState(moderateReportAction, {});
  return <form action={action} className="flex flex-wrap items-end gap-2">
    <input type="hidden" name="reportId" value={reportId} />
    {targetType === "PROJECT" ? <><label className="flex items-center gap-1 text-xs"><input type="checkbox" name="refundAll" value="true" />Refund all holders at average cost basis</label><label className="flex items-center gap-1 text-xs"><input type="checkbox" name="refundConfirmed" value="true" />Confirm refunds</label></> : null}
    <label className="text-xs">Reason<input name="reason" required minLength={5} maxLength={500} className="mt-1 block rounded-lg border border-line bg-background px-2 py-1" /></label>
    <Button type="submit" name="decision" value="HIDE" size="sm" variant="danger" disabled={pending}>Hide</Button>
    <Button type="submit" name="decision" value="WARN" size="sm" variant="secondary" disabled={pending}>Warn</Button>
    <Button type="submit" name="decision" value="DISMISS" size="sm" variant="ghost" disabled={pending}>Dismiss</Button>
    <Feedback state={state} />
  </form>;
}

export function AdminSettingsForm({ values }: { values: Record<string, string> }) {
  const [state, action, pending] = useActionState(saveAdminSettingsAction, {});
  return <form action={action} className="space-y-4">
    <label className="block text-sm font-medium">Starting virtual wallet bonus (₹)<input name="startingWalletRupees" type="number" min="0" step="1" required defaultValue={Math.round(Number(values.startingWalletPaise) / 100)} className="mt-1 block w-full rounded-xl border border-line bg-background px-3 py-2" /></label>
    <label className="block text-sm font-medium">Per-investor project cap (%)<input name="investorCapPercent" type="number" min="1" max="100" step="1" required defaultValue={values.investorCapPercent} className="mt-1 block w-full rounded-xl border border-line bg-background px-3 py-2" /></label>
    <label className="block text-sm font-medium">Categories (one per line)<textarea name="categories" rows={6} required defaultValue={values.categories} className="mt-1 block w-full rounded-xl border border-line bg-background p-3" /></label>
    <label className="block text-sm font-medium">Maintenance banner (blank hides it)<textarea name="maintenanceBanner" rows={3} maxLength={300} defaultValue={values.maintenanceBanner} className="mt-1 block w-full rounded-xl border border-line bg-background p-3" /></label>
    <label className="block text-sm font-medium">Audit reason (at least 20 characters)<input name="reason" minLength={20} maxLength={500} required className="mt-1 block w-full rounded-xl border border-line bg-background px-3 py-2" /></label>
    <Button type="submit" disabled={pending}>Save settings</Button><Feedback state={state} />
  </form>;
}
