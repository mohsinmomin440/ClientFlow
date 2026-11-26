import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const SENSITIVE_KEY_PATTERN = /(password|token|secret|apiKey|authorization|cookie)/i;

function sanitizeMetadata(
  input?: Record<string, unknown>
): Prisma.InputJsonValue | undefined {
  if (!input) return undefined;
  const cleaned: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (
      value === null ||
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      cleaned[key] = value;
    } else if (value !== undefined) {
      cleaned[key] = String(value);
    }
  }
  return cleaned;
}

export async function recordActivityLog(params: {
  organizationId: string;
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  tx?: Prisma.TransactionClient;
}) {
  const db = params.tx ?? prisma;
  return db.activityLog.create({
    data: {
      organizationId: params.organizationId,
      actorId: params.actorId ?? null,
      actorName: params.actorName ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      summary: params.summary,
      metadata: sanitizeMetadata(params.metadata),
    },
  });
}
