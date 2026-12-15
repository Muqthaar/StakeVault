"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { toggleWatchlistAction } from "@/actions/owner";

export function WatchlistToggle({
  projectId,
  initialWatching,
}: {
  projectId: string;
  initialWatching: boolean;
}) {
  const [watching, setWatching] = useState(initialWatching);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const previous = watching;
    setWatching(!previous);
    const formData = new FormData();
    formData.set("projectId", projectId);
    startTransition(async () => {
      const result = await toggleWatchlistAction({}, formData);
      if (result.error) setWatching(previous);
    });
  }

  return (
    <button type="button" onClick={toggle} disabled={pending} aria-pressed={watching} aria-label={watching ? "Remove from watchlist" : "Add to watchlist"} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface/90 text-primary shadow-sm transition hover:scale-105 disabled:opacity-60">
      <Star className={`h-5 w-5 ${watching ? "fill-current" : ""}`} aria-hidden="true" />
    </button>
  );
}
