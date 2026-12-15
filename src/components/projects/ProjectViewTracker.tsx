"use client";

import { useEffect } from "react";

export function ProjectViewTracker({ projectId, enabled }: { projectId: string; enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;
    void fetch(`/api/projects/${encodeURIComponent(projectId)}/view`, {
      method: "POST",
      keepalive: true,
    }).then((response) => {
      if (!response.ok) console.error("Could not record project view.");
    }).catch(() => {
      console.error("Could not record project view.");
    });
  }, [enabled, projectId]);

  return null;
}
