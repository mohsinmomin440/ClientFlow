export const PERMISSION_DEFINITIONS = [
  // Leads
  { key: "leads.view", module: "Leads", description: "View leads within organization scope" },
  { key: "leads.create", module: "Leads", description: "Create new leads" },
  { key: "leads.update", module: "Leads", description: "Update lead details and status" },
  { key: "leads.delete", module: "Leads", description: "Delete leads" },
  { key: "leads.assign", module: "Leads", description: "Assign leads to employees or teams" },
  // Customers & Contacts
  { key: "customers.view", module: "Customers", description: "View customers and contacts" },
  { key: "customers.create", module: "Customers", description: "Create customers and convert leads" },
  { key: "customers.update", module: "Customers", description: "Update customer and contact profiles" },
  { key: "customers.delete", module: "Customers", description: "Delete customers and contacts" },
  // Deals & Pipeline
  { key: "deals.view", module: "Deals", description: "View deals and sales pipeline" },
  { key: "deals.create", module: "Deals", description: "Create new deals" },
  { key: "deals.update", module: "Deals", description: "Update deal stages, values, and status" },
  { key: "deals.delete", module: "Deals", description: "Delete deals" },
  // Tasks & Follow-ups
  { key: "tasks.view", module: "Tasks", description: "View tasks and follow-up schedules" },
  { key: "tasks.create", module: "Tasks", description: "Create tasks and follow-ups" },
  { key: "tasks.update", module: "Tasks", description: "Update task and follow-up statuses" },
  { key: "tasks.delete", module: "Tasks", description: "Delete tasks and follow-ups" },
  // Employees & Teams
  { key: "employees.view", module: "Employees", description: "View employees and teams" },
  { key: "employees.create", module: "Employees", description: "Add employees and create teams" },
  { key: "employees.update", module: "Employees", description: "Edit employee profiles and team rosters" },
  { key: "employees.delete", module: "Employees", description: "Deactivate employees and remove teams" },
  // Analytics & Reports
  { key: "analytics.view", module: "Analytics", description: "View analytics dashboards and reports" },
  { key: "reports.export", module: "Analytics", description: "Export CSV and print reports" },
  // Administration
  { key: "settings.manage", module: "Admin", description: "Manage organization settings and preferences" },
  { key: "users.invite", module: "Admin", description: "Invite organization members" },
  { key: "roles.manage", module: "Admin", description: "Manage roles and permission matrices" },
] as const;

export type PermissionKey = (typeof PERMISSION_DEFINITIONS)[number]["key"];

export const DEFAULT_ROLE_PERMISSIONS: Record<"ADMIN" | "MANAGER" | "EMPLOYEE", PermissionKey[]> = {
  ADMIN: PERMISSION_DEFINITIONS.map((p) => p.key),
  MANAGER: [
    "leads.view",
    "leads.create",
    "leads.update",
    "leads.assign",
    "customers.view",
    "customers.create",
    "customers.update",
    "deals.view",
    "deals.create",
    "deals.update",
    "tasks.view",
    "tasks.create",
    "tasks.update",
    "tasks.delete",
    "employees.view",
    "employees.update",
    "analytics.view",
    "reports.export",
  ],
  EMPLOYEE: [
    "leads.view",
    "leads.create",
    "leads.update",
    "customers.view",
    "customers.create",
    "customers.update",
    "deals.view",
    "deals.create",
    "deals.update",
    "tasks.view",
    "tasks.create",
    "tasks.update",
  ],
};

export const DEFAULT_PIPELINE_STAGES = [
  { name: "New Lead", slug: "new-lead", position: 0, probability: 10, color: "#448BFA", isWon: false, isLost: false },
  { name: "Contacted", slug: "contacted", position: 1, probability: 25, color: "#38BDF8", isWon: false, isLost: false },
  { name: "Qualified", slug: "qualified", position: 2, probability: 45, color: "#27C995", isWon: false, isLost: false },
  { name: "Proposal Sent", slug: "proposal-sent", position: 3, probability: 65, color: "#F5A35B", isWon: false, isLost: false },
  { name: "Negotiation", slug: "negotiation", position: 4, probability: 85, color: "#9279FF", isWon: false, isLost: false },
  { name: "Closed Won", slug: "closed-won", position: 5, probability: 100, color: "#27C995", isWon: true, isLost: false },
  { name: "Closed Lost", slug: "closed-lost", position: 6, probability: 0, color: "#ED6B7A", isWon: false, isLost: true },
] as const;
