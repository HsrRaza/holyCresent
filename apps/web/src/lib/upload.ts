import { apiFetch } from "@/lib/api";

export interface UploadedFileMeta {
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  fileSize: number;
  objectKey: string;
}

export async function uploadFileToR2(
  file: File,
  purpose: "ASSIGNMENT_REF" | "SUBMISSION_FILE"
): Promise<UploadedFileMeta> {
  const presign = await apiFetch<{
    uploadUrl: string;
    objectKey: string;
  }>("/files/presign-upload", {
    method: "POST",
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type,
      fileSize: file.size,
      purpose,
    }),
  });

  const putRes = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
    },
    body: file,
  });

  if (!putRes.ok) {
    throw new Error(`Upload failed for ${file.name} (${putRes.status})`);
  }

  return {
    fileName: file.name,
    mimeType: file.type as UploadedFileMeta["mimeType"],
    fileSize: file.size,
    objectKey: presign.objectKey,
  };
}

export async function getSignedDownloadUrl(objectKey: string): Promise<string> {
  const res = await apiFetch<{ downloadUrl: string }>(
    `/files/download-url?key=${encodeURIComponent(objectKey)}`
  );
  return res.downloadUrl;
}
