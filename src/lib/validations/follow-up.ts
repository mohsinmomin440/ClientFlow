import { z } from "zod";
import { PRIORITIES } from "./lead";

export const FOLLOW_UP_TYPES = [
  "PHONE_CALL",
  "EMAIL",
  "MEETING",
  "WHATSAPP",
  "DEMO",
  "OTHER",
] as const;

export const FOLLOW_UP_STATUSES = [
  "SCHEDULED",
  "COMPLETED",
  "RESCHEDULED",
  "CANCELLED",
] as const;

export const createFollowUpSchema = z.object({
  title: z.string().trim().min(2, "Follow-up title is required").max(160),
  type: z.enum(FOLLOW_UP_TYPES).default("PHONE_CALL"),
  status: z.enum(FOLLOW_UP_STATUSES).default("SCHEDULED"),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  scheduledAt: z.string().min(1, "Schedule date and time is required"),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  leadId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
});

export const updateFollowUpSchema = createFollowUpSchema.partial();
