import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(?:ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

describe("append-only financial and audit records", () => {
  it("contains no application calls that update or delete audit or ledger rows", () => {
    // AuditLog and LedgerEntry are append-only; all edits must be represented by new records.
    const forbiddenMutation = /\b(?:prisma|tx)\.(?:auditLog|ledgerEntry)\.(?:update|updateMany|delete|deleteMany)\s*\(/;
    const violations = sourceFiles(sourceRoot)
      .filter((file) => forbiddenMutation.test(readFileSync(file, "utf8")))
      .map((file) => relative(sourceRoot, file));
    expect(violations).toEqual([]);
  });
});
