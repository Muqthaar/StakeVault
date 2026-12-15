"use client";

import dynamic from "next/dynamic";

const ChartLoading = () => (
  <div className="h-56 animate-pulse rounded-xl bg-surface-raised" aria-label="Loading chart" role="status" />
);

export const ValueLineChart = dynamic(
  () => import("./Charts").then((module) => module.ValueLineChart),
  { loading: ChartLoading },
);

export const CountLineChart = dynamic(
  () => import("./Charts").then((module) => module.CountLineChart),
  { loading: ChartLoading },
);

export const AllocationChart = dynamic(
  () => import("./Charts").then((module) => module.AllocationChart),
  { loading: ChartLoading },
);
