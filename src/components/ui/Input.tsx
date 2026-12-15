"use client";

import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

type FieldProps = {
  label: string;
  error?: string;
  className?: string;
};

type InputProps = FieldProps & Omit<ComponentProps<"input">, "id">;
type TextareaProps = FieldProps & Omit<ComponentProps<"textarea">, "id">;
type SelectProps = FieldProps & Omit<ComponentProps<"select">, "id">;

const controlClass = "field-control peer w-full rounded-xl border border-line bg-surface px-3.5 pb-2.5 pt-5 text-sm text-foreground outline-none transition-colors placeholder:text-transparent focus:border-primary focus:ring-2 focus:ring-primary/25";

function FieldMessage({ id, error }: { id: string; error?: string }) {
  return error ? (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-danger">
      {error}
    </p>
  ) : null;
}

export function Input({ label, error, className, placeholder = " ", ...props }: InputProps) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className="w-full">
      <div className="floating-field relative">
        <input
          id={id}
          className={cn(controlClass, error && "border-danger", className)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? messageId : undefined}
          {...props}
        />
        <label htmlFor={id} className="field-label absolute left-3.5 text-sm text-muted transition-all">
          {label}
        </label>
      </div>
      <FieldMessage id={messageId} error={error} />
    </div>
  );
}

export function Textarea({ label, error, className, placeholder = " ", ...props }: TextareaProps) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className="w-full">
      <div className="floating-field relative">
        <textarea
          id={id}
          className={cn(controlClass, "min-h-28 resize-y", error && "border-danger", className)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? messageId : undefined}
          {...props}
        />
        <label htmlFor={id} className="field-label absolute left-3.5 text-sm text-muted transition-all">
          {label}
        </label>
      </div>
      <FieldMessage id={messageId} error={error} />
    </div>
  );
}

export function Select({ label, error, className, children, ...props }: SelectProps) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className="w-full">
      <div className="floating-field relative">
        <select
          id={id}
          className={cn(controlClass, "appearance-none", error && "border-danger", className)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? messageId : undefined}
          {...props}
        >
          {children}
        </select>
        <label htmlFor={id} className="field-label select-field-label absolute left-3.5 text-sm text-muted transition-all">
          {label}
        </label>
      </div>
      <FieldMessage id={messageId} error={error} />
    </div>
  );
}