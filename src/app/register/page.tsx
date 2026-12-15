import { RegisterForm } from "@/components/auth/AuthForms";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export const metadata = { title: "Register", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold text-foreground">Create your StakeVault account</h1>
      <p className="mt-1 text-sm text-muted">
        New investors start with ₹10,000 virtual balance. Simulated values only.
        Not real investments.
      </p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.9fr)]">
        <Card>
          <RegisterForm />
        </Card>
        <Card className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold">Planning to submit a project?</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Create your account first, then complete the project submission wizard.
              A project is not visible to other users until it passes review and is approved.
            </p>
          </div>
          <section>
            <h3 className="font-semibold">Required project information</h3>
            <ul className="mt-2 list-inside list-disc space-y-2 text-sm text-muted">
              <li><strong className="text-foreground">Project basics:</strong> title, category, stage, project type, and support mode.</li>
              <li><strong className="text-foreground">Project story:</strong> problem, solution, target users, description, unique value, use cases, and risks.</li>
              <li><strong className="text-foreground">Team:</strong> at least one member with a name and role.</li>
              <li><strong className="text-foreground">Funding plan:</strong> goal, proposed unit value, total and minimum units, and deadline.</li>
              <li><strong className="text-foreground">Use of funds:</strong> itemized allocations that add up to 100%.</li>
              <li><strong className="text-foreground">Milestones:</strong> at least two milestones with target dates.</li>
            </ul>
          </section>
          <section className="border-t border-line pt-4">
            <h3 className="font-semibold">Review and optional details</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Faculty-guide details, cover and gallery images, video, and project links
              can be added in the wizard. Submissions go to admin review; only approved
              projects appear in Explore and the home page.
            </p>
          </section>
          <Button href="/login?next=/my-projects/new" variant="secondary" className="w-full">
            Sign in and submit a project
          </Button>
        </Card>
      </div>
    </div>
  );
}
