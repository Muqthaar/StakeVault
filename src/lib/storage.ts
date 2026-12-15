import { access, mkdir, unlink, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import { env } from "@/lib/env";

export interface FileStorage {
  put(storageKey: string, data: Uint8Array): Promise<void>;
  getStream(storageKey: string): Promise<ReadableStream<Uint8Array> | null>;
  delete(storageKey: string): Promise<void>;
}

const STORAGE_ROOT = path.resolve(process.cwd(), "storage");
const storageKeyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function resolveStoragePath(storageKey: string) {
  if (!storageKeyPattern.test(storageKey)) throw new Error("Invalid storage key.");
  const filePath = path.resolve(STORAGE_ROOT, storageKey);
  if (!filePath.startsWith(`${STORAGE_ROOT}${path.sep}`)) throw new Error("Invalid storage key.");
  return filePath;
}

export class LocalDiskStorage implements FileStorage {
  async put(storageKey: string, data: Uint8Array) {
    const filePath = resolveStoragePath(storageKey);
    await mkdir(STORAGE_ROOT, { recursive: true });
    await writeFile(filePath, data, { flag: "wx" });
  }

  async getStream(storageKey: string) {
    const filePath = resolveStoragePath(storageKey);
    try {
      await access(filePath);
    } catch {
      return null;
    }
    return Readable.toWeb(createReadStream(filePath)) as ReadableStream<Uint8Array>;
  }

  async delete(storageKey: string) {
    const filePath = resolveStoragePath(storageKey);
    try {
      await unlink(filePath);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
    }
  }
}

export class SupabaseStorage implements FileStorage {
  private readonly endpoint: string;
  private readonly apiKey: string;

  constructor(url: string, serviceRoleKey: string, private readonly bucket: string) {
    this.endpoint = `${url.replace(/\/+$/, "")}/storage/v1/object`;
    this.apiKey = serviceRoleKey;
  }

  private get headers(): Record<string, string> {
    return {
      apikey: this.apiKey,
      Authorization: `Bearer ${this.apiKey}`,
    };
  }

  async put(storageKey: string, data: Uint8Array) {
    if (!storageKeyPattern.test(storageKey)) throw new Error("Invalid storage key.");
    const response = await fetch(`${this.endpoint}/${encodeURIComponent(this.bucket)}/${storageKey}`, {
      method: "POST",
      headers: { ...this.headers, "Content-Type": "application/octet-stream", "x-upsert": "false" },
      body: Buffer.from(data),
    });
    if (!response.ok) throw new Error(`Supabase storage upload failed (${response.status}).`);
  }

  async getStream(storageKey: string) {
    if (!storageKeyPattern.test(storageKey)) throw new Error("Invalid storage key.");
    const response = await fetch(`${this.endpoint}/authenticated/${encodeURIComponent(this.bucket)}/${storageKey}`, {
      headers: this.headers,
      cache: "no-store",
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Supabase storage download failed (${response.status}).`);
    return response.body;
  }

  async delete(storageKey: string) {
    if (!storageKeyPattern.test(storageKey)) throw new Error("Invalid storage key.");
    const response = await fetch(`${this.endpoint}/${encodeURIComponent(this.bucket)}`, {
      method: "DELETE",
      headers: { ...this.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: [storageKey] }),
    });
    if (!response.ok) throw new Error(`Supabase storage deletion failed (${response.status}).`);
  }
}

function createStorage(): FileStorage {
  if (env.STORAGE_BACKEND !== "supabase") return new LocalDiskStorage();
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET } = env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SUPABASE_STORAGE_BUCKET) {
    throw new Error("Supabase storage is missing required configuration.");
  }
  return new SupabaseStorage(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET);
}

export const storage = createStorage();