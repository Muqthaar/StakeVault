"use client";

import { useCallback, useEffect, useState } from "react";
import { CATEGORIES, PROJECT_TYPES, STAGES } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";

export function ProjectFilters({ categories = CATEGORIES }: { categories?: readonly string[] }) {
  const params = useSearchParams();
  return <ProjectFiltersForm key={params.toString()} categories={categories} />;
}

function ProjectFiltersForm({ categories }: { categories: readonly string[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [maxFunding, setMaxFunding] = useState(params.get("maxFunding") ?? "1000000");

  const update = useCallback((key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const search = next.toString();
    router.replace(`/projects${search ? `?${search}` : ""}`, { scroll: false });
  }, [params, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => update("q", query), 350);
    return () => window.clearTimeout(timer);
  }, [query, update]);

  return (
    <div className="sticky top-[4.5rem] z-20 space-y-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-sm backdrop-blur-xl">
      <div className="flex gap-2 overflow-x-auto" aria-label="Project discovery tabs">
        {[
          ["trending", "Trending"],
          ["new", "New"],
          ["closing", "Closing soon"],
          ["funded", "Most funded"],
          ["rated", "Top rated"],
          ["mentors", "Mentors wanted"],
        ].map(([value, label]) => (
          <button key={value} type="button" onClick={() => update("tab", value)} aria-pressed={(params.get("tab") ?? "trending") === value} className={`min-h-11 shrink-0 rounded-full px-3 py-2 text-sm font-medium ${((params.get("tab") ?? "trending") === value) ? "button-primary-gradient text-white" : "bg-surface-raised text-muted hover:text-foreground"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-5">
        <label className="text-sm font-medium md:col-span-2">
          Search
          <input value={query} placeholder="Search projects" className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-foreground" onChange={(event) => setQuery(event.currentTarget.value)} />
        </label>
        <label className="text-sm font-medium">Category
          <select className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-foreground" value={params.get("category") ?? ""} onChange={(event) => update("category", event.currentTarget.value)}>
            <option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Stage
          <select className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-foreground" value={params.get("stage") ?? ""} onChange={(event) => update("stage", event.currentTarget.value)}>
            <option value="">All stages</option>{STAGES.map((stage) => <option key={stage}>{stage}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Type
          <select className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-foreground" value={params.get("type") ?? ""} onChange={(event) => update("type", event.currentTarget.value)}>
            <option value="">All types</option>{PROJECT_TYPES.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Risk profile
          <select className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-foreground" value={params.get("risk") ?? ""} onChange={(event) => update("risk", event.currentTarget.value)}>
            <option value="">Any risk</option><option value="lower">Lower (score 75+)</option><option value="moderate">Moderate (50–74)</option><option value="higher">Higher (below 50)</option>
          </select>
        </label>
        <label className="text-sm font-medium md:col-span-2">
          Maximum funding goal: ₹{Number(maxFunding).toLocaleString("en-IN")}
          <input aria-label="Maximum project funding goal in rupees" type="range" min="10000" max="10000000" step="10000" value={maxFunding} onChange={(event) => { setMaxFunding(event.currentTarget.value); update("maxFunding", event.currentTarget.value); }} className="mt-2 w-full accent-primary" />
        </label>
        <label className="text-sm font-medium">Sort
          <select className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-foreground" value={params.get("sort") ?? ""} onChange={(event) => update("sort", event.currentTarget.value)}>
            <option value="">Recommended</option><option value="new">Newest</option><option value="funded">Most funded</option><option value="rated">Health score</option><option value="closing">Deadline</option>
          </select>
        </label>
      </div>
    </div>
  );
}
