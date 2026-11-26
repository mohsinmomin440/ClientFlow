import { z } from "zod";

export const organizationSettingsSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required").max(120),
  logo: z.string().url("Enter a valid logo URL").optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  website: z.string().trim().url("Enter a valid URL").optional().or(z.literal("")),
  industry: z.string().trim().max(100).optional().or(z.literal("")),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  timezone: z.string().trim().min(2).max(60).default("UTC"),
  dateFormat: z.string().trim().min(2).max(30).default("MMM dd, yyyy"),
  currency: z.string().trim().min(3).max(5).default("USD"),
  allowSelfRegistration: z.boolean().default(false),
  emailRemindersEnabled: z.boolean().default(true),
  taskDeadlineHours: z.coerce.number().int().min(1).max(168).default(24),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]).default("EMPLOYEE"),
  teamId: z.string().optional().nullable(),
});

export const updateMemberSchema = z.object({
  role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]).optional(),
  roleId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const rolePermissionsSchema = z.object({
  roleId: z.string().min(1),
  permissionKeys: z.array(z.string()),
});

export const userPreferenceSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("system"),
  emailNotifications: z.boolean().default(true),
  inAppNotifications: z.boolean().default(true),
  followUpReminders: z.boolean().default(true),
  taskReminders: z.boolean().default(true),
  dealUpdates: z.boolean().default(true),
});

export const platformOrgUpdateSchema = z.object({
  status: z.enum(["ACTIVE", "TRIAL", "SUSPENDED"]).optional(),
  plan: z.enum(["STARTER", "PRO", "ENTERPRISE"]).optional(),
  maxUsers: z.coerce.number().int().min(1).max(10000).optional(),
});
