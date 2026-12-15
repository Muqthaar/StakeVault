import { Card } from "@/components/ui/Card";
import { ContactDetails } from "@/components/layout/ContactDetails";

export const metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <Card className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold">Contact</h1>
      <p className="text-sm leading-6 text-muted">
        For questions about the StakeVault academic prototype, contact the team
        below. StakeVault does not offer financial advice.
      </p>
      <div className="border-t border-line pt-4">
        <ContactDetails />
      </div>
    </Card>
  );
}
