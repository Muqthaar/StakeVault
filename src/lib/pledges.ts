import { prisma } from "@/lib/prisma";
import { applyWalletChange, InsufficientWalletFundsError } from "@/lib/ledger";
import { reserveMoneyInvestment } from "@/lib/invest-core";
import { getNumericSetting } from "@/lib/settings";

export async function executeDuePledges(userId?: string) {
  const now = new Date();
  const maxAllocationPercent = await getNumericSetting("investorCapPercent");
  const due = await prisma.recurringPledge.findMany({
    where: { active: true, nextRunAt: { lte: now }, ...(userId ? { userId } : {}) },
    orderBy: { nextRunAt: "asc" },
    take: 100,
    select: { id: true, userId: true, projectId: true, unitsPerRun: true, intervalDays: true, nextRunAt: true },
  });
  const outcomes: Array<{ id: string; success: boolean }> = [];

  for (const pledge of due) {
    try {
      const executed = await prisma.$transaction(async (tx) => {
        const current = await tx.recurringPledge.findUnique({
          where: { id: pledge.id },
          include: {
            project: true,
            user: { select: { role: true, emailVerifiedAt: true, isActive: true } },
          },
        });
        if (!current || !current.active || current.nextRunAt > now) return false;
        const claimed = await tx.recurringPledge.updateMany({
          where: { id: current.id, active: true, nextRunAt: current.nextRunAt },
          data: { nextRunAt: new Date(now.getTime() + current.intervalDays * 86_400_000) },
        });
        if (claimed.count !== 1) return false;
        if (!current.user.isActive || !current.user.emailVerifiedAt) {
          throw new Error("The pledge owner must be active and email verified.");
        }
        if (current.user.role === "ADMIN" || current.user.role === "FACULTY") {
          throw new Error("Admin and faculty accounts cannot invest.");
        }
        const project = current.project;
        if (project.status !== "APPROVED") throw new Error("Project is not open for backing.");
        if (project.ownerId === pledge.userId) throw new Error("You cannot pledge to your own project.");
        const wallet = await tx.wallet.findUnique({ where: { userId: pledge.userId } });
        const holding = await tx.holding.findUnique({
          where: { userId_projectId: { userId: pledge.userId, projectId: pledge.projectId } },
        });
        if (!wallet) throw new Error("Wallet is unavailable.");
        const totalPaise = pledge.unitsPerRun * project.unitValuePaise;
        const plan = await reserveMoneyInvestment({
          debitWallet: async (accountId, amount) => {
            try {
              await applyWalletChange(tx, { userId: accountId, type: "INVEST", amountPaise: -amount, refType: "RECURRING_PLEDGE", refId: pledge.id });
              return true;
            } catch (error) {
              if (error instanceof InsufficientWalletFundsError) return false;
              throw error;
            }
          },
          reserveProjectUnits: async (projectId, units, totalUnits) => {
            const changed = await tx.project.updateMany({
              where: { id: projectId, status: "APPROVED", soldUnits: { lte: totalUnits - units } },
              data: { soldUnits: { increment: units } },
            });
            return changed.count === 1;
          },
        }, {
          userId: pledge.userId,
          projectId: pledge.projectId,
          units: pledge.unitsPerRun,
          balancePaise: wallet.balancePaise,
          unitValuePaise: project.unitValuePaise,
          totalUnits: project.totalUnits,
          soldUnits: project.soldUnits,
          heldUnits: holding?.units ?? 0,
          maxAllocationPercent,
        });
        if (!Number.isSafeInteger(totalPaise) || totalPaise !== plan.totalPaise) throw new Error("Pledge amount is invalid.");

        if (holding) {
          const newUnits = holding.units + pledge.unitsPerRun;
          const newInvested = holding.investedPaise + plan.totalPaise;
          const changed = await tx.holding.updateMany({
            where: { id: holding.id, units: holding.units },
            data: {
              units: { increment: pledge.unitsPerRun },
              investedPaise: { increment: plan.totalPaise },
              avgPricePaise: Math.round(newInvested / newUnits),
            },
          });
          if (changed.count !== 1) throw new Error("Holding changed while the pledge was being executed.");
        } else {
          await tx.holding.create({
            data: {
              userId: pledge.userId,
              projectId: pledge.projectId,
              units: pledge.unitsPerRun,
              investedPaise: plan.totalPaise,
              avgPricePaise: project.unitValuePaise,
            },
          });
        }
        await tx.transaction.create({
          data: {
            userId: pledge.userId,
            projectId: pledge.projectId,
            units: pledge.unitsPerRun,
            unitPricePaise: project.unitValuePaise,
            totalPaise: plan.totalPaise,
            supportType: "MONEY",
            note: "Recurring virtual pledge",
          },
        });
        await tx.notification.create({
          data: {
            userId: pledge.userId,
            title: "Recurring pledge executed",
            body: `${pledge.unitsPerRun} units were virtually added to ${project.title}.`,
          },
        });
        return true;
      });
      outcomes.push({ id: pledge.id, success: executed });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "The pledge could not be executed.";
      try {
        const skipped = await prisma.recurringPledge.updateMany({
          where: { id: pledge.id, active: true, nextRunAt: { lte: now } },
          data: { nextRunAt: new Date(now.getTime() + pledge.intervalDays * 86_400_000) },
        });
        if (skipped.count) {
          await prisma.notification.create({
            data: {
              userId: pledge.userId,
              title: "Recurring pledge skipped",
              body: `Your scheduled pledge could not run: ${reason} It will be retried at the next interval.`,
            },
          });
          outcomes.push({ id: pledge.id, success: false });
        }
      } catch {
        console.error("Could not record a skipped recurring pledge.");
      }
    }
  }
  return outcomes;
}
