import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getSettingValues } from "@/lib/settings";
import { AdminSettingsForm } from "@/components/admin/AdminGovernanceForms";
import { Card } from "@/components/ui/Card";

export const metadata = { title: "Admin settings" };

export default async function AdminSettingsPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");
  const values = await getSettingValues();
  return <div className="space-y-4"><header><h1 className="text-3xl font-semibold">Settings</h1><p className="text-sm text-muted">Global product settings are stored and each field change is audited.</p></header><Card><AdminSettingsForm values={values} /></Card></div>;
}
