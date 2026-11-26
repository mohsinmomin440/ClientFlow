import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { AppError } from "@/lib/utils/errors";
import {
  organizationSettingsSchema,
  rolePermissionsSchema,
  updateMemberSchema,
} from "@/lib/validations/admin";
import {
  getAdminOverview,
  updateOrganizationMember,
  updateOrganizationSettings,
  updateRolePermissions,
} from "@/server/services/admin-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const overview = await getAdminOverview(ctx);
    return okResponse(overview);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const raw = await request.json();
    const action = raw.action as string;

    if (action === "settings") {
      const parsed = organizationSettingsSchema.parse(raw.payload);
      const updated = await updateOrganizationSettings(ctx, parsed);
      return okResponse(updated);
    }

    if (action === "member") {
      const memberId = z.string().min(1).parse(raw.memberId);
      const parsed = updateMemberSchema.parse(raw.payload);
      const updated = await updateOrganizationMember(ctx, memberId, parsed);
      return okResponse(updated);
    }

    if (action === "role_permissions") {
      const parsed = rolePermissionsSchema.parse(raw.payload);
      const updated = await updateRolePermissions(
        ctx,
        parsed.roleId,
        parsed.permissionKeys
      );
      return okResponse(updated);
    }

    throw new AppError("Unsupported admin update action", 400);
  } catch (error) {
    return errorResponse(error);
  }
}
