import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { PrintCertificate } from "@/components/portfolio/PrintCertificate";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatInr } from "@/lib/utils";

export const metadata = { title: "Backer certificate", robots: { index: false, follow: false } };

export default async function CertificatePage({ params }: { params: Promise<{ transactionId: string }> }) {
  const user = await requireUser();
  if (!user) redirect("/login");
  const { transactionId } = await params;
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: { project: { select: { id: true, title: true, slug: true, ownerId: true } }, user: { select: { id: true, name: true } } },
  });
  if (!transaction || transaction.units <= 0 || (transaction.userId !== user.id && transaction.project.ownerId !== user.id)) notFound();
  const reference = `SV-${transaction.id.slice(-10).toUpperCase()}`;
  return (
    <div className="mx-auto max-w-3xl space-y-4 print:max-w-none">
      <div className="flex justify-end print:hidden"><PrintCertificate /></div>
      <Card variant="gradient-border" className="space-y-7 p-8 text-center sm:p-14">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">StakeVault · Simulated backing</p>
        <h1 className="text-4xl font-bold">Backer Certificate</h1>
        <p className="text-muted">This certifies that</p>
        <p className="text-2xl font-semibold">{transaction.user.name}</p>
        <p className="text-muted">virtually backed the student-built project</p>
        <p className="text-3xl font-bold text-brand-gradient">{transaction.project.title}</p>
        <div className="grid gap-4 border-y border-line py-5 sm:grid-cols-3">
          <div><p className="text-xs text-muted">Units backed</p><p className="font-semibold">{transaction.units}</p></div>
          <div><p className="text-xs text-muted">Simulated value</p><p className="font-semibold">{formatInr(transaction.totalPaise)}</p></div>
          <div><p className="text-xs text-muted">Issued</p><p className="font-semibold">{transaction.createdAt.toLocaleDateString("en-IN")}</p></div>
        </div>
        <p className="text-xs text-muted">No real money, securities, or financial rights are represented. Reference: {reference}</p>
      </Card>
    </div>
  );
}
