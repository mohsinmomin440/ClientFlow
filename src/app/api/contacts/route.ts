import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { createContactSchema } from "@/lib/validations/customer";
import { createContact, listContacts } from "@/server/services/customer-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;
    const contacts = await listContacts(ctx, {
      search: sp.get("search") || undefined,
      customerId: sp.get("customerId") || undefined,
    });
    return okResponse(contacts);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = createContactSchema.parse(await request.json());
    const contact = await createContact(ctx, body);
    return okResponse(contact, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
