"use client";

import { Button } from "@/components/ui/Button";

export function ConfirmSubmit({
  label,
  message,
  variant = "danger",
}: {
  label: string;
  message: string;
  variant?: "danger" | "secondary" | "primary";
}) {
  return (
    <Button
      type="submit"
      size="sm"
      variant={variant}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {label}
    </Button>
  );
}
