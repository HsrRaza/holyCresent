import { apiFetch } from "@/lib/api";

export interface UploadedFileMeta {
  localPreview?: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  fileSize: number;
  objectKey: string;
}

export async function uploadFileToR2(
  file: File,
  purpose: "ASSIGNMENT_REF" | "SUBMISSION_FILE",
  progress: (n: number) => void,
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

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", presign.uploadUrl);
    xhr.timeout = 120000;
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("If-None-Match", "*");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((100 * e.loaded) / e.total));
    };
    const fail = () => reject(Error("Upload failed. Check your connection."));
    xhr.onerror = xhr.ontimeout = fail;
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : fail());
    xhr.send(file);
  });

  return {
    fileName: file.name,
    mimeType: file.type as UploadedFileMeta["mimeType"],
    fileSize: file.size,
    objectKey: presign.objectKey,
  };
}

export async function getSignedDownloadUrl(objectKey: string): Promise<string> {
  const res = await apiFetch<{ downloadUrl: string }>(
    `/files/download-url?key=${encodeURIComponent(objectKey)}`,
  );
  return res.downloadUrl;
}
