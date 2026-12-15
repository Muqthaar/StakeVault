"use client";

import { useActionState, type ReactNode } from "react";

export type ActionFeedback = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

export function ActionStateForm({
  action,
  initialState,
  children,
  className,
}: {
  action: (state: ActionFeedback, formData: FormData) => Promise<ActionFeedback>;
  initialState: ActionFeedback;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState<ActionFeedback, FormData>(
    action,
    initialState,
  );

  return (
    <form action={formAction} className={className}>
      {children}
      {state.error ? <p role="alert" aria-live="assertive" className="text-sm text-danger">{state.error}</p> : null}
      {state.success ? <p role="status" aria-live="polite" className="text-sm text-success">{state.success}</p> : null}
      <span className="sr-only" aria-live="polite">{pending ? "Working" : ""}</span>
    </form>
  );
}