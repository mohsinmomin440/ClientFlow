import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { updateEmployeeSchema } from "@/lib/validations/employee";
import {
  deactivateEmployee,
  getEmployeeById,
  updateEmployee,
} from "@/server/services/employee-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const emp = await getEmployeeById(ctx, id);
    return okResponse(emp);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = updateEmployeeSchema.parse(await request.json());
    const updated = await updateEmployee(ctx, id, body);
    return okResponse(updated);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const deactivated = await deactivateEmployee(ctx, id);
    return okResponse(deactivated);
  } catch (error) {
    return errorResponse(error);
  }
}
