import crypto from "node:crypto";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env";
import { AppError, badRequest } from "../lib/errors";

export function isR2Configured(): boolean {
  return Boolean(
    env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME
  );
}

function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new AppError(
      503,
      "Cloudflare R2 storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME in environment variables.",
      "R2_NOT_CONFIGURED"
    );
  }

  const endpoint =
    env.R2_ENDPOINT ||
    `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;

  return new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
}

export function getMaxUploadBytes(): number {
  return Math.floor(env.MAX_UPLOAD_FILE_SIZE_MB * 1024 * 1024);
}

export function validateMagicBytes(
  header: Buffer,
  declaredMime: string
): boolean {
  if (header.length < 4) return false;
  switch (declaredMime) {
    case "image/jpeg":
      return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    case "image/png":
      return (
        header[0] === 0x89 &&
        header[1] === 0x50 &&
        header[2] === 0x4e &&
        header[3] === 0x47
      );
    case "image/webp":
      return (
        header.length >= 12 &&
        header.subarray(0, 4).toString("ascii") === "RIFF" &&
        header.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return header.subarray(0, 4).toString("ascii") === "%PDF";
    default:
      return false;
  }
}

export function buildUniqueObjectKey(
  purpose: "ASSIGNMENT_REF" | "SUBMISSION_FILE",
  userId: string,
  fileName: string
): string {
  const ext = path.extname(fileName).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const safeExt = ext || ".bin";
  const prefix =
    purpose === "ASSIGNMENT_REF" ? "assignments" : "submissions";
  const uuid = crypto.randomUUID();
  return `${prefix}/${userId}/${Date.now()}-${uuid}${safeExt}`;
}

export async function createPresignedUploadUrl(params: {
  objectKey: string;
  mimeType: string;
  fileSize: number;
}): Promise<{ uploadUrl: string; objectKey: string; expiresIn: number }> {
  if (params.fileSize > getMaxUploadBytes()) {
    throw badRequest(
      `File exceeds maximum allowed size of ${env.MAX_UPLOAD_FILE_SIZE_MB} MB`
    );
  }

  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.objectKey,
    ContentType: params.mimeType,
    ContentLength: params.fileSize,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: env.SIGNED_URL_TTL_SECONDS,
  });

  return {
    uploadUrl,
    objectKey: params.objectKey,
    expiresIn: env.SIGNED_URL_TTL_SECONDS,
  };
}

export async function createSignedDownloadUrl(
  objectKey: string
): Promise<{ downloadUrl: string; expiresIn: number }> {
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: objectKey,
  });

  const downloadUrl = await getSignedUrl(client, command, {
    expiresIn: env.SIGNED_URL_TTL_SECONDS,
  });

  return {
    downloadUrl,
    expiresIn: env.SIGNED_URL_TTL_SECONDS,
  };
}

export async function deleteR2Object(objectKey: string): Promise<void> {
  if (!isR2Configured()) return;
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: objectKey,
    })
  );
}
