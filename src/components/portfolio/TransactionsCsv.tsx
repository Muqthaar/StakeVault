"use client";

import { Button } from "@/components/ui/Button";

export type CsvTransaction = {
  date: string;
  project: string;
  units: number;
  unitPricePaise: number;
  totalPaise: number;
};

export function TransactionsCsv({ rows }: { rows: CsvTransaction[] }) {
  function download() {
    const quote = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const content = [
      ["Date", "Project", "Units (negative means sell)", "Unit value (paise)", "Total value (paise)"].map(quote).join(","),
      ...rows.map((row) => [row.date, row.project, row.units, row.unitPricePaise, row.totalPaise].map(quote).join(",")),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "stakevault-transactions.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  return <Button type="button" variant="secondary" onClick={download}>Export CSV</Button>;
}
