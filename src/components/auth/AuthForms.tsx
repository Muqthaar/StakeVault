"use client";

import { useActionState } from "react";
import {
  loginAction,
  resendVerificationAction,
  registerAction,
  verifyEmailAction,
  type FormState,
} from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import Link from "next/link";

function Field({
  label,
  name,
  type = "text",
  error,
  autoComplete,
  required = true,
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  autoComplete?: string;
  required?: boolean;
}) {
  return <Input label={label} name={name} type={type} autoComplete={autoComplete} error={error} required={required} />;
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, {} as FormState);
  return (
    <form action={action} className="space-y-4">
      <Field name="name" label="Full name" error={state.fieldErrors?.name} autoComplete="name" />
      <Field name="email" label="Email" type="email" error={state.fieldErrors?.email} autoComplete="email" />
      <Select label="I am registering as" name="userType" defaultValue="PUBLIC" required>
        <option value="STUDENT">Student</option>
        <option value="TEACHER">Teacher</option>
        <option value="PUBLIC">Public member</option>
      </Select>
      <Field name="institution" label="Institution (optional)" autoComplete="organization" required={false} />
      <Field
        name="password"
        label="Password"
        type="password"
        error={state.fieldErrors?.password}
        autoComplete="new-password"
      />
      <label className="flex items-center gap-2 text-sm font-medium text-foreground">
        <input
          name="requestMentor"
          type="checkbox"
          className="h-4 w-4 accent-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        />
        Request mentor access
      </label>
      <div className="grid gap-3 md:grid-cols-2">
        <Field name="domain" label="Domain (optional)" error={state.fieldErrors?.domain} autoComplete="organization-title" required={false} />
        <Field name="expertise" label="Area of expertise (optional)" error={state.fieldErrors?.expertise} required={false} />
      </div>
      <Textarea
        label="Short bio (optional)"
        name="bio"
        rows={3}
        placeholder="Financial planning, market strategy, manpower, mentorship..."
        required={false}
      />
      {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-blue-600 underline hover:text-blue-700">
          Login
        </Link>
      </p>
    </form>
  );
}

export function VerifyEmailForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(verifyEmailAction, {} as FormState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      {state.success ? <p className="text-sm text-emerald-700">{state.success}</p> : null}
      {!state.success ? (
        <Button type="submit" className="w-full" disabled={pending || !token}>
          {pending ? "Verifying…" : "Verify email"}
        </Button>
      ) : (
        <Button href="/home" className="w-full">Continue to StakeVault</Button>
      )}
    </form>
  );
}

export function ResendVerificationForm() {
  const [state, action, pending] = useActionState(
    resendVerificationAction,
    {} as FormState,
  );
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="intent" value="resend" />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Sending…" : "Resend verification email"}
      </Button>
      {state.error ? <p role="alert" className="mt-2 text-sm text-red-700">{state.error}</p> : null}
      {state.success ? <p role="status" className="mt-2 text-sm text-emerald-700">{state.success}</p> : null}
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, {} as FormState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next || "/home"} />
      <Field name="email" label="Email" type="email" error={state.fieldErrors?.email} autoComplete="email" />
      <Field
        name="password"
        label="Password"
        type="password"
        error={state.fieldErrors?.password}
        autoComplete="current-password"
      />
      {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Login"}
      </Button>
      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="text-blue-600 underline hover:text-blue-700">
          Register
        </Link>
      </p>
    </form>
  );
}
