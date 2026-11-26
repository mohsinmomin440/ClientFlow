import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins/organization";
import {
  adminAc,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access";
import { prisma } from "@/lib/db/prisma";
import { isEmailConfigured, sendEmail } from "@/lib/email/resend";
import { bootstrapOrganizationDefaults } from "@/server/services/organization-bootstrap";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret:
    process.env.BETTER_AUTH_SECRET ||
    "clientflow-development-fallback-secret-change-in-production",
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined) ||
    "http://localhost:3000",
  trustedOrigins: [
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    process.env.BETTER_AUTH_URL || "http://localhost:3000",
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ],
  user: {
    additionalFields: {
      platformRole: {
        type: "string",
        defaultValue: "USER",
        input: false,
      },
      isActive: {
        type: "boolean",
        defaultValue: true,
        input: false,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    requireEmailVerification: false,
    async sendResetPassword({ user, url }) {
      if (isEmailConfigured()) {
        await sendEmail({
          to: user.email,
          subject: "Reset your ClientFlow password",
          html: `<p>Hi ${user.name},</p><p>Click the link below to reset your ClientFlow password:</p><p><a href="${url}">Reset Password</a></p><p>This link expires in 1 hour.</p>`,
        });
      } else if (process.env.NODE_ENV !== "production") {
        console.info(`[ClientFlow Auth] Password reset URL for ${user.email}: ${url}`);
      }
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      if (isEmailConfigured()) {
        await sendEmail({
          to: user.email,
          subject: "Verify your ClientFlow email address",
          html: `<p>Welcome to ClientFlow, ${user.name}!</p><p>Verify your email address by clicking below:</p><p><a href="${url}">Verify Email</a></p>`,
        });
      } else if (process.env.NODE_ENV !== "production") {
        console.info(`[ClientFlow Auth] Verification URL for ${user.email}: ${url}`);
      }
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await prisma.userPreference.upsert({
            where: { userId: user.id },
            update: {},
            create: { userId: user.id },
          });
        },
      },
    },
  },
  plugins: [
    organization({
      creatorRole: "ADMIN",
      roles: {
        ADMIN: ownerAc,
        MANAGER: adminAc,
        EMPLOYEE: memberAc,
        owner: ownerAc,
        admin: adminAc,
        member: memberAc,
      },
      schema: {
        organization: {
          modelName: "organization",
        },
        member: {
          modelName: "organizationMember",
        },
        invitation: {
          modelName: "invitation",
        },
      },
      async sendInvitationEmail(data) {
        const baseUrl =
          process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
        const inviteUrl = `${baseUrl}/register?invitationId=${data.id}&email=${encodeURIComponent(data.email)}`;
        if (isEmailConfigured()) {
          await sendEmail({
            to: data.email,
            subject: `You're invited to join ${data.organization.name} on ClientFlow`,
            html: `<p>Hello,</p><p>${data.inviter.user.name} invited you to join <strong>${data.organization.name}</strong> as <strong>${data.role}</strong>.</p><p><a href="${inviteUrl}">Accept Invitation</a></p>`,
          });
        } else if (process.env.NODE_ENV !== "production") {
          console.info(`[ClientFlow Invite] ${data.email} -> ${inviteUrl}`);
        }
      },
      organizationHooks: {
        afterCreateOrganization: async ({ organization: org, user }) => {
          await prisma.$transaction((tx) =>
            bootstrapOrganizationDefaults(tx, {
              organizationId: org.id,
              ownerUserId: user.id,
              ownerName: user.name,
              ownerEmail: user.email,
            })
          );
        },
        afterAcceptInvitation: async ({ invitation, member, user }) => {
          const roleName = (
            invitation.role === "ADMIN" ||
            invitation.role === "MANAGER" ||
            invitation.role === "EMPLOYEE"
              ? invitation.role
              : "EMPLOYEE"
          ) as "ADMIN" | "MANAGER" | "EMPLOYEE";

          await prisma.$transaction(async (tx) => {
            const roleRecord = await tx.role.findFirst({
              where: {
                organizationId: invitation.organizationId,
                name: roleName,
              },
            });

            await tx.organizationMember.update({
              where: { id: member.id },
              data: {
                role: roleName,
                roleId: roleRecord?.id ?? null,
                isActive: true,
              },
            });

            await tx.employee.upsert({
              where: {
                organizationId_email: {
                  organizationId: invitation.organizationId,
                  email: user.email.toLowerCase(),
                },
              },
              update: {
                userId: user.id,
                fullName: user.name,
                roleName,
                status: "ACTIVE",
              },
              create: {
                organizationId: invitation.organizationId,
                userId: user.id,
                fullName: user.name,
                email: user.email.toLowerCase(),
                jobTitle:
                  roleName === "ADMIN"
                    ? "Administrator"
                    : roleName === "MANAGER"
                      ? "Team Manager"
                      : "Sales Representative",
                department: "General",
                roleName,
                status: "ACTIVE",
              },
            });
          });
        },
      },
    }),
    nextCookies(),
  ],
});

export type AuthInstance = typeof auth;
