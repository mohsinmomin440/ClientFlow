import { z } from "zod";

export const EMPLOYMENT_STATUSES = ["ACTIVE", "ON_LEAVE", "INACTIVE"] as const;
export const ORG_ROLES = ["ADMIN", "MANAGER", "EMPLOYEE"] as const;

export const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  avatarUrl: z.string().url("Enter a valid avatar URL").optional().or(z.literal("")),
  jobTitle: z.string().trim().min(2, "Job title is required").max(100),
  department: z.string().trim().min(2, "Department is required").max(100),
  managerId: z.string().optional().nullable(),
  teamId: z.string().optional().nullable(),
  joiningDate: z.string().optional(),
  status: z.enum(EMPLOYMENT_STATUSES).default("ACTIVE"),
  roleName: z.enum(ORG_ROLES).default("EMPLOYEE"),
});

export const updateEmployeeSchema = createEmployeeSchema.partial();

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name is required").max(100),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  managerId: z.string().optional().nullable(),
  memberIds: z.array(z.string()).optional(),
});

export const updateTeamSchema = createTeamSchema.partial();
