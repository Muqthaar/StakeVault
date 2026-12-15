import { Card } from "@/components/ui/Card";

export const metadata = { title: "About" };

const makers = [
  {
    name: "Aarav Reddy",
    email: "aarav@stakevault.ai",
    phone: "+91 98765 43210",
  },
  {
    name: "Meera Shah",
    email: "meera@stakevault.ai",
    phone: "+91 99887 66554",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card className="space-y-4 rounded-3xl border border-line bg-white shadow-sm">
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-foreground">About StakeVault</h1>
        <p className="text-sm leading-7 text-muted">
          StakeVault is an academic virtual investment simulation for student
          projects. Discover ideas, read structured details, back projects with
          virtual balance, and track simulated performance. It is not a bank, a
          broker, or a real-money marketplace.
        </p>
      </Card>

      <Card className="rounded-3xl border border-line bg-white shadow-sm">
        <h2 className="text-xl font-semibold tracking-[-0.03em] text-foreground">Platform makers</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {makers.map((maker) => (
            <div key={maker.email} className="rounded-2xl border border-line bg-slate-50 p-4">
              <p className="text-lg font-medium text-foreground">{maker.name}</p>
              <p className="mt-2 text-sm text-muted">Email: {maker.email}</p>
              <p className="text-sm text-muted">Phone: {maker.phone}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
