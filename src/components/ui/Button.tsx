import { cn } from "@/lib/utils";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";

type Props = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "color"> & {
  href?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "accent";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  loadingText?: string;
};

export function Button({
  className,
  href,
  variant = "primary",
  size = "md",
  loading = false,
  loadingText,
  children,
  disabled,
  "aria-busy": ariaBusy,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  id,
  title,
  role,
  ...props
}: Props) {
  const styles = cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-transparent font-semibold shadow-sm transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-55",
    size === "lg" ? "px-6 py-3 text-base" : size === "md" ? "px-5 py-2.5 text-sm" : "px-3.5 py-2 text-xs",
    variant === "primary" && "button-primary-gradient button-shimmer text-white hover:-translate-y-0.5 hover:shadow-lg",
    variant === "secondary" &&
      "border-line bg-surface-raised text-foreground hover:border-primary/40 hover:bg-surface",
    variant === "accent" && "button-success",
    variant === "ghost" && "text-foreground hover:bg-surface-raised",
    variant === "danger" && "bg-rose-800 text-white hover:bg-rose-700",
    loading && "cursor-wait",
    className,
  );
  const content = (
    <>
      {loading ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
      <span>{loading && loadingText ? loadingText : children}</span>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={cn(styles, (disabled || loading) && "pointer-events-none opacity-55")}
        id={id}
        title={title}
        role={role}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-disabled={disabled || loading || undefined}
        aria-busy={loading || ariaBusy}
        tabIndex={disabled || loading ? -1 : undefined}
      >
        {content}
      </Link>
    );
  }
  return (
    <button
      className={styles}
      disabled={disabled || loading}
      aria-busy={loading || ariaBusy}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      id={id}
      title={title}
      role={role}
      {...props}
    >
      {content}
    </button>
  );
}
