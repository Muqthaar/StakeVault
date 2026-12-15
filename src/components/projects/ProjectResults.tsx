"use client";

import { useMemo, useRef, useState } from "react";
import { ProjectCard, type ProjectCardData } from "@/components/projects/ProjectCard";
import { formatInr } from "@/lib/utils";
import { Stagger, StaggerItem } from "@/components/motion";

type ExploreProject = ProjectCardData & {
  fundingGoalPaise: number;
  riskNotes: string;
  teamSize: number;
  milestonesDone: number;
  milestoneCount: number;
};

export function ProjectResults({ projects }: { projects: ExploreProject[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMessage, setSelectionMessage] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selectedProjects = useMemo(
    () => selectedIds.flatMap((id) => {
      const project = projects.find((item) => item.id === id);
      return project ? [project] : [];
    }),
    [projects, selectedIds],
  );
  const bestHealth = Math.max(...selectedProjects.map((project) => project.healthScore ?? project.score), -1);
  const bestUnitPrice = Math.min(...selectedProjects.map((project) => project.unitValuePaise), Infinity);
  const metrics: Array<{ label: string; valueFor: (project: ExploreProject) => string }> = [
    { label: "Funding goal", valueFor: (project) => formatInr(project.fundingGoalPaise) },
    { label: "Raised", valueFor: (project) => formatInr(project.soldUnits * project.unitValuePaise) },
    { label: "Unit price", valueFor: (project) => formatInr(project.unitValuePaise) },
    { label: "Health score", valueFor: (project) => `${project.healthScore ?? project.score}/100` },
    { label: "Stage", valueFor: (project) => project.stage },
    { label: "Team size", valueFor: (project) => String(project.teamSize) },
    { label: "Milestones done", valueFor: (project) => `${project.milestonesDone}/${project.milestoneCount}` },
    { label: "Risk notes", valueFor: (project) => project.riskNotes || "Not provided" },
  ];

  function toggleProject(id: string) {
    setSelectionMessage("");
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((selectedId) => selectedId !== id));
      return;
    }
    if (selectedIds.length >= 3) {
      setSelectionMessage("Compare up to three projects at a time.");
      return;
    }
    setSelectedIds([...selectedIds, id]);
  }

  return (
    <>
      <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <StaggerItem key={project.id}>
            <ProjectCard
              project={project}
              compareSelected={selectedIds.includes(project.id)}
              onCompareToggle={() => toggleProject(project.id)}
            />
          </StaggerItem>
        ))}
      </Stagger>
      {selectedIds.length > 0 ? (
        <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3 shadow-xl">
          <p className="text-sm text-foreground" aria-live="polite">
            {selectionMessage || `${selectedIds.length} of 3 projects selected`}
          </p>
          <button
            type="button"
            disabled={selectedProjects.length < 2}
            onClick={() => dialogRef.current?.showModal()}
            className="min-h-11 rounded-xl button-primary-gradient px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Compare
          </button>
        </div>
      ) : null}
      <dialog
        ref={dialogRef}
        aria-labelledby="compare-projects-title"
        className="m-auto max-h-[85vh] w-[min(96vw,70rem)] rounded-2xl border border-line bg-surface p-0 text-foreground shadow-2xl backdrop:bg-slate-950/60"
      >
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 id="compare-projects-title" className="text-xl font-semibold">Compare projects</h2>
          <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-11 rounded-lg px-3 py-2 text-sm hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            Close
          </button>
        </div>
        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className="p-3">Metric</th>
                {selectedProjects.map((project) => (
                  <th scope="col" key={project.id} className="min-w-40 p-3 align-top">
                    <a className="font-semibold hover:underline" href={`/projects/${project.slug}`}>{project.title}</a>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metrics.map(({ label, valueFor }, index) => (
                <tr key={label} className="border-t border-line">
                  <th scope="row" className="p-3 font-medium">{label}</th>
                  {selectedProjects.map((project) => {
                    const score = project.healthScore ?? project.score;
                    const lowestUnitPrice = project.unitValuePaise === bestUnitPrice;
                    const highestHealth = score === bestHealth;
                    const isHighlightedValue = index === 2 && lowestUnitPrice;
                    const isHighlightedHealth = index === 3 && highestHealth;
                    return (
                      <td
                        key={project.id}
                        className={`p-3 ${isHighlightedValue || isHighlightedHealth ? "bg-emerald-500/10 font-semibold text-success" : ""}`}
                      >
                        {valueFor(project)}
                        {isHighlightedValue ? " · lowest unit price" : ""}
                        {isHighlightedHealth ? " · highest score" : ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>
    </>
  );
}
