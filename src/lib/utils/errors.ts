import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists") {
    super(message, 409, "CONFLICT");
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests. Please wait and try again.") {
    super(message, 429, "RATE_LIMITED");
  }
}

export function normalizeError(error: unknown): {
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, string[]>;
} {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
    };
  }

  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const path = issue.path.join(".") || "root";
      if (!fieldErrors[path]) fieldErrors[path] = [];
      fieldErrors[path].push(issue.message);
    }
    return {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: error.issues[0]?.message ?? "Validation failed",
      details: fieldErrors,
    };
  }

  // Handle Prisma unique / FK / not-found errors safely without leaking DB internals
  if (typeof error === "object" && error !== null && "code" in error) {
    const prismaCode = String((error as { code?: unknown }).code);
    if (prismaCode === "P2002") {
      return {
        statusCode: 409,
        code: "DUPLICATE_RECORD",
        message: "A record with this unique value already exists.",
      };
    }
    if (prismaCode === "P2025") {
      return {
        statusCode: 404,
        code: "NOT_FOUND",
        message: "The requested record was not found.",
      };
    }
    if (prismaCode === "P2003") {
      return {
        statusCode: 400,
        code: "INVALID_REFERENCE",
        message: "Referenced record does not exist in this organization.",
      };
    }
  }

  console.error("[ClientFlow Server Error]", error);
  return {
    statusCode: 500,
    code: "INTERNAL_ERROR",
    message: "An unexpected server error occurred.",
  };
}
