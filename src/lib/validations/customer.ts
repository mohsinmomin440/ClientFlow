import { z } from "zod";

export const CUSTOMER_TYPES = [
  "ENTERPRISE",
  "MID_MARKET",
  "SMB",
  "STARTUP",
  "INDIVIDUAL",
] as const;

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  company: z.string().trim().min(1, "Company name is required").max(120),
  industry: z.string().trim().max(100).optional().or(z.literal("")),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  country: z.string().trim().max(100).optional().or(z.literal("")),
  website: z
    .string()
    .trim()
    .url("Enter a valid website URL (including https://)")
    .optional()
    .or(z.literal("")),
  assignedToId: z.string().optional().nullable(),
  customerType: z.enum(CUSTOMER_TYPES).default("SMB"),
  notes: z.string().trim().max(4000).optional().or(z.literal("")),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const customerNoteSchema = z.object({
  content: z.string().trim().min(1, "Note cannot be empty").max(2000),
});

export const createContactSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  jobTitle: z.string().trim().max(100).optional().or(z.literal("")),
  department: z.string().trim().max(100).optional().or(z.literal("")),
  isPrimary: z.boolean().default(false),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const updateContactSchema = createContactSchema.partial();
