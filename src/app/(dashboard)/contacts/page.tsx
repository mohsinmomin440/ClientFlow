import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { listContacts, listCustomers } from "@/server/services/customer-service";
import { ContactsClient } from "@/components/contacts/contacts-client";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "customers.view");

  const [contacts, custRes] = await Promise.all([
    listContacts(ctx),
    listCustomers(ctx, { page: 1, pageSize: 100 }),
  ]);

  return (
    <ContactsClient
      initialContacts={JSON.parse(JSON.stringify(contacts))}
      customers={custRes.items.map((c) => ({ id: c.id, company: c.company }))}
      canDelete={hasPermission(ctx, "customers.delete")}
    />
  );
}
