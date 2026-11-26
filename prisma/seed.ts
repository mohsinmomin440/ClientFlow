import { PrismaClient } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import {
  bootstrapOrganizationDefaults,
  ensurePermissionsSeeded,
} from "../src/server/services/organization-bootstrap";

const prisma = new PrismaClient();

function daysAgo(days: number, hour = 10): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function upsertUserWithCredential(params: {
  email: string;
  name: string;
  passwordHash: string;
  platformRole?: "USER" | "SUPER_ADMIN";
}) {
  const email = params.email.toLowerCase();
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: params.name,
      emailVerified: true,
      platformRole: params.platformRole ?? "USER",
      isActive: true,
    },
    create: {
      name: params.name,
      email,
      emailVerified: true,
      platformRole: params.platformRole ?? "USER",
      isActive: true,
    },
  });

  const existingCred = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });

  if (!existingCred) {
    await prisma.account.create({
      data: {
        id: `acc_${user.id}`,
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: params.passwordHash,
      },
    });
  } else {
    await prisma.account.update({
      where: { id: existingCred.id },
      data: { password: params.passwordHash },
    });
  }

  await prisma.userPreference.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      theme: "system",
      emailNotifications: true,
      inAppNotifications: true,
      followUpReminders: true,
      taskReminders: true,
      dealUpdates: true,
    },
  });

  return user;
}

async function main() {
  console.log("Seeding ClientFlow PostgreSQL database...");
  await ensurePermissionsSeeded(prisma);

  const demoPasswordHash = await hashPassword("ClientFlow@2026");
  const secondaryPasswordHash = await hashPassword("NovaPulse@2026");

  // 1. Seed Users
  const mohsin = await upsertUserWithCredential({
    email: "admin@clientflow.demo",
    name: "Mohsin Momin",
    passwordHash: demoPasswordHash,
    platformRole: "SUPER_ADMIN",
  });
  const aarav = await upsertUserWithCredential({
    email: "aarav.manager@clientflow.demo",
    name: "Aarav Shah",
    passwordHash: demoPasswordHash,
  });
  const neha = await upsertUserWithCredential({
    email: "neha.manager@clientflow.demo",
    name: "Neha Patel",
    passwordHash: demoPasswordHash,
  });
  const rohan = await upsertUserWithCredential({
    email: "rohan.sales@clientflow.demo",
    name: "Rohan Das",
    passwordHash: demoPasswordHash,
  });
  const diya = await upsertUserWithCredential({
    email: "diya.support@clientflow.demo",
    name: "Diya Sharma",
    passwordHash: demoPasswordHash,
  });
  const vikram = await upsertUserWithCredential({
    email: "admin@novapulse.demo",
    name: "Vikram Rao",
    passwordHash: secondaryPasswordHash,
  });

  // 2. Seed Organizations
  const org1 = await prisma.organization.upsert({
    where: { slug: "clientflow-enterprise" },
    update: {
      name: "ClientFlow Enterprise",
      status: "ACTIVE",
      plan: "PRO",
      industry: "B2B SaaS",
      email: "hello@clientflow.demo",
      phone: "+1 (415) 890-4400",
      website: "https://clientflow.demo",
      address: "548 Market St, San Francisco, CA",
    },
    create: {
      name: "ClientFlow Enterprise",
      slug: "clientflow-enterprise",
      status: "ACTIVE",
      plan: "PRO",
      industry: "B2B SaaS",
      email: "hello@clientflow.demo",
      phone: "+1 (415) 890-4400",
      website: "https://clientflow.demo",
      address: "548 Market St, San Francisco, CA",
      maxUsers: 100,
    },
  });

  const org2 = await prisma.organization.upsert({
    where: { slug: "novapulse-dynamics" },
    update: {
      name: "NovaPulse Dynamics",
      status: "ACTIVE",
      plan: "STARTER",
      industry: "FinTech",
      email: "ops@novapulse.demo",
    },
    create: {
      name: "NovaPulse Dynamics",
      slug: "novapulse-dynamics",
      status: "ACTIVE",
      plan: "STARTER",
      industry: "FinTech",
      email: "ops@novapulse.demo",
      maxUsers: 25,
    },
  });

  // 3. Bootstrap Organization Defaults (Roles, Permissions, Pipelines, Owner Memberships)
  const org1Roles = await prisma.$transaction(
    (tx) =>
      bootstrapOrganizationDefaults(tx, {
        organizationId: org1.id,
        ownerUserId: mohsin.id,
        ownerName: mohsin.name,
        ownerEmail: mohsin.email,
      }),
    { timeout: 20000 }
  );

  await prisma.$transaction(
    (tx) =>
      bootstrapOrganizationDefaults(tx, {
        organizationId: org2.id,
        ownerUserId: vikram.id,
        ownerName: vikram.name,
        ownerEmail: vikram.email,
      }),
    { timeout: 20000 }
  );

  // 4. Add Organization 1 Members & Employees
  const org1Members = [
    {
      user: aarav,
      role: "MANAGER" as const,
      jobTitle: "Sales Director",
      department: "Sales",
      phone: "+1 (415) 555-0142",
    },
    {
      user: neha,
      role: "MANAGER" as const,
      jobTitle: "Marketing Lead",
      department: "Marketing",
      phone: "+1 (415) 555-0158",
    },
    {
      user: rohan,
      role: "EMPLOYEE" as const,
      jobTitle: "Account Executive",
      department: "Sales",
      phone: "+1 (415) 555-0174",
    },
    {
      user: diya,
      role: "EMPLOYEE" as const,
      jobTitle: "Customer Success Lead",
      department: "Support",
      phone: "+1 (415) 555-0191",
    },
  ];

  for (const m of org1Members) {
    await prisma.organizationMember.upsert({
      where: {
        organizationId_userId: {
          organizationId: org1.id,
          userId: m.user.id,
        },
      },
      update: {
        role: m.role,
        roleId: org1Roles[m.role],
        isActive: true,
      },
      create: {
        organizationId: org1.id,
        userId: m.user.id,
        role: m.role,
        roleId: org1Roles[m.role],
        isActive: true,
      },
    });

    await prisma.employee.upsert({
      where: {
        organizationId_email: {
          organizationId: org1.id,
          email: m.user.email,
        },
      },
      update: {
        userId: m.user.id,
        fullName: m.user.name,
        jobTitle: m.jobTitle,
        department: m.department,
        phone: m.phone,
        roleName: m.role,
        status: "ACTIVE",
      },
      create: {
        organizationId: org1.id,
        userId: m.user.id,
        fullName: m.user.name,
        email: m.user.email,
        phone: m.phone,
        jobTitle: m.jobTitle,
        department: m.department,
        roleName: m.role,
        status: "ACTIVE",
        joiningDate: daysAgo(120),
      },
    });
  }

  const empMohsin = await prisma.employee.findFirstOrThrow({
    where: { organizationId: org1.id, email: mohsin.email },
  });
  const empAarav = await prisma.employee.findFirstOrThrow({
    where: { organizationId: org1.id, email: aarav.email },
  });
  const empNeha = await prisma.employee.findFirstOrThrow({
    where: { organizationId: org1.id, email: neha.email },
  });
  const empRohan = await prisma.employee.findFirstOrThrow({
    where: { organizationId: org1.id, email: rohan.email },
  });
  const empDiya = await prisma.employee.findFirstOrThrow({
    where: { organizationId: org1.id, email: diya.email },
  });

  // Set reporting managers
  await prisma.employee.update({
    where: { id: empRohan.id },
    data: { managerId: empAarav.id },
  });
  await prisma.employee.update({
    where: { id: empDiya.id },
    data: { managerId: empNeha.id },
  });

  // 5. Teams
  const salesTeam = await prisma.team.upsert({
    where: { organizationId_name: { organizationId: org1.id, name: "Enterprise Sales" } },
    update: { managerId: empAarav.id },
    create: {
      organizationId: org1.id,
      name: "Enterprise Sales",
      description: "Inbound & outbound B2B pipeline closing",
      managerId: empAarav.id,
    },
  });

  const growthTeam = await prisma.team.upsert({
    where: { organizationId_name: { organizationId: org1.id, name: "Growth & Retention" } },
    update: { managerId: empNeha.id },
    create: {
      organizationId: org1.id,
      name: "Growth & Retention",
      description: "Lead qualification, onboarding, and renewals",
      managerId: empNeha.id,
    },
  });

  for (const [teamId, employeeId, role] of [
    [salesTeam.id, empAarav.id, "LEAD"],
    [salesTeam.id, empRohan.id, "MEMBER"],
    [growthTeam.id, empNeha.id, "LEAD"],
    [growthTeam.id, empDiya.id, "MEMBER"],
  ] as const) {
    await prisma.teamMember.upsert({
      where: { teamId_employeeId: { teamId, employeeId } },
      update: { role },
      create: { organizationId: org1.id, teamId, employeeId, role },
    });
  }

  // Skip duplicating CRM sample records if already seeded for org1
  const existingLeadCount = await prisma.lead.count({ where: { organizationId: org1.id } });
  if (existingLeadCount === 0) {
    const pipeline = await prisma.pipeline.findFirstOrThrow({
      where: { organizationId: org1.id, isDefault: true },
      include: { stages: { orderBy: { position: "asc" } } },
    });
    const stageBySlug = new Map(pipeline.stages.map((s) => [s.slug, s]));

    // 6. Customers & Contacts
    const customerSeeds = [
      {
        name: "Acme Corporation",
        email: "procurement@acmecorp.io",
        phone: "+1 (212) 555-0188",
        company: "Acme Corporation",
        industry: "Cloud Infrastructure",
        city: "New York",
        state: "NY",
        country: "USA",
        website: "https://acmecorp.io",
        customerType: "ENTERPRISE" as const,
        assignedToId: empAarav.id,
        notes: "Multi-year enterprise CRM rollout across 4 regional hubs.",
      },
      {
        name: "Vertex Cloud Systems",
        email: "ops@vertexcloud.dev",
        phone: "+1 (650) 555-0144",
        company: "Vertex Cloud Systems",
        industry: "Developer Tools",
        city: "San Jose",
        state: "CA",
        country: "USA",
        website: "https://vertexcloud.dev",
        customerType: "MID_MARKET" as const,
        assignedToId: empRohan.id,
        notes: "Expanding seat license from 40 to 120 users in Q1.",
      },
      {
        name: "Beacon HealthTech",
        email: "it@beaconhealth.org",
        phone: "+1 (617) 555-0131",
        company: "Beacon HealthTech",
        industry: "Healthcare SaaS",
        city: "Boston",
        state: "MA",
        country: "USA",
        website: "https://beaconhealth.org",
        customerType: "ENTERPRISE" as const,
        assignedToId: empAarav.id,
        notes: "Strict audit trail and role-based access control requirements.",
      },
      {
        name: "Lumina Retail Group",
        email: "digital@luminaretail.com",
        phone: "+1 (312) 555-0197",
        company: "Lumina Retail Group",
        industry: "E-Commerce",
        city: "Chicago",
        state: "IL",
        country: "USA",
        website: "https://luminaretail.com",
        customerType: "MID_MARKET" as const,
        assignedToId: empNeha.id,
        notes: "Focus on automated follow-up reminders and omnichannel leads.",
      },
      {
        name: "Stratos Logistics",
        email: "hello@stratosfreight.com",
        phone: "+1 (512) 555-0165",
        company: "Stratos Logistics",
        industry: "Supply Chain",
        city: "Austin",
        state: "TX",
        country: "USA",
        website: "https://stratosfreight.com",
        customerType: "SMB" as const,
        assignedToId: empDiya.id,
        notes: "Fast-growing logistics firm onboarding regional dispatch teams.",
      },
      {
        name: "Kinetix AI Labs",
        email: "founders@kinetix.ai",
        phone: "+1 (415) 555-0119",
        company: "Kinetix AI Labs",
        industry: "Artificial Intelligence",
        city: "San Francisco",
        state: "CA",
        country: "USA",
        website: "https://kinetix.ai",
        customerType: "STARTUP" as const,
        assignedToId: empRohan.id,
        notes: "Series A startup scaling outbound enterprise motion.",
      },
    ];

    const createdCustomers = [];
    for (const c of customerSeeds) {
      const created = await prisma.customer.create({
        data: {
          organizationId: org1.id,
          ...c,
        },
      });
      createdCustomers.push(created);
    }

    // Contacts for customers
    await prisma.contact.createMany({
      data: [
        {
          organizationId: org1.id,
          customerId: createdCustomers[0].id,
          firstName: "Elena",
          lastName: "Vance",
          email: "elena.vance@acmecorp.io",
          phone: "+1 (212) 555-0189",
          jobTitle: "VP of Revenue Operations",
          department: "RevOps",
          isPrimary: true,
        },
        {
          organizationId: org1.id,
          customerId: createdCustomers[0].id,
          firstName: "Marcus",
          lastName: "Chen",
          email: "marcus.chen@acmecorp.io",
          phone: "+1 (212) 555-0190",
          jobTitle: "IT Security Director",
          department: "Security",
          isPrimary: false,
        },
        {
          organizationId: org1.id,
          customerId: createdCustomers[1].id,
          firstName: "Priya",
          lastName: "Nair",
          email: "priya.nair@vertexcloud.dev",
          phone: "+1 (650) 555-0145",
          jobTitle: "Head of Sales",
          department: "Sales",
          isPrimary: true,
        },
        {
          organizationId: org1.id,
          customerId: createdCustomers[2].id,
          firstName: "Dr. Hannah",
          lastName: "Brooks",
          email: "h.brooks@beaconhealth.org",
          phone: "+1 (617) 555-0132",
          jobTitle: "Chief Operating Officer",
          department: "Operations",
          isPrimary: true,
        },
        {
          organizationId: org1.id,
          customerId: createdCustomers[3].id,
          firstName: "Lucas",
          lastName: "Meyer",
          email: "lucas@luminaretail.com",
          phone: "+1 (312) 555-0198",
          jobTitle: "Director of Growth",
          department: "Marketing",
          isPrimary: true,
        },
        {
          organizationId: org1.id,
          customerId: createdCustomers[4].id,
          firstName: "Sophia",
          lastName: "Alvarez",
          email: "sophia@stratosfreight.com",
          phone: "+1 (512) 555-0166",
          jobTitle: "Account Manager",
          department: "Customer Success",
          isPrimary: true,
        },
      ],
    });

    // 7. Leads (including a converted lead linked to customer[0])
    const leadSeeds = [
      {
        firstName: "Sarthak",
        lastName: "Patel",
        email: "sarthak.patel@orbitech.io",
        phone: "+1 (415) 555-0201",
        company: "Orbitech Cloud",
        jobTitle: "Head of Engineering",
        source: "WEBSITE" as const,
        industry: "SaaS",
        status: "NEW" as const,
        priority: "HIGH" as const,
        estimatedValue: 24000,
        assignedToId: empAarav.id,
        teamId: salesTeam.id,
        notes: "Interested in Enterprise Plan with SSO and custom roles.",
        createdAt: daysAgo(0, 9),
      },
      {
        firstName: "Riya",
        lastName: "Kapoor",
        email: "riya.kapoor@zenithpay.com",
        phone: "+1 (415) 555-0202",
        company: "ZenithPay",
        jobTitle: "VP Partnerships",
        source: "REFERRAL" as const,
        industry: "FinTech",
        status: "CONTACTED" as const,
        priority: "HIGH" as const,
        estimatedValue: 18500,
        assignedToId: empRohan.id,
        teamId: salesTeam.id,
        notes: "Requested live product demo for 35 sales reps.",
        createdAt: daysAgo(1, 14),
      },
      {
        firstName: "Amit",
        lastName: "Patel",
        email: "amit@meridianbuild.com",
        phone: "+1 (415) 555-0203",
        company: "Meridian Build",
        jobTitle: "Operations Director",
        source: "ADVERTISEMENT" as const,
        industry: "Construction Tech",
        status: "QUALIFIED" as const,
        priority: "MEDIUM" as const,
        estimatedValue: 15000,
        assignedToId: empNeha.id,
        teamId: growthTeam.id,
        notes: "Looking for CRM solution with mobile follow-up tracking.",
        createdAt: daysAgo(2, 11),
      },
      {
        firstName: "Diya",
        lastName: "Shah",
        email: "diya.shah@velocebio.com",
        phone: "+1 (415) 555-0204",
        company: "Veloce Bio",
        jobTitle: "Commercial Lead",
        source: "EMAIL_CAMPAIGN" as const,
        industry: "Biotech",
        status: "NEW" as const,
        priority: "MEDIUM" as const,
        estimatedValue: 12500,
        assignedToId: empDiya.id,
        teamId: growthTeam.id,
        notes: "Pricing inquiry submitted from annual plan campaign.",
        createdAt: daysAgo(3, 16),
      },
      {
        firstName: "Sarah",
        lastName: "Wilson",
        email: "sarah.wilson@cobaltdata.io",
        phone: "+1 (415) 555-0205",
        company: "Cobalt Data",
        jobTitle: "Chief Revenue Officer",
        source: "SOCIAL_MEDIA" as const,
        industry: "Data Analytics",
        status: "PROPOSAL" as const,
        priority: "URGENT" as const,
        estimatedValue: 42000,
        assignedToId: empAarav.id,
        teamId: salesTeam.id,
        notes: "Proposal sent; reviewing annual seat pricing and SLA.",
        createdAt: daysAgo(5, 10),
      },
      {
        firstName: "Rahul",
        lastName: "Sharma",
        email: "rahul@apexmanufacturing.in",
        phone: "+91 98201 44512",
        company: "Apex Manufacturing",
        jobTitle: "Sales Operations Manager",
        source: "DIRECT" as const,
        industry: "Manufacturing",
        status: "NEGOTIATION" as const,
        priority: "HIGH" as const,
        estimatedValue: 29500,
        assignedToId: empRohan.id,
        teamId: salesTeam.id,
        notes: "Evaluating multi-region pipeline reporting.",
        createdAt: daysAgo(7, 13),
      },
      {
        firstName: "Priya",
        lastName: "Mehta",
        email: "priya.mehta@solsticeedu.org",
        phone: "+1 (415) 555-0207",
        company: "Solstice Edu",
        jobTitle: "Admissions Director",
        source: "WEBSITE" as const,
        industry: "EdTech",
        status: "CONTACTED" as const,
        priority: "LOW" as const,
        estimatedValue: 9200,
        assignedToId: empNeha.id,
        teamId: growthTeam.id,
        notes: "Needs enrollment pipeline & automated follow-ups.",
        createdAt: daysAgo(10, 9),
      },
      {
        firstName: "Daniel",
        lastName: "Kerr",
        email: "dkerr@northstarlogistics.co",
        phone: "+1 (415) 555-0208",
        company: "Northstar Logistics",
        jobTitle: "VP Commercial",
        source: "REFERRAL" as const,
        industry: "Logistics",
        status: "QUALIFIED" as const,
        priority: "MEDIUM" as const,
        estimatedValue: 21000,
        assignedToId: empAarav.id,
        teamId: salesTeam.id,
        notes: "Referred by Stratos Logistics.",
        createdAt: daysAgo(14, 15),
      },
      {
        firstName: "Elena",
        lastName: "Vance",
        email: "elena.vance@acmecorp.io",
        phone: "+1 (212) 555-0189",
        company: "Acme Corporation",
        jobTitle: "VP of Revenue Operations",
        source: "REFERRAL" as const,
        industry: "Cloud Infrastructure",
        status: "CONVERTED" as const,
        priority: "HIGH" as const,
        estimatedValue: 48000,
        assignedToId: empAarav.id,
        teamId: salesTeam.id,
        convertedCustomerId: createdCustomers[0].id,
        convertedAt: daysAgo(12, 11),
        notes: "Converted into flagship Enterprise customer.",
        createdAt: daysAgo(28, 10),
      },
      {
        firstName: "Owen",
        lastName: "Mercer",
        email: "owen@halcyonmedia.co",
        phone: "+1 (415) 555-0210",
        company: "Halcyon Media",
        jobTitle: "Founder",
        source: "OTHER" as const,
        industry: "Media",
        status: "LOST" as const,
        priority: "LOW" as const,
        estimatedValue: 6500,
        assignedToId: empDiya.id,
        teamId: growthTeam.id,
        notes: "Deferred CRM purchase until next fiscal year.",
        createdAt: daysAgo(24, 12),
      },
    ];

    const createdLeads = [];
    for (const l of leadSeeds) {
      const lead = await prisma.lead.create({
        data: {
          organizationId: org1.id,
          createdById: empMohsin.id,
          ...l,
        },
      });
      createdLeads.push(lead);
    }

    await prisma.leadNote.createMany({
      data: [
        {
          organizationId: org1.id,
          leadId: createdLeads[0].id,
          authorId: empAarav.id,
          content: "Discovery call confirmed budget approval for Q4 rollout.",
        },
        {
          organizationId: org1.id,
          leadId: createdLeads[4].id,
          authorId: empAarav.id,
          content: "Shared SOC2 compliance pack and enterprise MSA draft.",
        },
      ],
    });

    await prisma.leadActivity.createMany({
      data: [
        {
          organizationId: org1.id,
          leadId: createdLeads[0].id,
          actorId: empAarav.id,
          type: "CREATED",
          description: "Lead captured via Website demo request",
        },
        {
          organizationId: org1.id,
          leadId: createdLeads[4].id,
          actorId: empAarav.id,
          type: "STAGE_CHANGE",
          description: "Moved lead to Proposal stage",
        },
      ],
    });

    // 8. Deals across all stages + historical closed won deals for rich Sales Analytics charts
    const dealSeeds = [
      {
        title: "Acme Corp — Global CRM License",
        value: 32000,
        customerId: createdCustomers[0].id,
        leadId: createdLeads[8].id,
        assignedToId: empAarav.id,
        stageSlug: "closed-won",
        status: "WON" as const,
        probability: 100,
        closedAt: daysAgo(1, 16),
        createdAt: daysAgo(25, 10),
        expectedCloseDate: daysAgo(1, 16),
      },
      {
        title: "Beacon HealthTech — Security Suite",
        value: 26500,
        customerId: createdCustomers[2].id,
        assignedToId: empAarav.id,
        stageSlug: "closed-won",
        status: "WON" as const,
        probability: 100,
        closedAt: daysAgo(3, 15),
        createdAt: daysAgo(30, 10),
        expectedCloseDate: daysAgo(3, 15),
      },
      {
        title: "Vertex Cloud — Seat Expansion",
        value: 22000,
        customerId: createdCustomers[1].id,
        assignedToId: empRohan.id,
        stageSlug: "closed-won",
        status: "WON" as const,
        probability: 100,
        closedAt: daysAgo(6, 14),
        createdAt: daysAgo(22, 10),
        expectedCloseDate: daysAgo(6, 14),
      },
      {
        title: "Lumina Retail — Omnichannel Add-on",
        value: 19500,
        customerId: createdCustomers[3].id,
        assignedToId: empNeha.id,
        stageSlug: "closed-won",
        status: "WON" as const,
        probability: 100,
        closedAt: daysAgo(11, 17),
        createdAt: daysAgo(35, 10),
        expectedCloseDate: daysAgo(11, 17),
      },
      {
        title: "Stratos Logistics — Fleet CRM Rollout",
        value: 14500,
        customerId: createdCustomers[4].id,
        assignedToId: empDiya.id,
        stageSlug: "closed-won",
        status: "WON" as const,
        probability: 100,
        closedAt: daysAgo(16, 12),
        createdAt: daysAgo(40, 10),
        expectedCloseDate: daysAgo(16, 12),
      },
      {
        title: "Kinetix AI — Annual Growth Plan",
        value: 10500,
        customerId: createdCustomers[5].id,
        assignedToId: empRohan.id,
        stageSlug: "closed-won",
        status: "WON" as const,
        probability: 100,
        closedAt: daysAgo(21, 11),
        createdAt: daysAgo(45, 10),
        expectedCloseDate: daysAgo(21, 11),
      },
      {
        title: "Cobalt Data — Enterprise Deployment",
        value: 42000,
        leadId: createdLeads[4].id,
        assignedToId: empAarav.id,
        stageSlug: "proposal-sent",
        status: "OPEN" as const,
        probability: 65,
        expectedCloseDate: hoursFromNow(240),
        createdAt: daysAgo(5, 11),
      },
      {
        title: "Apex Manufacturing — Pipeline Suite",
        value: 29500,
        leadId: createdLeads[5].id,
        assignedToId: empRohan.id,
        stageSlug: "negotiation",
        status: "OPEN" as const,
        probability: 85,
        expectedCloseDate: hoursFromNow(140),
        createdAt: daysAgo(7, 14),
      },
      {
        title: "Orbitech Cloud — Core Platform",
        value: 24000,
        leadId: createdLeads[0].id,
        assignedToId: empAarav.id,
        stageSlug: "new-lead",
        status: "OPEN" as const,
        probability: 10,
        expectedCloseDate: hoursFromNow(480),
        createdAt: daysAgo(0, 10),
      },
      {
        title: "ZenithPay — Sales Enablement",
        value: 18500,
        leadId: createdLeads[1].id,
        assignedToId: empRohan.id,
        stageSlug: "contacted",
        status: "OPEN" as const,
        probability: 25,
        expectedCloseDate: hoursFromNow(360),
        createdAt: daysAgo(1, 15),
      },
      {
        title: "Northstar Logistics — Regional CRM",
        value: 21000,
        leadId: createdLeads[7].id,
        assignedToId: empNeha.id,
        stageSlug: "qualified",
        status: "OPEN" as const,
        probability: 45,
        expectedCloseDate: hoursFromNow(300),
        createdAt: daysAgo(9, 10),
      },
      {
        title: "Halcyon Media — Starter Plan",
        value: 6500,
        leadId: createdLeads[9].id,
        assignedToId: empDiya.id,
        stageSlug: "closed-lost",
        status: "LOST" as const,
        probability: 0,
        closedAt: daysAgo(8, 16),
        createdAt: daysAgo(24, 10),
      },
    ];

    const createdDeals = [];
    for (let i = 0; i < dealSeeds.length; i += 1) {
      const d = dealSeeds[i];
      const stage = stageBySlug.get(d.stageSlug)!;
      const deal = await prisma.deal.create({
        data: {
          organizationId: org1.id,
          pipelineId: pipeline.id,
          stageId: stage.id,
          title: d.title,
          value: d.value,
          customerId: d.customerId ?? null,
          leadId: d.leadId ?? null,
          assignedToId: d.assignedToId,
          probability: d.probability,
          status: d.status,
          position: i,
          expectedCloseDate: d.expectedCloseDate ?? null,
          closedAt: d.closedAt ?? null,
          createdAt: d.createdAt,
        },
      });
      createdDeals.push(deal);

      await prisma.dealActivity.create({
        data: {
          organizationId: org1.id,
          dealId: deal.id,
          actorId: d.assignedToId,
          type: d.status === "WON" ? "WON" : "CREATED",
          description:
            d.status === "WON"
              ? `Deal closed won for $${d.value.toLocaleString()}`
              : `Deal created in ${stage.name}`,
          toStageId: stage.id,
          createdAt: d.closedAt ?? d.createdAt,
        },
      });
    }

    // 9. Tasks (pending, in progress, completed, and overdue)
    await prisma.task.createMany({
      data: [
        {
          organizationId: org1.id,
          title: "Finalize Cobalt Data enterprise pricing deck",
          description: "Include volume discount tiers and SLA terms.",
          assignedToId: empAarav.id,
          createdById: empMohsin.id,
          dueDate: hoursFromNow(18),
          priority: "URGENT",
          status: "IN_PROGRESS",
          leadId: createdLeads[4].id,
          dealId: createdDeals[6].id,
        },
        {
          organizationId: org1.id,
          title: "Prepare Apex Manufacturing procurement contract",
          description: "Coordinate legal redlines before Friday sign-off.",
          assignedToId: empRohan.id,
          createdById: empAarav.id,
          dueDate: hoursFromNow(-12), // Overdue
          priority: "HIGH",
          status: "PENDING",
          leadId: createdLeads[5].id,
          dealId: createdDeals[7].id,
        },
        {
          organizationId: org1.id,
          title: "Onboard Beacon HealthTech security admins",
          description: "Verify role permission matrix and audit logs.",
          assignedToId: empDiya.id,
          createdById: empNeha.id,
          dueDate: hoursFromNow(36),
          priority: "HIGH",
          status: "PENDING",
          customerId: createdCustomers[2].id,
        },
        {
          organizationId: org1.id,
          title: "Send ZenithPay interactive product walkthrough",
          description: "Share recorded Loom & staging sandbox.",
          assignedToId: empRohan.id,
          createdById: empAarav.id,
          dueDate: hoursFromNow(8),
          priority: "MEDIUM",
          status: "IN_PROGRESS",
          leadId: createdLeads[1].id,
        },
        {
          organizationId: org1.id,
          title: "Audit Q4 lead attribution UTM sources",
          description: "Reconcile social vs email campaign conversions.",
          assignedToId: empNeha.id,
          createdById: empMohsin.id,
          dueDate: hoursFromNow(-24), // Overdue
          priority: "MEDIUM",
          status: "PENDING",
        },
        {
          organizationId: org1.id,
          title: "Complete Acme Corp quarterly business review",
          description: "Reviewed adoption KPIs and seat utilization.",
          assignedToId: empAarav.id,
          createdById: empMohsin.id,
          dueDate: daysAgo(2),
          completedAt: daysAgo(2),
          priority: "MEDIUM",
          status: "COMPLETED",
          customerId: createdCustomers[0].id,
        },
      ],
    });

    // 10. Follow-Ups (Upcoming, Due, Overdue, Completed)
    await prisma.followUp.createMany({
      data: [
        {
          organizationId: org1.id,
          title: "Follow up on proposal with Sarah Wilson",
          type: "PHONE_CALL",
          status: "SCHEDULED",
          priority: "URGENT",
          scheduledAt: hoursFromNow(2),
          notes: "Confirm legal review feedback and target signing date.",
          leadId: createdLeads[4].id,
          assignedToId: empAarav.id,
          createdById: empMohsin.id,
        },
        {
          organizationId: org1.id,
          title: "Product demo check-in with Rahul Sharma",
          type: "DEMO",
          status: "SCHEDULED",
          priority: "HIGH",
          scheduledAt: hoursFromNow(5),
          notes: "Walk through custom pipeline stages and CSV exports.",
          leadId: createdLeads[5].id,
          assignedToId: empRohan.id,
          createdById: empAarav.id,
        },
        {
          organizationId: org1.id,
          title: "Discuss pricing with Amit Patel",
          type: "MEETING",
          status: "SCHEDULED",
          priority: "MEDIUM",
          scheduledAt: hoursFromNow(26),
          notes: "Compare Mid-Market vs Enterprise tier features.",
          leadId: createdLeads[2].id,
          assignedToId: empNeha.id,
          createdById: empNeha.id,
        },
        {
          organizationId: org1.id,
          title: "Renewal pulse check with Acme Corporation",
          type: "EMAIL",
          status: "SCHEDULED",
          priority: "MEDIUM",
          scheduledAt: hoursFromNow(-6), // Overdue
          notes: "Confirm additional 25 team seats for Q1.",
          customerId: createdCustomers[0].id,
          assignedToId: empDiya.id,
          createdById: empMohsin.id,
        },
        {
          organizationId: org1.id,
          title: "Onboarding WhatsApp check-in with Stratos Logistics",
          type: "WHATSAPP",
          status: "COMPLETED",
          priority: "LOW",
          scheduledAt: daysAgo(1),
          completedAt: daysAgo(1),
          reminderSent: true,
          notes: "All 12 dispatchers onboarded successfully.",
          customerId: createdCustomers[4].id,
          assignedToId: empDiya.id,
          createdById: empDiya.id,
        },
      ],
    });

    // 11. Notifications
    await prisma.notification.createMany({
      data: [
        {
          organizationId: org1.id,
          userId: mohsin.id,
          type: "DEAL_STAGE_CHANGED",
          title: "Deal Closed Won: Acme Corp ($32,000)",
          message: "Aarav Shah closed Acme Corp — Global CRM License.",
          link: "/deals",
          isRead: false,
          createdAt: daysAgo(0, 8),
        },
        {
          organizationId: org1.id,
          userId: mohsin.id,
          type: "LEAD_ASSIGNED",
          title: "New High-Priority Lead: Sarthak Patel",
          message: "Orbitech Cloud requested an Enterprise Plan walkthrough.",
          link: `/leads/${createdLeads[0].id}`,
          isRead: false,
          createdAt: daysAgo(0, 9),
        },
        {
          organizationId: org1.id,
          userId: mohsin.id,
          type: "FOLLOWUP_REMINDER",
          title: "Follow-up Due Soon: Sarah Wilson",
          message: "Proposal follow-up call scheduled today.",
          link: "/follow-ups",
          isRead: false,
          createdAt: daysAgo(0, 9),
        },
        {
          organizationId: org1.id,
          userId: aarav.id,
          type: "TASK_ASSIGNED",
          title: "Urgent Task: Cobalt Data pricing deck",
          message: "Assigned by Mohsin Momin.",
          link: "/tasks",
          isRead: false,
          createdAt: daysAgo(0, 8),
        },
      ],
    });

    // 12. Activity Logs
    await prisma.activityLog.createMany({
      data: [
        {
          organizationId: org1.id,
          actorId: aarav.id,
          actorName: aarav.name,
          action: "lead.create",
          entityType: "Lead",
          entityId: createdLeads[0].id,
          summary: "New lead added: Sarthak Patel (Orbitech Cloud)",
          createdAt: daysAgo(0, 9),
        },
        {
          organizationId: org1.id,
          actorId: aarav.id,
          actorName: aarav.name,
          action: "deal.won",
          entityType: "Deal",
          entityId: createdDeals[0].id,
          summary: "Deal closed: $32,000 (Acme Corporation)",
          createdAt: daysAgo(0, 8),
        },
        {
          organizationId: org1.id,
          actorId: rohan.id,
          actorName: rohan.name,
          action: "followup.schedule",
          entityType: "FollowUp",
          summary: "Follow-up scheduled with Rahul Sharma",
          createdAt: daysAgo(0, 7),
        },
        {
          organizationId: org1.id,
          actorId: mohsin.id,
          actorName: mohsin.name,
          action: "employee.update",
          entityType: "Employee",
          entityId: empNeha.id,
          summary: "Team lead updated: Neha Patel (Growth & Retention)",
          createdAt: daysAgo(1, 15),
        },
      ],
    });
  }

  // 13. Seed isolated sample data in Org 2 (NovaPulse Dynamics) for Multi-Tenant testing
  const existingOrg2Leads = await prisma.lead.count({ where: { organizationId: org2.id } });
  if (existingOrg2Leads === 0) {
    const empVikram = await prisma.employee.findFirstOrThrow({
      where: { organizationId: org2.id, email: vikram.email },
    });
    const org2Pipeline = await prisma.pipeline.findFirstOrThrow({
      where: { organizationId: org2.id, isDefault: true },
      include: { stages: { orderBy: { position: "asc" } } },
    });

    const org2Customer = await prisma.customer.create({
      data: {
        organizationId: org2.id,
        name: "Solarix FinTech",
        email: "accounts@solarix.fin",
        company: "Solarix FinTech",
        industry: "Payments",
        customerType: "ENTERPRISE",
        assignedToId: empVikram.id,
      },
    });

    await prisma.lead.create({
      data: {
        organizationId: org2.id,
        firstName: "Kabir",
        lastName: "Verma",
        email: "kabir@novapulse-prospect.io",
        company: "Helios Pay",
        source: "DIRECT",
        status: "QUALIFIED",
        priority: "HIGH",
        estimatedValue: 55000,
        assignedToId: empVikram.id,
        createdById: empVikram.id,
        notes: "Confidential Org 2 prospect — must never leak to Org 1.",
      },
    });

    await prisma.deal.create({
      data: {
        organizationId: org2.id,
        title: "Solarix Payment Gateway Deal",
        value: 75000,
        customerId: org2Customer.id,
        assignedToId: empVikram.id,
        pipelineId: org2Pipeline.id,
        stageId: org2Pipeline.stages[2].id,
        probability: 45,
        status: "OPEN",
      },
    });
  }

  console.log("Seed completed successfully!");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
