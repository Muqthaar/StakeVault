"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  MAX_PROJECT_ALLOCATION_PERCENT,
  MAX_TIME_HOURS_PER_OFFER,
  reserveMoneyInvestment,
} from "@/lib/invest-core";
import { applyWalletChange, InsufficientWalletFundsError } from "@/lib/ledger";
import { formatInr } from "@/lib/utils";
import { getNumericSetting } from "@/lib/settings";
import { planMoneySale } from "@/lib/sell-core";

const investmentSchema = z
  .object({
    projectId: z.string().min(1, "Choose a project."),
    units: z.coerce.number().int().min(0).max(1_000_000),
    supportType: z.enum(["MONEY", "TIME"]),
    timeHours: z.coerce.number().int().min(0).max(MAX_TIME_HOURS_PER_OFFER),
  })
  .superRefine((value, context) => {
    if (value.supportType === "MONEY" && value.units < 1) {
      context.addIssue({ code: "custom", path: ["units"], message: "Enter at least 1 project unit." });
    }
    if (value.supportType === "TIME" && value.timeHours < 1) {
      context.addIssue({ code: "custom", path: ["timeHours"], message: "Offer at least 1 hour of support." });
    }
  });

const sellSchema = z.object({
  projectId: z.string().min(1).max(128),
  units: z.coerce.number().int().min(1).max(1_000_000),
});

const sellLockMs = 24 * 60 * 60 * 1000;

export type InvestState = {
  error?: string;
  success?: boolean;
  units?: number;
  totalPaise?: number;
};

export async function investAction(
  projectIdInput: unknown,
  unitsInput: unknown,
  supportTypeInput: unknown = "MONEY",
  timeHoursInput: unknown = 0,
): Promise<InvestState> {
  const parsed = investmentSchema.safeParse({
    projectId: projectIdInput,
    units: unitsInput,
    supportType: supportTypeInput,
    timeHours: timeHoursInput,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid investment request." };

  const user = await requireUser();
  if (!user) return { error: "Please log in to invest virtually." };
  if (user.role === "ADMIN" || user.role === "FACULTY") {
    return { error: "Admin and faculty accounts cannot invest." };
  }

  const { projectId, units, supportType, timeHours } = parsed.data;
  const maxAllocationPercent = await getNumericSetting("investorCapPercent");

  try {
    const result = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({ where: { id: projectId } });
      if (!project || project.status !== "APPROVED") {
        throw new Error("This project is not open for virtual investment.");
      }
      if (project.ownerId === user.id) {
        throw new Error("You cannot invest in your own project.");
      }

      if (supportType === "TIME") {
        await tx.timeOffer.create({
          data: {
            userId: user.id,
            projectId,
            hours: timeHours,
            message: `Offered ${timeHours} hours of mentorship or support to ${project.title}.`,
          },
        });

        await tx.notification.create({
          data: {
            userId: user.id,
            title: "Time contribution recorded.",
            body: `You offered ${timeHours} hours of support to ${project.title}.`,
          },
        });
        await tx.notification.create({
          data: {
            userId: project.ownerId,
            title: "New mentoring offer",
            body: `${user.name} offered ${timeHours} hours of support to ${project.title}.`,
          },
        });

        return { totalPaise: 0, units: 0 };
      }

      const wallet = await tx.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) throw new Error("Wallet not found.");
      const holding = await tx.holding.findUnique({
        where: { userId_projectId: { userId: user.id, projectId } },
      });
      const unitPricePaise = project.unitValuePaise;
      const plan = await reserveMoneyInvestment(
        {
          debitWallet: async (userId, totalPaise) => {
            try {
              await applyWalletChange(tx, {
                userId,
                type: "INVEST",
                amountPaise: -totalPaise,
                refType: "PROJECT_INVESTMENT",
                refId: projectId,
              });
              return true;
            } catch (error) {
              if (error instanceof InsufficientWalletFundsError) return false;
              throw error;
            }
          },
          reserveProjectUnits: async (id, requestedUnits, totalUnits) => {
            const updated = await tx.project.updateMany({
              where: {
                id,
                status: "APPROVED",
                soldUnits: { lte: totalUnits - requestedUnits },
              },
              data: { soldUnits: { increment: requestedUnits } },
            });
            return updated.count === 1;
          },
        },
        {
          userId: user.id,
          projectId,
          units,
          balancePaise: wallet.balancePaise,
          unitValuePaise: unitPricePaise,
          totalUnits: project.totalUnits,
          soldUnits: project.soldUnits,
          heldUnits: holding?.units ?? 0,
          maxAllocationPercent,
        },
      );

      const totalPaise = plan.totalPaise;
      if (holding) {
        const investedPaise = holding.investedPaise + totalPaise;
        const updated = await tx.holding.updateMany({
          where: {
            id: holding.id,
            units: {
              equals: holding.units,
              lte: plan.maxHoldingUnits - units,
            },
          },
          data: {
            units: { increment: units },
            investedPaise: { increment: totalPaise },
            avgPricePaise: Math.round(investedPaise / (holding.units + units)),
          },
        });
        if (updated.count !== 1) {
          throw new Error("Your project holding changed. Please retry the investment.");
        }
      } else {
        await tx.holding.create({
          data: {
            userId: user.id,
            projectId,
            units,
            investedPaise: totalPaise,
            avgPricePaise: unitPricePaise,
          },
        });
      }

      await tx.transaction.create({
        data: {
          userId: user.id,
          projectId,
          units,
          unitPricePaise,
          totalPaise,
          supportType: "MONEY",
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Investment added to your portfolio.",
          body: `You backed ${project.title} with ${units} project units.`,
        },
      });

      return { totalPaise, units };
    });

    revalidatePath("/portfolio");
    revalidatePath("/home");
    revalidatePath("/investments");
    revalidatePath(`/projects/${projectId}`);
    return { success: true, ...result };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : `Could not complete investment. Maximum allocation is ${MAX_PROJECT_ALLOCATION_PERCENT}% per project.`,
    };
  }
}

export async function sellAction(
  projectIdInput: unknown,
  unitsInput: unknown,
): Promise<InvestState> {
  const parsed = sellSchema.safeParse({ projectId: projectIdInput, units: unitsInput });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid sell request." };

  const user = await requireUser();
  if (!user) return { error: "Please log in to sell virtually." };
  if (user.role === "ADMIN" || user.role === "FACULTY") {
    return { error: "Admin and faculty accounts cannot trade." };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: parsed.data.projectId },
        select: { id: true, title: true, slug: true, status: true, unitValuePaise: true },
      });
      if (!project || project.status !== "APPROVED") {
        throw new Error("This project is not available for selling.");
      }

      const holding = await tx.holding.findUnique({
        where: { userId_projectId: { userId: user.id, projectId: project.id } },
      });
      if (!holding || holding.units < parsed.data.units) {
        throw new Error("You do not hold enough units to sell.");
      }

      const recentPurchase = await tx.transaction.findFirst({
        where: {
          userId: user.id,
          projectId: project.id,
          units: { gt: 0 },
          createdAt: { gt: new Date(Date.now() - sellLockMs) },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, createdAt: true },
      });
      const sale = planMoneySale({
        units: parsed.data.units,
        heldUnits: holding.units,
        investedPaise: holding.investedPaise,
        unitValuePaise: project.unitValuePaise,
        lastPurchaseAt: recentPurchase?.createdAt,
      });
      const { totalPaise, basisPaise } = sale;
      const changedHolding = await tx.holding.updateMany({
        where: {
          id: holding.id,
          units: { gte: parsed.data.units },
          investedPaise: { gte: basisPaise },
        },
        data: {
          units: { decrement: parsed.data.units },
          investedPaise: { decrement: basisPaise },
        },
      });
      if (changedHolding.count !== 1) throw new Error("Your holding changed. Refresh and try again.");

      const changedProject = await tx.project.updateMany({
        where: { id: project.id, soldUnits: { gte: parsed.data.units } },
        data: { soldUnits: { decrement: parsed.data.units } },
      });
      if (changedProject.count !== 1) throw new Error("Project availability changed. Refresh and try again.");

      await applyWalletChange(tx, {
        userId: user.id,
        type: "SELL",
        amountPaise: totalPaise,
        refType: "PROJECT_SELL",
        refId: project.id,
      });
      await tx.transaction.create({
        data: {
          userId: user.id,
          projectId: project.id,
          units: -parsed.data.units,
          unitPricePaise: project.unitValuePaise,
          totalPaise: -totalPaise,
          supportType: "MONEY",
          note: "Virtual sale",
        },
      });
      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Virtual sale completed",
          body: `Sold ${parsed.data.units} units of ${project.title} for ${formatInr(totalPaise)} simulated value.`,
        },
      });
      return { totalPaise, units: parsed.data.units, slug: project.slug };
    });

    revalidatePath("/portfolio");
    revalidatePath("/investments");
    revalidatePath(`/projects/${result.slug}`);
    return { success: true, totalPaise: result.totalPaise, units: -result.units };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not complete the virtual sale." };
  }
}
