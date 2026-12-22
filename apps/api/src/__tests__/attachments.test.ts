import { expect, it, vi } from "vitest";
import { verifyAttachments } from "../services/storage.service";

const send = vi.hoisted(() => vi.fn());
vi.mock("@aws-sdk/client-s3", async (original) => ({
  ...(await original<typeof import("@aws-sdk/client-s3")>()),
  S3Client: class {
    send = send;
  },
}));
vi.mock("../config/env", () => ({
  env: {
    R2_ACCOUNT_ID: "example",
    R2_BUCKET_NAME: "demo",
    R2_ACCESS_KEY_ID: "local",
    R2_SECRET_ACCESS_KEY: "local",
    MAX_UPLOAD_FILE_SIZE_MB: 10,
  },
}));
const file = {
  objectKey: "submissions/user/123-5bbadd8a-1241-45c9-acea-25df74b516c4.pdf",
  mimeType: "application/pdf",
  fileSize: 420,
};
it("rejects foreign, wrong-purpose or malformed keys before contacting storage", async () => {
  await expect(verifyAttachments([file], "submissions", "someone")).rejects.toThrow();
  await expect(verifyAttachments([file], "assignments", "user")).rejects.toThrow();
  await expect(
    verifyAttachments(
      [{ ...file, objectKey: "submissions/user/../file.pdf" }],
      "submissions",
      "user",
    ),
  ).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});
it("checks storage length, MIME and header before accepting a record", async () => {
  const object = {
    Body: { transformToByteArray: async () => Buffer.from("%PDF-1.4") },
    ContentRange: "bytes 0-15/420",
    ContentType: "application/pdf",
  };
  send.mockResolvedValue(object);
  await verifyAttachments([file], "submissions", "user");
  await expect(
    verifyAttachments([{ ...file, fileSize: 30 }], "submissions", "user"),
  ).rejects.toThrow();
  send.mockResolvedValueOnce({ ...object, ContentType: "image/jpeg" });
  await expect(verifyAttachments([file], "submissions", "user")).rejects.toThrow();
  send.mockResolvedValueOnce({
    ...object,
    Body: { transformToByteArray: async () => Buffer.from("wrong") },
  });
  await expect(verifyAttachments([file], "submissions", "user")).rejects.toThrow();
});
