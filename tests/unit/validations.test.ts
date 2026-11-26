import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validations/auth";
import { createLeadSchema, convertLeadSchema } from "@/lib/validations/lead";
import { createCustomerSchema, createContactSchema } from "@/lib/validations/customer";
import { createDealSchema, moveDealStageSchema } from "@/lib/validations/deal";
import { createTaskSchema } from "@/lib/validations/task";
import { createFollowUpSchema } from "@/lib/validations/follow-up";
import { escapeCsvCell } from "@/lib/utils/format";

describe("Zod Validation Schemas", () => {
  it("validates login and rejects weak registration passwords", () => {
    expect(
      loginSchema.safeParse({
        email: "admin@clientflow.demo",
        password: "Password123",
      }).success
    ).toBe(true);

    expect(
      loginSchema.safeParse({
        email: "not-an-email",
        password: "short",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: "Mohsin Momin",
        email: "mohsin@acme.io",
        password: "weakpassword",
        organizationName: "Acme Corp",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: "Mohsin Momin",
        email: "mohsin@acme.io",
        password: "StrongPassword1",
        organizationName: "Acme Corp",
      }).success
    ).toBe(true);
  });

  it("validates lead creation, negative value rejection, and conversion schema", () => {
    const valid = createLeadSchema.safeParse({
      firstName: "Sarthak",
      lastName: "Patel",
      email: "sarthak@orbitech.io",
      source: "WEBSITE",
      status: "NEW",
      priority: "HIGH",
      estimatedValue: 24000,
    });
    expect(valid.success).toBe(true);

    const negativeVal = createLeadSchema.safeParse({
      firstName: "Sarthak",
      lastName: "Patel",
      email: "sarthak@orbitech.io",
      estimatedValue: -500,
    });
    expect(negativeVal.success).toBe(false);

    expect(
      convertLeadSchema.safeParse({
        customerType: "ENTERPRISE",
        createDeal: true,
        dealTitle: "Enterprise Contract",
      }).success
    ).toBe(true);
  });

  it("validates customer, contact, deal, task, and follow-up payloads", () => {
    expect(
      createCustomerSchema.safeParse({
        name: "Acme",
        email: "ops@acme.io",
        company: "Acme Corp",
        website: "https://acme.io",
      }).success
    ).toBe(true);

    expect(
      createCustomerSchema.safeParse({
        name: "Acme",
        email: "ops@acme.io",
        company: "Acme Corp",
        website: "not-a-url",
      }).success
    ).toBe(false);

    expect(
      createContactSchema.safeParse({
        customerId: "cust_123",
        firstName: "Elena",
        lastName: "Vance",
        email: "elena@acme.io",
        isPrimary: true,
      }).success
    ).toBe(true);

    expect(
      createDealSchema.safeParse({
        title: "Annual License",
        value: 32000,
        probability: 80,
      }).success
    ).toBe(true);

    expect(
      moveDealStageSchema.safeParse({ stageId: "stage_1", position: 0 }).success
    ).toBe(true);

    expect(
      createTaskSchema.safeParse({
        title: "Follow up on legal review",
        priority: "URGENT",
        status: "IN_PROGRESS",
      }).success
    ).toBe(true);

    expect(
      createFollowUpSchema.safeParse({
        title: "Demo call",
        type: "DEMO",
        scheduledAt: new Date().toISOString(),
      }).success
    ).toBe(true);
  });

  it("sanitizes CSV cells against formula injection", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("Hello, World")).toBe('"Hello, World"');
  });
});
