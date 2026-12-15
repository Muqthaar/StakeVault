"use client";

import { useState } from "react";
import { X } from "lucide-react";
import Image from "next/image";
import { z } from "zod";

const resultSchema = z.object({
  fileId: z.string().min(1),
  url: z.string().startsWith("/api/files/"),
});

export function ProjectFilePicker({
  label,
  kind,
  accept,
  fileIds,
  onChange,
  multiple = false,
}: {
  label: string;
  kind: "cover" | "gallery" | "demo-video" | "document" | "id-proof" | "faculty-letter";
  accept: string;
  fileIds: string[];
  onChange: (fileIds: string[]) => void;
  multiple?: boolean;
}) {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function upload(file: File) {
    return new Promise<string>((resolve, reject) => {
      const body = new FormData();
      body.set("kind", kind);
      body.set("file", file);
      const request = new XMLHttpRequest();
      request.open("POST", "/api/uploads");
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          setProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      request.onerror = () => reject(new Error("Network error while uploading file."));
      request.onload = () => {
        let payload: unknown;
        try {
          payload = JSON.parse(request.responseText) as unknown;
        } catch {
          reject(new Error("The upload server returned an invalid response."));
          return;
        }
        const result = resultSchema.safeParse(payload);
        if (request.status < 200 || request.status >= 300 || !result.success) {
          const message = z.object({ error: z.string() }).safeParse(payload);
          reject(new Error(message.success ? message.data.error : "The file could not be uploaded."));
          return;
        }
        resolve(result.data.fileId);
      };
      request.send(body);
    });
  }

  async function onSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    setError("");
    setProgress(0);
    setUploading(true);
    const completed: string[] = [];
    try {
      for (const file of files) completed.push(await upload(file));
      onChange(multiple ? [...fileIds, ...completed] : completed.slice(0, 1));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The file could not be uploaded.");
    } finally {
      setUploading(false);
      setProgress(0);
    }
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
          onChange={onSelect}
          className="mt-2 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-surface-raised file:px-3 file:py-2 file:font-medium file:text-foreground disabled:opacity-60"
        />
      </label>
      {uploading ? (
        <div className="space-y-1">
          <div
            className="h-2 overflow-hidden rounded-full bg-surface-raised"
            role="progressbar"
            aria-label={`Uploading ${label}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="h-full bg-brand-gradient transition-[width] duration-200" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-xs text-muted">{progress}% uploaded</p>
        </div>
      ) : null}
      {fileIds.map((fileId) => (
        <div key={fileId} className="flex items-center gap-3 rounded-xl border border-line bg-surface-raised p-2">
          {kind === "cover" || kind === "gallery" ? (
            <Image src={`/api/files/${fileId}`} alt="" width={64} height={48} className="h-12 w-16 rounded-lg object-cover" />
          ) : null}
          {kind === "demo-video" ? <video src={`/api/files/${fileId}`} className="h-12 w-20 rounded-lg" /> : null}
          <span className="min-w-0 flex-1 truncate text-xs text-muted">{fileId}</span>
          <button
            type="button"
            onClick={() => onChange(fileIds.filter((id) => id !== fileId))}
            className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-surface hover:text-foreground"
            aria-label={`Remove ${label}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
      {error ? <p role="alert" className="text-xs font-medium text-danger">{error}</p> : null}
    </div>
  );
}
