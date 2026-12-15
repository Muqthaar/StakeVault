import { Prisma } from "@prisma/client";
import { z } from "zod";
import { LEDGER_ENTRY_TYPES } from "@/lib/constants";

const walletChangeSchema = z.object({
  userId: z.string().min(1),
  type: z.enum(LEDGER_ENTRY_TYPES),
  amountPaise: z.number().int().refine((amount) => amount !== 0),
  refType: z.string().max(80).optional(),
  refId: z.string().max(160).optional(),
});

export class InsufficientWalletFundsError extends Error {
  constructor() {
    super("You do not have enough virtual balance for this transaction.");
    this.name = "InsufficientWalletFundsError";
  }
}

export class WalletBalanceConflictError extends Error {
  constructor() {
    super("The wallet changed during this transaction. Please retry.");
    this.name = "WalletBalanceConflictError";
  }
}

export async function applyWalletChange(
  tx: Prisma.TransactionClient,
  input: unknown,
): Promise<number> {
  const parsed = walletChangeSchema.safeParse(input);
  if (!parsed.success) throw new Error("Invalid wallet ledger entry.");
  const { userId, type, amountPaise, refType, refId } = parsed.data;
  const wallet = await tx.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("Wallet not found.");

  if (amountPaise < 0 && wallet.balancePaise < Math.abs(amountPaise)) {
    throw new InsufficientWalletFundsError();
  }
  const balanceAfterPaise = wallet.balancePaise + amountPaise;
  if (balanceAfterPaise < 0 || !Number.isSafeInteger(balanceAfterPaise)) {
    throw new InsufficientWalletFundsError();
  }

  const updated = await tx.wallet.updateMany({
    where: {
      userId,
      balancePaise: {
        equals: wallet.balancePaise,
        ...(amountPaise < 0 ? { gte: Math.abs(amountPaise) } : {}),
      },
    },
    data:
      amountPaise < 0
        ? { balancePaise: { decrement: Math.abs(amountPaise) } }
        : { balancePaise: { increment: amountPaise } },
  });
  if (updated.count !== 1) throw new WalletBalanceConflictError();

  await tx.ledgerEntry.create({
    data: { userId, type, amountPaise, balanceAfterPaise, refType, refId },
  });
  return balanceAfterPaise;
}