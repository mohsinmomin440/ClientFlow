import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { globalSearch } from "@/server/services/search-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const q = request.nextUrl.searchParams.get("q") || "";
    const results = await globalSearch(ctx, q);
    return okResponse(results);
  } catch (error) {
    return errorResponse(error);
  }
}
