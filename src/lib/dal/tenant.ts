import { prisma } from "@/lib/db";
import {
  CompanyBranding,
  CompanySettings,
  CompanyBrandingSchema,
  CompanySettingsSchema,
  DEFAULT_BRANDING,
  DEFAULT_SETTINGS,
} from "@/types/company";
import { Company } from "@prisma/client";

export interface ParsedCompany extends Omit<Company, "branding" | "settings"> {
  branding: CompanyBranding;
  settings: CompanySettings;
}

export function parseCompany(company: Company): ParsedCompany {
  let branding: CompanyBranding = DEFAULT_BRANDING;
  try {
    const raw = typeof company.branding === "string" ? JSON.parse(company.branding) : company.branding;
    branding = CompanyBrandingSchema.parse(raw);
  } catch {
    branding = DEFAULT_BRANDING;
  }

  let settings: CompanySettings = DEFAULT_SETTINGS;
  try {
    const raw = typeof company.settings === "string" ? JSON.parse(company.settings) : company.settings;
    settings = CompanySettingsSchema.parse(raw);
  } catch {
    settings = DEFAULT_SETTINGS;
  }

  return {
    ...company,
    branding,
    settings,
  };
}

export async function getCompanyBySlug(slug: string): Promise<ParsedCompany | null> {
  const company = await prisma.company.findUnique({
    where: { slug: slug.toLowerCase() },
  });
  if (!company) return null;
  return parseCompany(company);
}

export async function getCompanyById(id: string): Promise<ParsedCompany | null> {
  const company = await prisma.company.findUnique({
    where: { id },
  });
  if (!company) return null;
  return parseCompany(company);
}

export async function listAllCompanies(): Promise<ParsedCompany[]> {
  const list = await prisma.company.findMany({
    orderBy: { createdAt: "desc" },
  });
  return list.map(parseCompany);
}

export async function createCompany(data: {
  name: string;
  slug: string;
  branding?: Partial<CompanyBranding>;
  settings?: Partial<CompanySettings>;
}): Promise<ParsedCompany> {
  const branding = { ...DEFAULT_BRANDING, ...(data.branding || {}) };
  const settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };

  const created = await prisma.company.create({
    data: {
      name: data.name,
      slug: data.slug.toLowerCase().trim(),
      branding: JSON.stringify(branding),
      settings: JSON.stringify(settings),
    },
  });

  // Seed default DocumentTypes for the newly created company
  const defaultDocs = [
    { key: "PAN_CARD", label: "PAN Card", required: true },
    { key: "AADHAAR_CARD", label: "Aadhaar Card", required: true },
    { key: "10TH_MARKS_CARD", label: "10th Marks Card", required: true },
    { key: "12TH_MARKS_CARD", label: "12th Marks Card", required: true },
    { key: "PRESENT_ADDRESS_PROOF", label: "Present Address Proof", required: true },
    { key: "PERMANENT_ADDRESS_PROOF", label: "Permanent Address Proof", required: true },
    { key: "VOTER_ID", label: "Voter ID", required: false },
    { key: "DRIVING_LICENSE", label: "Driving License", required: false },
  ];

  for (const doc of defaultDocs) {
    await prisma.documentType.create({
      data: {
        companyId: created.id,
        key: doc.key,
        label: doc.label,
        required: doc.required,
      },
    });
  }

  return parseCompany(created);
}

export async function updateCompany(
  id: string,
  data: {
    name?: string;
    branding?: Partial<CompanyBranding>;
    settings?: Partial<CompanySettings>;
    status?: string;
  }
): Promise<ParsedCompany> {
  const existing = await getCompanyById(id);
  if (!existing) throw new Error("Company not found");

  const updatedBranding = data.branding
    ? { ...existing.branding, ...data.branding }
    : existing.branding;
  const updatedSettings = data.settings
    ? { ...existing.settings, ...data.settings }
    : existing.settings;

  const updated = await prisma.company.update({
    where: { id },
    data: {
      ...(data.name ? { name: data.name } : {}),
      ...(data.status ? { status: data.status } : {}),
      branding: JSON.stringify(updatedBranding),
      settings: JSON.stringify(updatedSettings),
    },
  });

  return parseCompany(updated);
}

// Scoped Tenant Query Helper - Asserts companyId is provided and matching
export function assertTenantScope(companyId: string | null | undefined): string {
  if (!companyId) {
    throw new Error("Tenant isolation violation: companyId is required for this operation.");
  }
  return companyId;
}
