import { NextRequest } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth/auth";
import { requireAuthContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/permissions/check";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { NotFoundError, UnauthorizedError } from "@/lib/utils/errors";
import { inviteMemberSchema } from "@/lib/validations/admin";
import { createOrganizationInvitation } from "@/server/services/admin-service";

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();

    // Invitation acceptance flow for authenticated invitee
    if (raw.action === "accept") {
      const sessionResult = await auth.api.getSession({ headers: await headers() });
      if (!sessionResult?.user || !sessionResult.session) {
        throw new UnauthorizedError("Please sign in to accept an invitation");
      }
      const invitationId = z.string().min(1).parse(raw.invitationId);
      const invitation = await prisma.invitation.findUnique({
        where: { id: invitationId },
      });
      if (
        !invitation ||
        invitation.status !== "pending" ||
        invitation.expiresAt < new Date() ||
        invitation.email.toLowerCase() !== sessionResult.user.email.toLowerCase()
      ) {
        throw new NotFoundError("Invitation is invalid, expired, or for a different email");
      }

      await prisma.$transaction(async (tx) => {
        const roleName =
          invitation.role === "ADMIN" ||
          invitation.role === "MANAGER" ||
          invitation.role === "EMPLOYEE"
            ? invitation.role
            : "EMPLOYEE";
        const roleRecord = await tx.role.findFirst({
          where: { organizationId: invitation.organizationId, name: roleName },
        });

        await tx.organizationMember.upsert({
          where: {
            organizationId_userId: {
              organizationId: invitation.organizationId,
              userId: sessionResult.user.id,
            },
          },
          update: {
            role: roleName,
            roleId: roleRecord?.id ?? null,
            isActive: true,
          },
          create: {
            organizationId: invitation.organizationId,
            userId: sessionResult.user.id,
            role: roleName,
            roleId: roleRecord?.id ?? null,
            isActive: true,
          },
        });

        await tx.employee.upsert({
          where: {
            organizationId_email: {
              organizationId: invitation.organizationId,
              email: sessionResult.user.email.toLowerCase(),
            },
          },
          update: {
            userId: sessionResult.user.id,
            fullName: sessionResult.user.name,
            roleName,
            status: "ACTIVE",
          },
          create: {
            organizationId: invitation.organizationId,
            userId: sessionResult.user.id,
            fullName: sessionResult.user.name,
            email: sessionResult.user.email.toLowerCase(),
            jobTitle: roleName === "MANAGER" ? "Team Manager" : "Sales Representative",
            department: "Sales",
            roleName,
            status: "ACTIVE",
          },
        });

        await tx.invitation.update({
          where: { id: invitation.id },
          data: { status: "accepted" },
        });

        await tx.session.update({
          where: { id: sessionResult.session.id },
          data: { activeOrganizationId: invitation.organizationId },
        });
      });

      return okResponse({ accepted: true, organizationId: invitation.organizationId });
    }

    const ctx = await requireAuthContext(request.headers);
    const body = inviteMemberSchema.parse(raw);
    const result = await createOrganizationInvitation(ctx, body);
    return okResponse(result, 201);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    requirePermission(ctx, "users.invite");
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new NotFoundError("Invitation ID is required");

    const inv = await prisma.invitation.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!inv) throw new NotFoundError("Invitation not found");

    await prisma.invitation.update({
      where: { id },
      data: { status: "canceled" },
    });
    return okResponse({ canceled: true });
  } catch (error) {
    return errorResponse(error);
  }
}
