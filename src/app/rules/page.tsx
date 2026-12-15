import { Card } from "@/components/ui/Card";

export const metadata = { title: "Rules" };

export default function RulesPage() {
  return (
    <Card className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold">Rules</h1>
      <ul className="list-disc space-y-2 pl-5 text-sm text-muted">
        <li>Every new investor starts with ₹10,000 virtual balance.</li>
        <li>Investment amount equals project units × current unit value.</li>
        <li>You cannot invest more than your virtual balance.</li>
        <li>Only admins approve projects and change simulated valuations.</li>
        <li>Simulated values only. Not real investments.</li>
      </ul>
    </Card>
  );
}
