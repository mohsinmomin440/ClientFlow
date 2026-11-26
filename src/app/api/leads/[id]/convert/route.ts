import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { convertLeadSchema } from "@/lib/validations/lead";
import { convertLeadToCustomer } from "@/server/services/lead-service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const raw = await request.json().catch(() => ({}));
    const body = convertLeadSchema.parse(raw);
    const result = await convertLeadToCustomer(ctx, id, body);
    return okResponse(result, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
