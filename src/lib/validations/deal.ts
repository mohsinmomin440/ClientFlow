import { z } from "zod";

export const createDealSchema = z.object({
  title: z.string().trim().min(2, "Deal title is required").max(160),
  value: z.coerce.number().min(0, "Deal value cannot be negative").default(0),
  currency: z.string().trim().min(3).max(5).default("USD"),
  customerId: z.string().optional().nullable(),
  leadId: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  pipelineId: z.string().optional(),
  stageId: z.string().optional(),
  probability: z.coerce.number().int().min(0).max(100).optional(),
  expectedCloseDate: z.string().optional().nullable(),
  status: z.enum(["OPEN", "WON", "LOST"]).optional(),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

export const updateDealSchema = createDealSchema.partial();

export const moveDealStageSchema = z.object({
  stageId: z.string().min(1, "Target stage is required"),
  position: z.coerce.number().int().min(0).optional(),
});
