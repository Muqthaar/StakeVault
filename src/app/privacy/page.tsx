import { Card } from "@/components/ui/Card";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <Card className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold">Privacy</h1>
      <p className="text-sm leading-6 text-muted">
        StakeVault stores the name, email, and hashed password you provide, plus
        virtual wallet activity for this academic prototype. Do not enter real
        payment, Aadhaar, PAN, or banking details. This local demo is not a
        production privacy policy.
      </p>
    </Card>
  );
}
