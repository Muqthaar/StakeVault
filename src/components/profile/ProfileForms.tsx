"use client";

import { useActionState } from "react";
import {
  changePasswordAction,
  updateProfileAction,
  type ProfileActionState,
} from "@/actions/profile";
import { Button } from "@/components/ui/Button";

export function ProfileForms({ name }: { name: string }) {
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    {} as ProfileActionState,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    changePasswordAction,
    {} as ProfileActionState,
  );

  return (
    <>
      <form action={profileAction} className="mt-4 space-y-3">
        <label className="block text-sm font-medium">
          Name
          <input name="name" defaultValue={name} required minLength={2} maxLength={80} className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
        </label>
        {profileState.error ? <p role="alert" className="text-sm text-red-700">{profileState.error}</p> : null}
        {profileState.success ? <p role="status" className="text-sm text-emerald-700">{profileState.success}</p> : null}
        <Button type="submit" disabled={profilePending}>{profilePending ? "Saving…" : "Save name"}</Button>
      </form>
      <form action={passwordAction} className="mt-3 space-y-3">
        <label className="block text-sm font-medium">
          Current password
          <input name="current" type="password" autoComplete="current-password" required className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
        </label>
        <label className="block text-sm font-medium">
          New password
          <input name="next" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="mt-1 w-full rounded-xl border border-line px-3 py-2" />
        </label>
        {passwordState.error ? <p role="alert" className="text-sm text-red-700">{passwordState.error}</p> : null}
        {passwordState.success ? <p role="status" className="text-sm text-emerald-700">{passwordState.success}</p> : null}
        <Button type="submit" disabled={passwordPending}>{passwordPending ? "Updating…" : "Update password"}</Button>
      </form>
    </>
  );
}