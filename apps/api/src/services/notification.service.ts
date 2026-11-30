import { prisma } from "../lib/prisma";

interface NotifyInput {
  userId: string;
  title: string;
  message: string;
  type: string;
  entityType?: string;
  entityId?: string;
}

export async function createNotification(input: NotifyInput): Promise<void> {
  try {
    await prisma.notification.create({ data: input });
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}

export async function createNotificationsBulk(
  inputs: NotifyInput[]
): Promise<void> {
  if (!inputs.length) return;
  try {
    await prisma.notification.createMany({ data: inputs });
  } catch (err) {
    console.error("Failed to create bulk notifications:", err);
  }
}
