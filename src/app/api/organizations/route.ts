import { NextRequest } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import {
  bootstrapOrganizationDefaults,
  generateUniqueOrgSlug,
} from "@/server/services/organization-bootstrap";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { UnauthorizedError } from "@/lib/utils/errors";

const createOrgSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required").max(120),
  industry: z.string().trim().max(100).optional(),
});

export async function GET() {
  try {
    const sessionResult = await auth.api.getSession({ headers: await headers() });
    if (!sessionResult?.user) {
      throw new UnauthorizedError();
    }

    const memberships = await prisma.organizationMember.findMany({
      where: { userId: sessionResult.user.id, isActive: true },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            logo: true,
            plan: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return okResponse({
      activeOrganizationId: sessionResult.session.activeOrganizationId,
      organizations: memberships.map((m) => ({
        ...m.organization,
        role: m.role,
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const sessionResult = await auth.api.getSession({ headers: request.headers });
    if (!sessionResult?.user || !sessionResult.session) {
      throw new UnauthorizedError();
    }

    const body = createOrgSchema.parse(await request.json());
    const slug = await generateUniqueOrgSlug(body.name);

    const organization = await prisma.$transaction(
      async (tx) => {
        const org = await tx.organization.create({
          data: {
            name: body.name,
            slug,
            industry: body.industry || null,
            status: "ACTIVE",
            plan: "STARTER",
          },
        });

        await bootstrapOrganizationDefaults(tx, {
          organizationId: org.id,
          ownerUserId: sessionResult.user.id,
          ownerName: sessionResult.user.name,
          ownerEmail: sessionResult.user.email,
        });

        await tx.session.update({
          where: { id: sessionResult.session.id },
          data: { activeOrganizationId: org.id },
        });

        return org;
      },
      { timeout: 20000 }
    );

    return okResponse(organization, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
