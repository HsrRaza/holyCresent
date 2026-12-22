"use client";
import { useRef, useState } from "react";
import { Camera, Paperclip } from "lucide-react";
import { uploadFileToR2, type UploadedFileMeta } from "@/lib/upload";

async function prepare(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type) ||
    !file.size ||
    file.size > 25 * 1024 * 1024
  )
    throw Error("Select JPEG, PNG, WebP or PDF up to 25 MB.");
  if (file.type === "application/pdf" || file.size < 300000) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.91, 0.84, 0.78]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", q),
      );
      if (blob && (blob.size <= 300000 || q === 0.78))
        return blob.size < file.size
          ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: blob.type })
          : file;
    }
    return file;
  } finally {
    bitmap.close();
  }
}

export function AttachmentPicker({
  teacher = false,
  count,
  busy,
  setBusy,
  add,
}: {
  teacher?: boolean;
  count: number;
  busy: boolean;
  setBusy: (v: boolean) => void;
  add: (f: UploadedFileMeta) => void;
}) {
  const camera = useRef<HTMLInputElement>(null),
    gallery = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  async function send(files: File[]) {
    if (!files.length || busy) return;
    if (files.length + count > 12) {
      setError("Attach up to 12 files.");
      return;
    }
    setBusy(true);
    setError("");
    setFailed([]);
    try {
      while (files[0]) {
        setProgress(0);
        const file = await prepare(files[0]);
        const meta = await uploadFileToR2(
          file,
          teacher ? "ASSIGNMENT_REF" : "SUBMISSION_FILE",
          setProgress,
        );
        add({
          ...meta,
          localPreview: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
        });
        files.shift();
      }
    } catch (e) {
      setFailed(files);
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  function select(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.currentTarget.files ?? []);
    e.currentTarget.value = "";
    void send(files);
  }
  return (
    <div className="space-y-3 text-center text-sm">
      <input
        hidden
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={select}
      />
      <input
        hidden
        ref={gallery}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={select}
      />
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-[#142B4A] px-4 py-3 text-white"
          onClick={() => camera.current?.click()}
        >
          <Camera size={17} />
          Take photo
        </button>
        <button
          type="button"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3"
          onClick={() => gallery.current?.click()}
        >
          <Paperclip size={17} />
          Choose files
        </button>
      </div>
      <p className="text-xs text-slate-600">
        {teacher ? "Reference material" : "Your answers"} · JPEG, PNG, WebP or PDF · {count}/12
      </p>
      {busy && (
        <div role="status">
          <progress max={100} value={progress} /> {progress}%
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}{" "}
          {failed.length > 0 && (
            <button type="button" className="underline" onClick={() => send([...failed])}>
              Retry upload
            </button>
          )}
        </p>
      )}
    </div>
  );
}
