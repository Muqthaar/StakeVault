"use client";

import { useState, type ChangeEvent } from "react";
import { X } from "lucide-react";
import { z } from "zod";

const uploadResultSchema = z.object({ fileId: z.string().min(1), url: z.string().startsWith("/api/files/") });

export function FileUploadField({
  name,
  label,
  kind,
  accept,
  multiple = false,
  maxFiles = 8,
}: {
  name: string;
  label: string;
  kind: "cover" | "gallery" | "demo-video" | "document" | "id-proof" | "faculty-letter";
  accept: string;
  multiple?: boolean;
  maxFiles?: number;
}) {
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function uploadFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!selected.length) return;
    const remaining = multiple ? maxFiles - fileIds.length : 1;
    if (selected.length > remaining) {
      setError(`Upload no more than ${maxFiles} files in this field.`);
      return;
    }

    setError(null);
    setUploading(true);
    const uploaded: string[] = [];
    try {
      for (const file of selected) {
        const body = new FormData();
        body.set("kind", kind);
        body.set("file", file);
        const response = await fetch("/api/uploads", { method: "POST", body });
        const payload: unknown = await response.json().catch(() => null);
        const parsed = uploadResultSchema.safeParse(payload);
        if (!response.ok || !parsed.success) {
          const errorPayload = z.object({ error: z.string() }).safeParse(payload);
          throw new Error(errorPayload.success ? errorPayload.data.error : "The file could not be uploaded.");
        }
        uploaded.push(parsed.data.fileId);
      }
      setFileIds((current) => multiple ? [...current, ...uploaded] : uploaded);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The file could not be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  function removeFile(fileId: string) {
    setFileIds((current) => current.filter((id) => id !== fileId));
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-foreground">
        {label}
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={uploading || (!multiple && fileIds.length > 0)}
          onChange={uploadFiles}
          aria-describedby={error ? `${name}-upload-error` : `${name}-upload-help`}
          className="mt-2 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-surface-raised file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground disabled:opacity-60"
        />
      </label>
      <p id={`${name}-upload-help`} className="text-xs text-muted">
        {uploading ? "Uploading securely…" : fileIds.length ? `${fileIds.length} file${fileIds.length === 1 ? "" : "s"} uploaded` : "Choose a file to upload securely."}
      </p>
      {fileIds.map((fileId) => (
        <div key={fileId} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-raised px-3 py-2 text-xs text-muted">
          <span>File ready</span>
          <button type="button" onClick={() => removeFile(fileId)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-surface hover:text-foreground" aria-label="Remove uploaded file">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <input type="hidden" name={name} value={fileId} />
        </div>
      ))}
      {error ? <p id={`${name}-upload-error`} role="alert" className="text-xs font-medium text-danger">{error}</p> : null}
    </div>
  );
}