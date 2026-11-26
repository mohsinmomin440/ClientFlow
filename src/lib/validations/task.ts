import { z } from "zod";
import { PRIORITIES } from "./lead";

export const TASK_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required").max(160),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  assignedToId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  status: z.enum(TASK_STATUSES).default("PENDING"),
  leadId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
});

export const updateTaskSchema = createTaskSchema.partial();
