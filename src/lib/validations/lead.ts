import { z } from "zod";

export const LEAD_SOURCES = [
  "WEBSITE",
  "SOCIAL_MEDIA",
  "REFERRAL",
  "ADVERTISEMENT",
  "EMAIL_CAMPAIGN",
  "DIRECT",
  "OTHER",
] as const;

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "CONVERTED",
  "LOST",
] as const;

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/;

export const createLeadSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  jobTitle: z.string().trim().max(100).optional().or(z.literal("")),
  source: z.enum(LEAD_SOURCES).default("WEBSITE"),
  industry: z.string().trim().max(100).optional().or(z.literal("")),
  status: z.enum(LEAD_STATUSES).default("NEW"),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  assignedToId: z.string().optional().nullable(),
  teamId: z.string().optional().nullable(),
  estimatedValue: z.coerce.number().min(0, "Estimated value cannot be negative").default(0),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

export const updateLeadSchema = createLeadSchema.partial();

export const bulkLeadUpdateSchema = z.object({
  leadIds: z.array(z.string().min(1)).min(1, "Select at least one lead"),
  status: z.enum(LEAD_STATUSES).optional(),
  assignedToId: z.string().nullable().optional(),
});

export const leadNoteSchema = z.object({
  content: z.string().trim().min(1, "Note cannot be empty").max(2000),
});

export const convertLeadSchema = z.object({
  customerType: z
    .enum(["ENTERPRISE", "MID_MARKET", "SMB", "STARTUP", "INDIVIDUAL"])
    .default("SMB"),
  createDeal: z.boolean().default(false),
  dealTitle: z.string().trim().max(150).optional(),
  dealValue: z.coerce.number().min(0).optional(),
});
