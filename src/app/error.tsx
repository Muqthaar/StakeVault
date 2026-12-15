"use client";

import { RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="mx-auto flex min-h-[52vh] max-w-xl items-center py-10">
      <Card variant="glass" className="w-full p-7 text-center sm:p-10">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger/10 text-danger">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-foreground">That didn’t load as expected</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
          Try loading this page again. If you were submitting an action, check your activity before retrying.
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={retry}><RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again</Button>
        </div>
      </Card>
    </div>
  );
}