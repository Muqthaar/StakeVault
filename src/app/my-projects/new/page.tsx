import { redirect } from "next/navigation";
import { ProjectWizard } from "@/components/owner/ProjectWizard";
import { Card } from "@/components/ui/Card";
import { requireUser } from "@/lib/auth";
import { getSettingValues } from "@/lib/settings";

export const metadata = { title: "Create project" };

export default async function NewProjectPage() {
  const user = await requireUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) {
    return (
      <Card>
        <h1 className="text-xl font-semibold">Verify your email before submitting</h1>
        <p className="mt-2 text-sm text-muted">
          Project submissions are available to verified members.
        </p>
      </Card>
    );
  }

  const settings = await getSettingValues();
  return <ProjectWizard categories={settings.categories.split(/\r?\n/).filter(Boolean)} />;
}
