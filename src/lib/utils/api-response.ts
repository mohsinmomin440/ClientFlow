import { NextResponse } from "next/server";
import { normalizeError } from "./errors";

export function okResponse<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function paginatedResponse<T>(
  items: T[],
  meta: { total: number; page: number; pageSize: number }
) {
  return NextResponse.json({
    success: true,
    data: items,
    meta: {
      ...meta,
      totalPages: Math.max(1, Math.ceil(meta.total / meta.pageSize)),
    },
  });
}

export function errorResponse(error: unknown) {
  const normalized = normalizeError(error);
  return NextResponse.json(
    {
      success: false,
      error: {
        code: normalized.code,
        message: normalized.message,
        ...(normalized.details ? { details: normalized.details } : {}),
      },
    },
    { status: normalized.statusCode }
  );
}
