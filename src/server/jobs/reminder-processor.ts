import { prisma } from "@/lib/db/prisma";
import { isEmailConfigured, sendEmail } from "@/lib/email/resend";
import { createNotification } from "@/server/services/notification-service";

export interface ReminderRunSummary {
  processedFollowUps: number;
  processedTaskDeadlines: number;
  emailsAttempted: number;
  emailsSent: number;
  emailConfigured: boolean;
}

/**
 * Processes due/upcoming follow-up reminders and approaching task deadlines.
 * Designed to be triggered securely via cron endpoint (/api/webhooks/reminders)
 * or CLI (`npm run jobs:reminders`).
 */
export async function processScheduledReminders(): Promise<ReminderRunSummary> {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + 60 * 60 * 1000); // next 60 minutes + overdue
  const emailConfigured = isEmailConfigured();

  const dueFollowUps = await prisma.followUp.findMany({
    where: {
      status: { in: ["SCHEDULED", "RESCHEDULED"] },
      reminderSent: false,
      scheduledAt: { lte: windowEnd },
    },
    include: {
      assignedTo: { select: { id: true, userId: true, fullName: true, email: true } },
      lead: { select: { firstName: true, lastName: true } },
      customer: { select: { name: true, company: true } },
      organization: {
        select: {
          id: true,
          name: true,
          setting: { select: { emailRemindersEnabled: true } },
        },
      },
    },
    take: 100,
  });

  let processedFollowUps = 0;
  let emailsAttempted = 0;
  let emailsSent = 0;

  for (const followUp of dueFollowUps) {
    const targetName = followUp.lead
      ? `${followUp.lead.firstName} ${followUp.lead.lastName}`
      : followUp.customer
        ? `${followUp.customer.name} (${followUp.customer.company})`
        : "contact";

    await prisma.$transaction(async (tx) => {
      await tx.followUp.update({
        where: { id: followUp.id },
        data: { reminderSent: true },
      });

      if (followUp.assignedTo?.userId) {
        await createNotification({
          organizationId: followUp.organizationId,
          userId: followUp.assignedTo.userId,
          type: "FOLLOWUP_REMINDER",
          title: `Follow-up Reminder: ${followUp.title}`,
          message: `${followUp.type.replace("_", " ")} with ${targetName} scheduled at ${followUp.scheduledAt.toLocaleString()}.`,
          link: "/follow-ups",
          tx,
        });
      }
    });

    processedFollowUps += 1;

    if (
      emailConfigured &&
      followUp.organization.setting?.emailRemindersEnabled &&
      followUp.assignedTo?.email
    ) {
      const pref = followUp.assignedTo.userId
        ? await prisma.userPreference.findUnique({
            where: { userId: followUp.assignedTo.userId },
          })
        : null;

      if (!pref || (pref.emailNotifications && pref.followUpReminders)) {
        emailsAttempted += 1;
        const result = await sendEmail({
          to: followUp.assignedTo.email,
          subject: `[ClientFlow] Follow-up Reminder: ${followUp.title}`,
          html: `<p>Hi ${followUp.assignedTo.fullName},</p><p>You have a follow-up scheduled with <strong>${targetName}</strong>: <em>${followUp.title}</em>.</p><p>Scheduled time: ${followUp.scheduledAt.toUTCString()}</p>`,
        });
        if (result.sent) emailsSent += 1;
      }
    }
  }

  // Task deadlines approaching within 24 hours
  const deadlineCutoff = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const approachingTasks = await prisma.task.findMany({
    where: {
      status: { in: ["PENDING", "IN_PROGRESS"] },
      dueDate: { not: null, lte: deadlineCutoff, gte: now },
      assignedTo: { isNot: null },
    },
    include: {
      assignedTo: { select: { userId: true, fullName: true } },
    },
    take: 100,
  });

  let processedTaskDeadlines = 0;
  const recentCutoff = new Date(now.getTime() - 12 * 60 * 60 * 1000);

  for (const task of approachingTasks) {
    if (!task.assignedTo?.userId) continue;

    const alreadyNotified = await prisma.notification.findFirst({
      where: {
        organizationId: task.organizationId,
        userId: task.assignedTo.userId,
        type: "TASK_DEADLINE",
        title: `Task Due Soon: ${task.title}`,
        createdAt: { gte: recentCutoff },
      },
    });

    if (!alreadyNotified) {
      await createNotification({
        organizationId: task.organizationId,
        userId: task.assignedTo.userId,
        type: "TASK_DEADLINE",
        title: `Task Due Soon: ${task.title}`,
        message: `Task "${task.title}" is due on ${task.dueDate?.toLocaleString()}.`,
        link: "/tasks",
      });
      processedTaskDeadlines += 1;
    }
  }

  return {
    processedFollowUps,
    processedTaskDeadlines,
    emailsAttempted,
    emailsSent,
    emailConfigured,
  };
}
