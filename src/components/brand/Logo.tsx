import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2", className)}>
      <span className="button-primary-gradient grid h-11 w-11 place-items-center rounded-xl text-sm font-bold text-white shadow-sm">
        SV
      </span>
      <span className="text-lg font-semibold tracking-tight">StakeVault</span>
    </Link>
  );
}
