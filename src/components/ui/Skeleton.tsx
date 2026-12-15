import { cn } from "@/lib/utils";

export function Skeleton({ className, label = "Loading" }: { className?: string; label?: string }) {
  return <div className={cn("skeleton rounded-lg", className)} aria-hidden="true" data-loading-label={label} />;
}