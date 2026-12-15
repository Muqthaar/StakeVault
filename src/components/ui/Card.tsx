import { cn } from "@/lib/utils";

export function Card({
  className,
  children,
  variant = "default",
  role,
}: {
  className?: string;
  children: React.ReactNode;
  variant?: "default" | "highlight" | "subtle" | "solid" | "glass" | "gradient-border";
  role?: React.AriaRole;
}) {
  return (
    <div
      role={role}
      className={cn(
        "rounded-2xl border border-line p-6 shadow-sm transition-all duration-300",
        (variant === "default" || variant === "solid") && "bg-surface",
        variant === "default" && "hover:shadow-md",
        variant === "highlight" && "gradient-border",
        variant === "subtle" && "border-line bg-surface-raised",
        variant === "glass" && "glass",
        variant === "gradient-border" && "gradient-border",
        "lift-card",
        className,
      )}
    >
      {children}
    </div>
  );
}
