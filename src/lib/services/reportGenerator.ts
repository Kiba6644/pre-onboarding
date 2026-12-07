import { assertTenantScope, getCompanyById } from "@/lib/dal/tenant";
import { getCandidateFullDetails } from "@/lib/dal/analytics";
import { prisma } from "@/lib/db";

function escapeHtml(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDuration(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || isNaN(sec)) return "N/A";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}m ${s < 10 ? "0" : ""}${s}s`;
}

function formatDate(date: Date | null | undefined): string {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(date: Date | null | undefined): string {
  if (!date) return "N/A";
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Generates an executive, branded printable HTML / PDF candidate summary report
 */
export async function generateCandidateReportHtml(
  candidateId: string,
  companyId: string,
  actorEmail?: string
): Promise<string> {
  assertTenantScope(companyId);

  const [candidate, company, allDocTypes] = await Promise.all([
    getCandidateFullDetails(candidateId, companyId),
    getCompanyById(companyId),
    prisma.documentType.findMany({ where: { companyId } }),
  ]);

  if (!candidate) {
    throw new Error(`Candidate with ID "${candidateId}" was not found.`);
  }

  if (!company) {
    throw new Error(`Company with ID "${companyId}" was not found.`);
  }

  const primaryColor = company.branding.primaryColor || "#0E4E4D";
  const accentColor = company.branding.accentColor || "#D97706";
  const logoUrl = company.branding.logoUrl;
  const passMark = company.settings?.passMark ?? 85;

  const isPassed = candidate.passed || (candidate.bestScore >= passMark);
  const verifiedDocsCount = candidate.documents.filter((d) => d.status === "VERIFIED").length;
  const requiredDocs = allDocTypes.filter((dt) => dt.required);
  const allRequiredVerified = requiredDocs.every((rd) =>
    candidate.documents.some((d) => d.documentTypeId === rd.id && d.status === "VERIFIED")
  );

  const readyForDayOne = isPassed && (requiredDocs.length > 0 ? allRequiredVerified : verifiedDocsCount > 0);
  const reportDate = formatDateTime(new Date());

  // Compile Document Matrix
  const documentMatrix = allDocTypes.map((dt) => {
    const uploaded = candidate.documents.find((d) => d.documentTypeId === dt.id);
    return {
      type: dt.label,
      required: dt.required,
      status: uploaded ? uploaded.status : "NOT_UPLOADED",
      fileName: uploaded?.fileName || "Not Submitted",
      fileSize: uploaded ? `${Math.round(uploaded.fileSize / 1024)} KB` : "-",
      reviewedBy: uploaded?.reviewedBy || "-",
      reviewNote: uploaded?.reviewNote || "-",
      reviewedAt: uploaded?.reviewedAt ? formatDate(uploaded.reviewedAt) : "-",
    };
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Candidate Executive Dossier - ${escapeHtml(candidate.name)}</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 14mm 16mm 14mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #1e293b;
      background: #f8fafc;
      font-size: 11pt;
      line-height: 1.5;
    }

    .report-container {
      max-width: 900px;
      margin: 20px auto;
      background: #ffffff;
      padding: 36px 40px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
    }

    .print-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #1e293b;
      color: #ffffff;
      padding: 10px 24px;
      margin-bottom: 24px;
      border-radius: 6px;
    }

    .btn-print {
      background: ${primaryColor};
      color: #ffffff;
      border: 1px solid rgba(255,255,255,0.2);
      padding: 8px 18px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: background 0.15s ease;
    }

    .btn-print:hover {
      opacity: 0.9;
    }

    /* Branded Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid ${primaryColor};
      padding-bottom: 20px;
      margin-bottom: 24px;
    }

    .header-logo-group {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .company-logo-img {
      max-height: 48px;
      max-width: 180px;
      object-fit: contain;
    }

    .company-initial-badge {
      width: 44px;
      height: 44px;
      border-radius: 6px;
      background: ${primaryColor};
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      font-weight: 700;
    }

    .company-name {
      font-size: 20px;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: -0.02em;
    }

    .company-tagline {
      font-size: 11px;
      color: #64748b;
    }

    .dossier-title-group {
      text-align: right;
    }

    .dossier-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: ${accentColor};
    }

    .dossier-title {
      font-size: 17px;
      font-weight: 700;
      color: #0f172a;
    }

    .dossier-date {
      font-size: 10px;
      color: #64748b;
    }

    /* Status Banner */
    .status-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 18px;
      border-radius: 6px;
      margin-bottom: 24px;
      border: 1px solid;
    }

    .status-banner.ready {
      background: #f0fdf4;
      border-color: #86efac;
      color: #166534;
    }

    .status-banner.in-progress {
      background: #fffbeb;
      border-color: #fde68a;
      color: #92400e;
    }

    .status-banner-text {
      font-weight: 700;
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .status-banner-stats {
      font-size: 12px;
      font-weight: 500;
    }

    /* Sections */
    .section {
      margin-bottom: 24px;
      page-break-inside: avoid;
    }

    .section-title {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: ${primaryColor};
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 6px;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    /* Bio Grid */
    .bio-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      background: #f8fafc;
      padding: 14px 18px;
      border-radius: 6px;
      border: 1px solid #edf2f7;
    }

    .bio-item {
      display: flex;
      flex-direction: column;
    }

    .bio-item-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 2px;
    }

    .bio-item-value {
      font-size: 12.5px;
      font-weight: 600;
      color: #0f172a;
    }

    /* KPI Metric Ribbon */
    .metric-ribbon {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 24px;
    }

    .metric-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 12px 14px;
      text-align: center;
      border-top: 3px solid ${primaryColor};
    }

    .metric-val {
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .metric-label {
      font-size: 10px;
      font-weight: 600;
      color: #64748b;
      text-transform: uppercase;
      margin-top: 2px;
    }

    /* Tables */
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
      margin-top: 8px;
    }

    table.data-table th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid #e2e8f0;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    table.data-table td {
      padding: 7px 10px;
      border: 1px solid #e2e8f0;
      color: #1e293b;
      vertical-align: top;
    }

    table.data-table tr:nth-child(even) td {
      background: #fafafa;
    }

    .pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
    }

    .pill-green {
      background: #dcfce7;
      color: #15803d;
    }

    .pill-red {
      background: #fee2e2;
      color: #b91c1c;
    }

    .pill-amber {
      background: #fef3c7;
      color: #b45309;
    }

    .pill-gray {
      background: #f1f5f9;
      color: #64748b;
    }

    /* Rubric / AI block */
    .ai-feedback-box {
      background: #f8fafc;
      border-left: 3px solid ${primaryColor};
      padding: 8px 12px;
      margin-top: 6px;
      font-size: 10.5px;
      color: #334155;
      border-radius: 0 4px 4px 0;
    }

    /* Footer */
    .report-footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 14px;
      margin-top: 30px;
      font-size: 9px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
      align-items: center;
      page-break-inside: avoid;
    }

    @media print {
      body {
        background: #ffffff;
        font-size: 10pt;
      }

      .report-container {
        border: none;
        box-shadow: none;
        padding: 0;
        margin: 0;
        max-width: 100%;
      }

      .print-bar {
        display: none !important;
      }

      .section {
        page-break-inside: avoid;
      }

      tr {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>

  <div class="report-container">
    <div class="print-bar">
      <span>Corporate Candidate Summary Dossier</span>
      <button class="btn-print" onclick="window.print()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
        Print / Save to PDF
      </button>
    </div>

    <!-- Header -->
    <header class="header">
      <div class="header-logo-group">
        ${
          logoUrl
            ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(company.name)}" class="company-logo-img" />`
            : `<div class="company-initial-badge">${escapeHtml(company.name.charAt(0))}</div>`
        }
        <div>
          <h1 class="company-name">${escapeHtml(company.name)}</h1>
          <p class="company-tagline">${escapeHtml(company.branding.tagline || "Pre-Onboarding Training & Candidate Portal")}</p>
        </div>
      </div>
      <div class="dossier-title-group">
        <div class="dossier-label">Official Evaluation Dossier</div>
        <div class="dossier-title">${escapeHtml(candidate.name)}</div>
        <div class="dossier-date">Generated: ${reportDate}</div>
      </div>
    </header>

    <!-- Status Banner -->
    <div class="status-banner ${readyForDayOne ? "ready" : "in-progress"}">
      <div class="status-banner-text">
        <span>${readyForDayOne ? "✓ READY FOR DAY ONE — ALL REQUIREMENTS SATISFIED" : "⚠ IN PROGRESS — ONBOARDING REQUIREMENTS PENDING"}</span>
      </div>
      <div class="status-banner-stats">
        Training: ${candidate.progressPct}% | Assessment: ${candidate.bestScore}% | Docs: ${verifiedDocsCount}/${allDocTypes.length}
      </div>
    </div>

    <!-- Candidate Bio Section -->
    <div class="section">
      <div class="section-title">Candidate Profile & Track Placement</div>
      <div class="bio-grid">
        <div class="bio-item">
          <span class="bio-item-label">Full Name</span>
          <span class="bio-item-value">${escapeHtml(candidate.name)}</span>
        </div>
        <div class="bio-item">
          <span class="bio-item-label">Email Address</span>
          <span class="bio-item-value">${escapeHtml(candidate.email)}</span>
        </div>
        <div class="bio-item">
          <span class="bio-item-label">Candidate ID</span>
          <span class="bio-item-value">${escapeHtml(candidate.candidateId || "Not Assigned")}</span>
        </div>
        <div class="bio-item">
          <span class="bio-item-label">Assigned Job Track</span>
          <span class="bio-item-value">${escapeHtml(candidate.jobTrack?.name || "General Track")}</span>
        </div>
        <div class="bio-item">
          <span class="bio-item-label">Anticipated Joining Date</span>
          <span class="bio-item-value">${formatDate(candidate.joiningDate)}</span>
        </div>
        <div class="bio-item">
          <span class="bio-item-label">Portal Registration Date</span>
          <span class="bio-item-value">${formatDate(candidate.createdAt)}</span>
        </div>
      </div>
    </div>

    <!-- Key Metrics Ribbon -->
    <div class="metric-ribbon">
      <div class="metric-card">
        <div class="metric-val">${candidate.progressPct}%</div>
        <div class="metric-label">Training Progress</div>
      </div>
      <div class="metric-card">
        <div class="metric-val">${candidate.bestScore}%</div>
        <div class="metric-label">Best Assessment Score</div>
      </div>
      <div class="metric-card">
        <div class="metric-val">${candidate.attempts.length} / ${company.settings?.maxAttempts ?? 5}</div>
        <div class="metric-label">Attempts Utilized</div>
      </div>
      <div class="metric-card">
        <div class="metric-val">${verifiedDocsCount} / ${allDocTypes.length}</div>
        <div class="metric-label">Documents Verified</div>
      </div>
    </div>

    <!-- Training Curriculum Progress Breakdown -->
    <div class="section">
      <div class="section-title">Training Curriculum & Lesson Completion</div>
      <table class="data-table">
        <thead>
          <tr>
            <th style="width: 32%;">Module Title</th>
            <th style="width: 38%;">Lesson Title</th>
            <th style="width: 12%;">Type</th>
            <th style="width: 18%;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${
            candidate.jobTrack?.moduleTracks.flatMap((mt) =>
              mt.module.lessons.map((lesson) => {
                const prog = candidate.lessonProgress.find((lp) => lp.lessonId === lesson.id);
                const isCompleted = prog?.status === "COMPLETED";
                return `
                  <tr>
                    <td><strong>${escapeHtml(mt.module.title)}</strong></td>
                    <td>${escapeHtml(lesson.title)}</td>
                    <td><span class="pill pill-gray">${escapeHtml(lesson.type)}</span></td>
                    <td>
                      <span class="pill ${isCompleted ? "pill-green" : prog ? "pill-amber" : "pill-gray"}">
                        ${isCompleted ? "COMPLETED" : prog ? "IN PROGRESS" : "NOT STARTED"}
                      </span>
                    </td>
                  </tr>
                `;
              })
            ).join("") || `<tr><td colspan="4" style="text-align: center; color: #94a3b8;">No lessons assigned to this track.</td></tr>`
          }
        </tbody>
      </table>
    </div>

    <!-- Assessment Attempt History & Detailed Scoring -->
    <div class="section">
      <div class="section-title">Assessment Evaluation History (Passmark: ${passMark}%)</div>
      ${
        candidate.attempts.length === 0
          ? `<p style="font-size: 12px; color: #64748b; font-style: italic;">No assessment attempts have been submitted by this candidate yet.</p>`
          : candidate.attempts.map((attempt) => {
              const attemptPassed = attempt.passed || (attempt.scorePct !== null && attempt.scorePct >= passMark);
              return `
                <div style="margin-bottom: 16px; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; background: #ffffff;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <div>
                      <strong style="font-size: 13px;">Attempt #${attempt.number}</strong>
                      <span style="font-size: 11px; color: #64748b; margin-left: 10px;">
                        Submitted: ${formatDateTime(attempt.submittedAt)} | Duration: ${formatDuration(attempt.durationSec)}
                      </span>
                    </div>
                    <div>
                      <span style="font-size: 14px; font-weight: 800; margin-right: 8px; font-family: monospace;">
                        Score: ${attempt.scorePct !== null ? attempt.scorePct + "%" : "Pending"}
                      </span>
                      <span class="pill ${attemptPassed ? "pill-green" : "pill-red"}">
                        ${attemptPassed ? "PASSED" : "FAILED"}
                      </span>
                    </div>
                  </div>

                  <!-- Question-level Breakdown -->
                  <table class="data-table" style="font-size: 10.5px; margin-top: 6px;">
                    <thead>
                      <tr>
                        <th style="width: 50%;">Question / Prompt</th>
                        <th style="width: 12%;">Type</th>
                        <th style="width: 14%;">Score Awarded</th>
                        <th style="width: 24%;">AI Evaluation / Review Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${
                        attempt.answers.map((ans) => {
                          let aiEvalText = ans.aiResult;
                          try {
                            if (ans.aiResult) {
                              const parsed = JSON.parse(ans.aiResult);
                              aiEvalText = parsed.feedback || parsed.overallFeedback || parsed.summary || ans.aiResult;
                            }
                          } catch {}

                          if (ans.overrideReason) {
                            aiEvalText = (aiEvalText ? aiEvalText + " | " : "") + `Manager Override: ${ans.overrideReason}`;
                          }

                          return `
                            <tr>
                              <td>${escapeHtml(ans.question.prompt)}</td>
                              <td><span class="pill pill-gray">${escapeHtml(ans.question.type)}</span></td>
                              <td><strong>${ans.score !== null ? ans.score : "-"}</strong> / ${ans.maxScore} pts</td>
                              <td><span style="font-size: 10px; color: #475569;">${escapeHtml(aiEvalText || "Objective MCQ matching")}</span></td>
                            </tr>
                          `;
                        }).join("") || `<tr><td colspan="4" style="color: #94a3b8; text-align: center;">No individual answer breakdowns recorded.</td></tr>`
                      }
                    </tbody>
                  </table>
                </div>
              `;
            }).join("")
      }
    </div>

    <!-- Document Verification Matrix -->
    <div class="section">
      <div class="section-title">Document Verification Matrix</div>
      <table class="data-table">
        <thead>
          <tr>
            <th style="width: 26%;">Document Type</th>
            <th style="width: 12%;">Requirement</th>
            <th style="width: 16%;">Status</th>
            <th style="width: 20%;">Submitted File</th>
            <th style="width: 26%;">Reviewer &amp; Notes</th>
          </tr>
        </thead>
        <tbody>
          ${
            documentMatrix.map((item) => `
              <tr>
                <td><strong>${escapeHtml(item.type)}</strong></td>
                <td><span class="pill ${item.required ? "pill-amber" : "pill-gray"}">${item.required ? "REQUIRED" : "OPTIONAL"}</span></td>
                <td>
                  <span class="pill ${
                    item.status === "VERIFIED"
                      ? "pill-green"
                      : item.status === "REJECTED"
                      ? "pill-red"
                      : item.status === "UPLOADED"
                      ? "pill-amber"
                      : "pill-gray"
                  }">
                    ${escapeHtml(item.status)}
                  </span>
                </td>
                <td>${escapeHtml(item.fileName)} <span style="font-size: 9px; color: #94a3b8;">(${escapeHtml(item.fileSize)})</span></td>
                <td>
                  <div style="font-size: 10px;">
                    <strong>${escapeHtml(item.reviewedBy)}</strong>
                    ${item.reviewNote && item.reviewNote !== "-" ? `<br/><span style="color: #64748b;">${escapeHtml(item.reviewNote)}</span>` : ""}
                  </div>
                </td>
              </tr>
            `).join("")
          }
        </tbody>
      </table>
    </div>

    <!-- Offer Letter Status -->
    <div class="section">
      <div class="section-title">Offer Letter Issuance &amp; Acknowledgment</div>
      ${
        candidate.offerLetters.length > 0
          ? `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 16px; font-size: 11.5px;">
              <div><strong>File:</strong> ${escapeHtml(candidate.offerLetters[0].fileName)} (v${candidate.offerLetters[0].version})</div>
              <div><strong>Uploaded At:</strong> ${formatDateTime(candidate.offerLetters[0].uploadedAt)}</div>
              <div><strong>Candidate Acknowledgment:</strong> ${
                candidate.offerLetters[0].acknowledgedAt
                  ? `<span class="pill pill-green">ACKNOWLEDGED ON ${formatDateTime(candidate.offerLetters[0].acknowledgedAt)}</span>`
                  : `<span class="pill pill-amber">PENDING CANDIDATE SIGN-OFF</span>`
              }</div>
            </div>
          `
          : `<p style="font-size: 11.5px; color: #64748b; font-style: italic;">No offer letter has been published for this candidate yet.</p>`
      }
    </div>

    <!-- Official Corporate Footer -->
    <footer class="report-footer">
      <div>
        <strong>${escapeHtml(company.name)} Onboarding Operations</strong> | Confidential &amp; Proprietary<br/>
        Audit Reference: <code>${escapeHtml(candidate.id)}</code> | Verified Actor: ${escapeHtml(actorEmail || "Manager Session")}
      </div>
      <div style="text-align: right;">
        Report Version: 1.0 (Automated System)<br/>
        ${reportDate}
      </div>
    </footer>
  </div>

</body>
</html>
`;
}
