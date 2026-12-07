import Papa from "papaparse";
import { prisma } from "@/lib/db";
import { createCandidate } from "@/lib/dal/users";

export interface CsvCandidateRow {
  name: string;
  email: string;
  phone?: string;
  jobTrack: string;
  candidateId?: string;
  joiningDate?: string;
}

export interface RowValidationResult {
  rowNumber: number;
  data: CsvCandidateRow;
  isValid: boolean;
  errors: string[];
}

export interface CsvPreviewResult {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  errorCount: number; // For frontend compatibility
  validRows: CsvCandidateRow[]; // For frontend commit
  errors: Array<{ row: number; message: string }>; // For frontend issue display
  rows: RowValidationResult[];
}

/**
 * Normalizes header keys to standard format
 */
function normalizeHeader(header: string): string {
  const clean = header.replace(/^\uFEFF/, "").trim().toLowerCase();
  if (clean === "name" || clean === "candidate name" || clean === "candidatename" || clean === "full name") {
    return "name";
  }
  if (clean === "email" || clean === "email address" || clean === "candidate email" || clean === "emailaddress") {
    return "email";
  }
  if (clean === "phone" || clean === "phone number" || clean === "mobile" || clean === "contact") {
    return "phone";
  }
  if (clean === "jobtrack" || clean === "job track" || clean === "track" || clean === "department") {
    return "jobTrack";
  }
  if (clean === "candidateid" || clean === "candidate id" || clean === "employee id" || clean === "empid") {
    return "candidateId";
  }
  if (clean === "joiningdate" || clean === "joining date" || clean === "start date" || clean === "doj") {
    return "joiningDate";
  }
  return clean;
}

export async function validateCandidateCsv(
  csvContent: string,
  companyId: string
): Promise<CsvPreviewResult> {
  if (!csvContent || !csvContent.trim()) {
    throw new Error("CSV file is empty.");
  }

  // Strip UTF-8 BOM if present
  const cleanedContent = csvContent.replace(/^\uFEFF/, "");

  const parsed = Papa.parse<Record<string, string>>(cleanedContent, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => normalizeHeader(h),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`Failed to parse CSV: ${parsed.errors[0].message}`);
  }

  // Validate headers upfront
  const headers = parsed.meta.fields || [];
  const missingHeaders: string[] = [];
  if (!headers.includes("name")) missingHeaders.push("name");
  if (!headers.includes("email")) missingHeaders.push("email");
  if (!headers.includes("jobTrack")) missingHeaders.push("jobTrack");

  if (missingHeaders.length > 0) {
    throw new Error(
      `CSV is missing required header(s): [${missingHeaders.join(", ")}]. Expected columns: name, email, jobTrack, phone, candidateId, joiningDate.`
    );
  }

  // Fetch company job tracks
  const tracks = await prisma.jobTrack.findMany({
    where: { companyId, archived: false },
  });
  const trackNameMap = new Map(tracks.map((t) => [t.name.toLowerCase().trim(), t.id]));

  // Fetch existing company user emails
  const existingUsers = await prisma.user.findMany({
    where: { companyId },
    select: { email: true },
  });
  const existingEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));

  const seenInCsv = new Set<string>();
  const validationResults: RowValidationResult[] = [];
  const validRows: CsvCandidateRow[] = [];
  const flatErrors: Array<{ row: number; message: string }> = [];

  parsed.data.forEach((rawRow, index) => {
    const rowNumber = index + 2; // +1 for 0-index, +1 for header
    const errors: string[] = [];

    const name = rawRow.name ? String(rawRow.name).trim() : "";
    const email = rawRow.email ? String(rawRow.email).trim().toLowerCase() : "";
    const phone = rawRow.phone ? String(rawRow.phone).trim() : undefined;
    const trackName = rawRow.jobTrack ? String(rawRow.jobTrack).trim() : "";
    const candidateId = rawRow.candidateId ? String(rawRow.candidateId).trim() : undefined;
    const joiningDate = rawRow.joiningDate ? String(rawRow.joiningDate).trim() : undefined;

    if (!name) {
      errors.push("Candidate name is required.");
    }

    if (!email) {
      errors.push("Email is required.");
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push("Invalid email format.");
    } else if (existingEmails.has(email)) {
      errors.push(`Email "${email}" is already registered in this company.`);
    } else if (seenInCsv.has(email)) {
      errors.push(`Duplicate email "${email}" repeated in CSV.`);
    } else {
      seenInCsv.add(email);
    }

    if (!trackName) {
      errors.push("Job track is required.");
    } else if (!trackNameMap.has(trackName.toLowerCase())) {
      const available = Array.from(tracks.map((t) => t.name)).join(", ");
      errors.push(`Unknown track "${trackName}". Available: [${available}]`);
    }

    if (joiningDate) {
      const d = new Date(joiningDate);
      if (isNaN(d.getTime())) {
        errors.push("Joining date must be a valid date format (e.g. YYYY-MM-DD).");
      }
    }

    const rowData: CsvCandidateRow = {
      name,
      email,
      phone,
      jobTrack: trackName,
      candidateId,
      joiningDate,
    };

    const isValid = errors.length === 0;

    if (isValid) {
      validRows.push(rowData);
    } else {
      for (const err of errors) {
        flatErrors.push({ row: rowNumber, message: err });
      }
    }

    validationResults.push({
      rowNumber,
      data: rowData,
      isValid,
      errors,
    });
  });

  const validCount = validRows.length;
  const invalidCount = validationResults.length - validCount;

  return {
    totalRows: validationResults.length,
    validCount,
    invalidCount,
    errorCount: invalidCount,
    validRows,
    errors: flatErrors,
    rows: validationResults,
  };
}

export async function commitCandidateCsv(
  validRows: CsvCandidateRow[],
  companyId: string,
  actorEmail: string
) {
  const tracks = await prisma.jobTrack.findMany({
    where: { companyId },
  });
  const trackNameMap = new Map(tracks.map((t) => [t.name.toLowerCase().trim(), t.id]));

  const createdUsers = [];
  const errors = [];
  const seenEmails = new Set<string>();

  for (const row of validRows) {
    const rawEmail = row.email ? String(row.email).trim().toLowerCase() : "";
    const rawName = row.name ? String(row.name).trim() : "";

    if (!rawEmail || !rawName) {
      errors.push({ email: rawEmail || "unknown", error: "Name and email are required." });
      continue;
    }

    if (seenEmails.has(rawEmail)) {
      errors.push({ email: rawEmail, error: `Duplicate email "${rawEmail}" within commit batch.` });
      continue;
    }
    seenEmails.add(rawEmail);

    try {
      const trackId = row.jobTrack ? trackNameMap.get(row.jobTrack.toLowerCase().trim()) : undefined;
      const res = await createCandidate({
        companyId,
        name: rawName,
        email: rawEmail,
        phone: row.phone ? String(row.phone).trim() : undefined,
        jobTrackId: trackId,
        candidateId: row.candidateId ? String(row.candidateId).trim() : undefined,
        joiningDate: row.joiningDate,
        createdBy: actorEmail,
      });
      createdUsers.push(res.user);
    } catch (err: any) {
      errors.push({ email: rawEmail, error: err.message });
    }
  }

  return {
    success: true,
    createdCount: createdUsers.length,
    failedCount: errors.length,
    errors,
  };
}

export function generateCsvTemplate(): string {
  const headers = ["name", "email", "phone", "jobTrack", "candidateId", "joiningDate"];
  const sampleRows = [
    ["Arjun Sharma", "arjun.sharma@example.com", "+91 9876543210", "Software Development", "CAND-1001", "2026-12-01"],
    ["Priya Nair", "priya.nair@example.com", "+91 9123456780", "Product Marketing", "CAND-1002", "2026-12-05"],
  ];
  return Papa.unparse({ fields: headers, data: sampleRows });
}
