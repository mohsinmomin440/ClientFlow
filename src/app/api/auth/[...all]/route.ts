import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkRateLimit } from "@/lib/utils/rate-limit";

const handlers = toNextJsHandler(auth);

const SENSITIVE_AUTH_PATHS = [
  "/sign-in/email",
  "/sign-up/email",
  "/request-password-reset",
  "/reset-password",
];

export const GET = handlers.GET;

export async function POST(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isSensitive = SENSITIVE_AUTH_PATHS.some((p) => pathname.includes(p));

  if (isSensitive) {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "127.0.0.1";
    const rate = checkRateLimit(`auth:${pathname}:${ip}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          message: "Too many authentication attempts. Please wait a minute and try again.",
          code: "RATE_LIMITED",
        },
        { status: 429 }
      );
    }
  }

  return handlers.POST(request);
}
