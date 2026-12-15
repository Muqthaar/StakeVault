import { Card } from "@/components/ui/Card";
import { VerifyEmailForm } from "@/components/auth/AuthForms";

export const metadata = { title: "Verify email", robots: { index: false, follow: false } };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold text-foreground">Verify your email</h1>
      <p className="mt-1 text-sm text-muted">
        Email verification is required before investing or submitting a project.
      </p>
      <Card className="mt-6">
        <VerifyEmailForm token={value} />
      </Card>
    </div>
  );
}