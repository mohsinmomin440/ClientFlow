import { CustomerType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import {
  errorResponse,
  okResponse,
  paginatedResponse,
} from "@/lib/utils/api-response";
import { createCustomerSchema } from "@/lib/validations/customer";
import {
  createCustomer,
  exportCustomersCsv,
  listCustomers,
} from "@/server/services/customer-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;
    const filters = {
      search: sp.get("search") || undefined,
      customerType: (sp.get("customerType") as CustomerType) || undefined,
      assignedToId: sp.get("assignedToId") || undefined,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
    };

    if (sp.get("format") === "csv") {
      const csv = await exportCustomersCsv(ctx, filters);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="clientflow-customers.csv"`,
        },
      });
    }

    const result = await listCustomers(ctx, filters);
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
    const body = createCustomerSchema.parse(await request.json());
    const customer = await createCustomer(ctx, body);
    return okResponse(customer, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
