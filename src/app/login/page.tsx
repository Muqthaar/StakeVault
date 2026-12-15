import { LoginForm } from "@/components/auth/AuthForms";
import { Card } from "@/components/ui/Card";

export const metadata = { title: "Login", robots: { index: false, follow: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold text-foreground">Welcome back</h1>
      <p className="mt-1 text-sm text-muted">
        Log in to manage your virtual wallet and project units.
      </p>
      <Card className="mt-6">
        <LoginForm next={next} />
      </Card>
      <p className="mt-4 text-xs text-muted">
        Demo: nina.v@example.com / demo1234 · ivan.p@example.net / demo1234
      </p>
    </div>
  );
}
