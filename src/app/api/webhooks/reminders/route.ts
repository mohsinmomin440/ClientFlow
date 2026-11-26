import { NextRequest, NextResponse } from "next/server";
import { processScheduledReminders } from "@/server/jobs/reminder-processor";

async function handleCron(request: NextRequest) {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (!configuredSecret || bearerToken !== configuredSecret) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Invalid cron secret" } },
      { status: 401 }
    );
  }

  const summary = await processScheduledReminders();
  return NextResponse.json({ success: true, data: summary });
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
