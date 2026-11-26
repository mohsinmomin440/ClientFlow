import { Priority, TaskStatus } from "@prisma/client";
import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import {
  errorResponse,
  okResponse,
  paginatedResponse,
} from "@/lib/utils/api-response";
import { createTaskSchema } from "@/lib/validations/task";
import { createTask, listTasks } from "@/server/services/task-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;
    const result = await listTasks(ctx, {
      search: sp.get("search") || undefined,
      status: (sp.get("status") as TaskStatus) || undefined,
      priority: (sp.get("priority") as Priority) || undefined,
      assignedToId: sp.get("assignedToId") || undefined,
      overdueOnly: sp.get("overdueOnly") === "true",
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 25),
    });

    return paginatedResponse(result.items, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = createTaskSchema.parse(await request.json());
    const created = await createTask(ctx, body);
    return okResponse(created, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
