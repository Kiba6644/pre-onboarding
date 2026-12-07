import ExcelJS from "exceljs";
import { prisma } from "@/lib/db";
import { assertTenantScope, getCompanyById } from "@/lib/dal/tenant";

export interface ExcelExportOptions {
  jobTrackId?: string;
  dateFrom?: Date | string;
  dateTo?: Date | string;
  candidateIds?: string[];
}

/**
 * Converts standard hex color string (e.g. #0E4E4D or #fff) to ExcelJS 8-character ARGB hex
 */
function hexToArgb(hex: string, fallback = "FF0E4E4D"): string {
  if (!hex) return fallback;
  let clean = hex.replace(/^#/, "").trim();
  if (clean.length === 3) {
    clean = clean.split("").map((c) => c + c).join("");
  }
  if (clean.length === 6) {
    return "FF" + clean.toUpperCase();
  }
  if (clean.length === 8) {
    return clean.toUpperCase();
  }
  return fallback;
}

/**
 * Formats duration in seconds to standard M:SS or H:MM:SS string
 */
function formatDuration(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || isNaN(sec)) return "N/A";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return `${h}h ${remM}m ${s}s`;
  }
  return `${m}m ${s < 10 ? "0" : ""}${s}s`;
}

/**
 * Generates a polished, multi-tab Excel workbook using ExcelJS
 */
export async function generateCandidatesExcel(
  companyId: string,
  options?: ExcelExportOptions
): Promise<Buffer> {
  assertTenantScope(companyId);

  const company = await getCompanyById(companyId);
  if (!company) {
    throw new Error(`Company ${companyId} not found`);
  }

  const primaryColor = company.branding?.primaryColor || "#0E4E4D";
  const headerFillArgb = hexToArgb(primaryColor, "FF0E4E4D");
  const headerFontColor = "FFFFFFFF";
  const passMark = company.settings?.passMark ?? 85;

  // Build candidate query filter
  const candidateWhere: any = {
    companyId,
    role: "USER",
  };

  if (options?.candidateIds && options.candidateIds.length > 0) {
    candidateWhere.id = { in: options.candidateIds };
  } else {
    if (options?.jobTrackId && options.jobTrackId !== "ALL") {
      candidateWhere.jobTrackId = options.jobTrackId;
    }
    if (options?.dateFrom || options?.dateTo) {
      candidateWhere.createdAt = {};
      if (options.dateFrom) {
        candidateWhere.createdAt.gte = new Date(options.dateFrom);
      }
      if (options.dateTo) {
        const end = new Date(options.dateTo);
        end.setHours(23, 59, 59, 999);
        candidateWhere.createdAt.lte = end;
      }
    }
  }

  // Fetch candidates and job tracks
  const [candidates, jobTracks] = await Promise.all([
    prisma.user.findMany({
      where: candidateWhere,
      orderBy: { name: "asc" },
      include: {
        jobTrack: {
          include: {
            moduleTracks: {
              include: {
                module: {
                  include: {
                    lessons: {
                      select: { id: true },
                    },
                  },
                },
              },
            },
          },
        },
        lessonProgress: true,
        attempts: {
          orderBy: { number: "asc" },
          include: {
            answers: {
              include: {
                question: true,
              },
            },
          },
        },
        documents: {
          include: {
            documentType: true,
          },
        },
        offerLetters: {
          orderBy: { version: "desc" },
          take: 1,
        },
      },
    }),
    prisma.jobTrack.findMany({
      where: { companyId },
      include: {
        moduleTracks: {
          include: {
            module: {
              include: {
                lessons: {
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  // Compute total lessons per job track
  const trackLessonsCount = new Map<string, number>();
  for (const track of jobTracks) {
    let count = 0;
    for (const mt of track.moduleTracks) {
      count += mt.module.lessons.length;
    }
    trackLessonsCount.set(track.id, count);
  }

  // Initialize Excel Workbook
  const workbook = new ExcelJS.Workbook();
  workbook.creator = `${company.name} Pre-Onboarding Portal`;
  workbook.lastModifiedBy = "Automated System";
  workbook.created = new Date();
  workbook.modified = new Date();

  // -------------------------------------------------------------
  // SHEET 1: Candidates Summary
  // -------------------------------------------------------------
  const summarySheet = workbook.addWorksheet("Candidates Summary", {
    views: [{ showGridLines: true, state: "frozen", ySplit: 1 }],
  });

  // Define Columns
  summarySheet.columns = [
    { header: "Candidate Name", key: "name", width: 26 },
    { header: "Email Address", key: "email", width: 30 },
    { header: "Candidate ID", key: "candidateId", width: 16 },
    { header: "Job Track", key: "track", width: 24 },
    { header: "Training Progress %", key: "trainingProgress", width: 20 },
    { header: "Assessment Best Score %", key: "bestScore", width: 24 },
    { header: "Attempts Used", key: "attemptsUsed", width: 16 },
    { header: "Status (Passed/Failed)", key: "status", width: 22 },
    { header: "Documents Verified Count", key: "docsVerified", width: 25 },
    { header: "Offer Letter Status", key: "offerStatus", width: 20 },
    { header: "Joining Date", key: "joiningDate", width: 16 },
  ];

  // Style Header Row
  const headerRow1 = summarySheet.getRow(1);
  headerRow1.height = 30;
  headerRow1.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: headerFillArgb },
    };
    cell.font = {
      name: "Segoe UI",
      size: 10,
      bold: true,
      color: { argb: headerFontColor },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "medium", color: { argb: "FF94A3B8" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  // Populate Data Rows
  for (const c of candidates) {
    const totalLessons = c.jobTrackId ? trackLessonsCount.get(c.jobTrackId) || 0 : 0;
    const completedLessons = c.lessonProgress.filter((p) => p.status === "COMPLETED").length;
    const progressRate = totalLessons > 0 ? completedLessons / totalLessons : (completedLessons > 0 ? 1.0 : 0);

    const bestScorePct = c.attempts.reduce((max, a) => Math.max(max, a.scorePct ?? 0), 0);
    const hasPassed = c.attempts.some((a) => a.passed || (a.scorePct ?? 0) >= passMark);
    const verifiedDocsCount = c.documents.filter((d) => d.status === "VERIFIED").length;

    let offerStatus = "Not Issued";
    if (c.offerLetters.length > 0) {
      offerStatus = c.offerLetters[0].acknowledgedAt ? "Acknowledged" : "Issued";
    }

    const row = summarySheet.addRow({
      name: c.name,
      email: c.email,
      candidateId: c.candidateId || "N/A",
      track: c.jobTrack?.name || "Unassigned",
      trainingProgress: progressRate, // numeric for format '0.0%'
      bestScore: c.attempts.length > 0 ? bestScorePct / 100 : 0, // numeric for '0.0%'
      attemptsUsed: c.attempts.length,
      status: hasPassed ? "Passed" : c.attempts.length > 0 ? "Failed" : "Not Attempted",
      docsVerified: verifiedDocsCount,
      offerStatus,
      joiningDate: c.joiningDate ? c.joiningDate.toISOString().split("T")[0] : "TBD",
    });

    row.height = 22;

    // Apply borders and custom alignments/formats
    row.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
      cell.font = { name: "Segoe UI", size: 9.5 };

      // Training progress % format
      if (colNumber === 5) {
        cell.numFmt = "0.0%";
        cell.alignment = { vertical: "middle", horizontal: "right" };
      }
      // Best score % format
      else if (colNumber === 6) {
        cell.numFmt = "0.0%";
        cell.alignment = { vertical: "middle", horizontal: "right" };
      }
      // Attempts used
      else if (colNumber === 7) {
        cell.numFmt = "#,##0";
        cell.alignment = { vertical: "middle", horizontal: "center" };
      }
      // Status badge column
      else if (colNumber === 8) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
        if (cell.value === "Passed") {
          cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF166534" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
        } else if (cell.value === "Failed") {
          cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF991B1B" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
        }
      }
      // Docs verified
      else if (colNumber === 9) {
        cell.numFmt = "#,##0";
        cell.alignment = { vertical: "middle", horizontal: "center" };
      }
      // Offer status & Joining date
      else if (colNumber >= 10) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }
    });
  }

  // -------------------------------------------------------------
  // SHEET 2: Assessment Attempts Detail
  // -------------------------------------------------------------
  const detailSheet = workbook.addWorksheet("Assessment Attempts Detail", {
    views: [{ showGridLines: true, state: "frozen", ySplit: 1 }],
  });

  detailSheet.columns = [
    { header: "Candidate Name", key: "candidateName", width: 25 },
    { header: "Candidate Email", key: "candidateEmail", width: 28 },
    { header: "Job Track", key: "jobTrack", width: 22 },
    { header: "Attempt Number", key: "attemptNumber", width: 16 },
    { header: "Started At", key: "startedAt", width: 20 },
    { header: "Submitted At", key: "submittedAt", width: 20 },
    { header: "Duration", key: "duration", width: 16 },
    { header: "Score %", key: "scorePct", width: 16 },
    { header: "Passed / Failed", key: "passed", width: 18 },
    { header: "Status", key: "status", width: 18 },
    { header: "AI Grading Review / Feedback", key: "aiReview", width: 55 },
  ];

  // Style Header Row for Sheet 2
  const headerRow2 = detailSheet.getRow(1);
  headerRow2.height = 30;
  headerRow2.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: headerFillArgb },
    };
    cell.font = {
      name: "Segoe UI",
      size: 10,
      bold: true,
      color: { argb: headerFontColor },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "medium", color: { argb: "FF94A3B8" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  // Populate Detail Rows
  for (const c of candidates) {
    if (c.attempts.length === 0) continue;

    for (const attempt of c.attempts) {
      // Collect AI evaluation snippets across answers
      const aiNotes: string[] = [];
      for (const ans of attempt.answers) {
        if (ans.aiResult) {
          try {
            const parsed = JSON.parse(ans.aiResult);
            if (parsed.feedback) {
              aiNotes.push(`[${ans.question.type}] ${parsed.feedback}`);
            } else if (parsed.overallFeedback) {
              aiNotes.push(`[${ans.question.type}] ${parsed.overallFeedback}`);
            } else if (parsed.summary) {
              aiNotes.push(`[${ans.question.type}] ${parsed.summary}`);
            }
          } catch {
            aiNotes.push(`[${ans.question.type}] ${ans.aiResult.slice(0, 100)}`);
          }
        }
        if (ans.overrideReason) {
          aiNotes.push(`[Score Override] ${ans.overrideReason}`);
        }
      }

      const reviewSummary = aiNotes.length > 0
        ? aiNotes.join(" | ")
        : attempt.status === "GRADED"
        ? "Automated grading complete without flagged discrepancies."
        : `Assessment status: ${attempt.status}`;

      const scoreDecimal = attempt.scorePct !== null ? attempt.scorePct / 100 : 0;
      const isPassed = attempt.passed || (attempt.scorePct !== null && attempt.scorePct >= passMark);

      const dRow = detailSheet.addRow({
        candidateName: c.name,
        candidateEmail: c.email,
        jobTrack: c.jobTrack?.name || "General",
        attemptNumber: attempt.number,
        startedAt: attempt.startedAt ? attempt.startedAt.toISOString().replace("T", " ").slice(0, 19) : "N/A",
        submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString().replace("T", " ").slice(0, 19) : "In Progress",
        duration: formatDuration(attempt.durationSec),
        scorePct: scoreDecimal,
        passed: isPassed ? "PASSED" : "FAILED",
        status: attempt.status,
        aiReview: reviewSummary,
      });

      dRow.height = 24;

      dRow.eachCell((cell, colNumber) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
        cell.font = { name: "Segoe UI", size: 9.5 };

        // Attempt number
        if (colNumber === 4) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
        // Started / Submitted dates
        else if (colNumber === 5 || colNumber === 6 || colNumber === 7) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
        // Score %
        else if (colNumber === 8) {
          cell.numFmt = "0.0%";
          cell.alignment = { vertical: "middle", horizontal: "right" };
        }
        // Passed / Failed
        else if (colNumber === 9) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
          if (cell.value === "PASSED") {
            cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF166534" } };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
          } else {
            cell.font = { name: "Segoe UI", size: 9.5, bold: true, color: { argb: "FF991B1B" } };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
          }
        }
        // Status
        else if (colNumber === 10) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
        // AI Review
        else if (colNumber === 11) {
          cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });
    }
  }

  // Write out buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
