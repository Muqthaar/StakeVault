"use client";

import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipValueType } from "recharts";
import { formatInr } from "@/lib/utils";
import { useReducedMotion } from "motion/react";

export function ValueLineChart({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  const reduceMotion = useReducedMotion();
  const chart = data.map((d) => ({ ...d, rupees: d.value / 100 }));
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chart} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 12, fill: "var(--muted)" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `₹${v}`}
          />
          <Tooltip
            formatter={(value: TooltipValueType | undefined) =>
              formatInr(Number(value ?? 0) * 100)
            }
            contentStyle={{ borderRadius: 12, borderColor: "var(--line)", backgroundColor: "var(--surface)", color: "var(--foreground)" }}
          />
          <Line
            type="monotone"
            dataKey="rupees"
            stroke="var(--primary)"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={!reduceMotion}
            animationDuration={450}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CountLineChart({ data }: { data: { label: string; value: number }[] }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ borderRadius: 12, borderColor: "var(--line)", backgroundColor: "var(--surface)", color: "var(--foreground)" }} />
          <Line type="monotone" dataKey="value" name="Signups" stroke="var(--primary)" strokeWidth={2.5} dot={false} isAnimationActive={!reduceMotion} animationDuration={450} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

const COLORS = ["#6366F1", "#8B5CF6", "#14B8A6", "#10B981", "#F59E0B", "#F43F5E"];

export function AllocationChart({
  data,
}: {
  data: { name: string; value: number }[];
}) {
  const reduceMotion = useReducedMotion();
  if (!data.length) {
    return <p className="text-sm text-muted">No holdings yet.</p>;
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={48}
            outerRadius={80}
            isAnimationActive={!reduceMotion}
            animationDuration={450}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: TooltipValueType | undefined) =>
              formatInr(Number(value ?? 0))
            }
            contentStyle={{ borderRadius: 12, borderColor: "var(--line)", backgroundColor: "var(--surface)", color: "var(--foreground)" }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
