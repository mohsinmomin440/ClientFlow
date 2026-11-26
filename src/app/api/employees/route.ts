import { EmploymentStatus } from "@prisma/client";
import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { createEmployeeSchema } from "@/lib/validations/employee";
import {
  createEmployee,
  listEmployees,
} from "@/server/services/employee-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;
    const employees = await listEmployees(ctx, {
      search: sp.get("search") || undefined,
      status: (sp.get("status") as EmploymentStatus) || undefined,
      department: sp.get("department") || undefined,
    });
    return okResponse(employees);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = createEmployeeSchema.parse(await request.json());
    const created = await createEmployee(ctx, body);
    return okResponse(created, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
