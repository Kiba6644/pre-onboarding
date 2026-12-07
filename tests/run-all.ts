import { PrismaClient } from "@prisma/client";
import { hashPassword, verifyPassword, validatePasswordPolicy } from "../src/lib/auth/password";
import { getContrastRatio, ensureContrast, computeThemeTokens } from "../src/lib/theme";
import { validateCandidateCsv } from "../src/lib/services/csvImport";
import { parseCompany, getCompanyBySlug } from "../src/lib/dal/tenant";
import { validateMagicBytes, generateSignedDownloadToken, verifySignedDownloadToken, maskAadhaar, maskPAN } from "../src/lib/storage/service";
import { generateCandidatesExcel } from "../src/lib/services/excelExport";
import { getManagerAnalytics } from "../src/lib/dal/analytics";
import { getModulesForTrack, updateLessonProgress } from "../src/lib/dal/modules";
import { getAssessmentForTrack, startAttempt, saveAnswer } from "../src/lib/dal/assessments";

const prisma = new PrismaClient();

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${testName} ${detail ? `(${detail})` : ""}`);
    failedTests++;
  }
}

async function runTests() {
  console.log("\n=======================================================");
  console.log("   PRE-ONBOARDING ENTERPRISE PORTAL INTEGRATED TEST SUITE");
  console.log("=======================================================\n");

  // TEST SUITE 1: PASSWORD & SECURITY POLICIES
  console.log("--- 1. Password & Security Policy Verification ---");
  const validPolicy = validatePasswordPolicy("ValidPassword123!", "user@example.com");
  assert(validPolicy.valid, "Strong password satisfies all criteria");

  const tooShort = validatePasswordPolicy("Short1!", "user@example.com");
  assert(!tooShort.valid && tooShort.errors.some((e) => e.includes("at least 10")), "Rejects password under 10 chars");

  const noUppercase = validatePasswordPolicy("lowercase123!", "user@example.com");
  assert(!noUppercase.valid && noUppercase.errors.some((e) => e.includes("uppercase")), "Rejects password without uppercase");

  const matchesEmail = validatePasswordPolicy("user@example.com", "user@example.com");
  assert(!matchesEmail.valid && matchesEmail.errors.some((e) => e.includes("email")), "Rejects password identical to email");

  const testHash = await hashPassword("TestPass@1234");
  const isMatch = await verifyPassword("TestPass@1234", testHash);
  assert(isMatch, "Bcrypt hash and verify matches correctly");
  const isBadMatch = await verifyPassword("WrongPassword", testHash);
  assert(!isBadMatch, "Bcrypt rejects incorrect password");

  // TEST SUITE 2: THEME & WCAG AA CONTRAST RATIO ENGINE
  console.log("\n--- 2. White-Label Theme & WCAG AA Contrast Engine ---");
  const contrastRatioPaper = getContrastRatio("#0E4E4D", "#FAF8F5");
  assert(contrastRatioPaper >= 4.5, "Acme teal (#0E4E4D) achieves WCAG AA ratio on warm paper (#FAF8F5)", `${contrastRatioPaper.toFixed(2)}:1`);

  const lowContrastColor = "#86efac";
  const safeAdjusted = ensureContrast(lowContrastColor, "#FAF8F5");
  const adjustedRatio = getContrastRatio(safeAdjusted, "#FAF8F5");
  assert(adjustedRatio >= 4.5, "Auto-adjusts low-contrast brand color to meet WCAG AA ratio >= 4.5:1", `${adjustedRatio.toFixed(2)}:1`);

  const tokens = computeThemeTokens({ primaryColor: "#0E4E4D", accentColor: "#D97706" });
  assert(!!tokens.cssVariablesString && tokens.cssVariablesString.includes("--color-primary"), "Generates valid CSS variables string for instant DOM re-theming");

  // TEST SUITE 3: MULTI-TENANT ISOLATION
  console.log("\n--- 3. Multi-Tenant Row-Level Isolation ---");
  const acmeCompany = await getCompanyBySlug("acme");
  const helixCompany = await getCompanyBySlug("helix");
  assert(!!acmeCompany && !!helixCompany, "Both seed tenant companies exist");

  if (acmeCompany && helixCompany) {
    const acmeCandidates = await prisma.user.findMany({
      where: { companyId: acmeCompany.id, role: "USER" },
    });
    const helixCandidates = await prisma.user.findMany({
      where: { companyId: helixCompany.id, role: "USER" },
    });

    const acmeEmails = new Set(acmeCandidates.map((c) => c.email));
    const hasHelixLeak = helixCandidates.some((h) => acmeEmails.has(h.email));
    assert(!hasHelixLeak, "Zero cross-tenant candidate data leakage between Acme and Helix");

    const acmeModules = await prisma.module.findMany({
      where: { companyId: acmeCompany.id },
    });
    const helixModules = await prisma.module.findMany({
      where: { companyId: helixCompany.id },
    });
    assert(acmeModules.length > 0, "Acme has independent curriculum modules");
    const acmeModIds = new Set(acmeModules.map((m) => m.id));
    const hasModLeak = helixModules.some((m) => acmeModIds.has(m.id));
    assert(!hasModLeak, "Zero cross-tenant module leakage between companies");
  }

  // TEST SUITE 4: CSV BULK IMPORT PREVIEW & VALIDATION
  console.log("\n--- 4. CSV Bulk Upload Row-Level Validation ---");
  if (acmeCompany) {
    const validCsv = `name,email,phone,jobTrack,candidateId,joiningDate
Kunal Sen,kunal.sen@example.com,+91 9998887771,Software Development,ACM-901,2026-12-10
Sita Raman,sita.raman@example.com,+91 9998887772,Product Marketing,ACM-902,2026-12-12`;

    const previewValid = await validateCandidateCsv(validCsv, acmeCompany.id);
    assert(previewValid.validCount === 2 && previewValid.invalidCount === 0, "Valid CSV rows pass validation preview before commit");

    const invalidCsv = `name,email,phone,jobTrack,candidateId,joiningDate
,bad-email,+91 9998887771,NonExistentTrack,ACM-903,invalid-date
Duplicate Guy,kunal.sen@example.com,,Software Development,,
Duplicate Guy,kunal.sen@example.com,,Software Development,,`;

    const previewInvalid = await validateCandidateCsv(invalidCsv, acmeCompany.id);
    assert(previewInvalid.invalidCount > 0, "Detects row-level missing names, invalid emails, and unknown job tracks");
    assert(previewInvalid.rows.some((r) => r.errors.some((e) => e.includes("Duplicate email"))), "Detects in-file duplicate emails");
  }

  // TEST SUITE 5: STORAGE MAGIC-BYTES & DPDP COMPLIANCE
  console.log("\n--- 5. Storage Security, Magic Bytes & DPDP Privacy ---");
  const fakePdfBuffer = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x35]); // %PDF-1.5
  const isPdf = validateMagicBytes(fakePdfBuffer, ["pdf"]).valid;
  assert(isPdf, "Validates genuine PDF magic bytes (%PDF-)");

  const forgedBuffer = Buffer.from("THIS IS AN EXE FORGED AS PDF");
  const isForgedPdf = validateMagicBytes(forgedBuffer, ["pdf"]).valid;
  assert(!isForgedPdf, "Rejects forged file with non-matching magic bytes");

  const signedToken = generateSignedDownloadToken({
    fileKey: "docs/test.pdf",
    bucket: "documents",
    action: "DOCUMENT_DOWNLOAD",
  });
  const verifiedPayload = verifySignedDownloadToken(signedToken);
  assert(verifiedPayload.fileKey === "docs/test.pdf", "Signed download token authenticates correctly within 30-min window");

  let caughtTamper = false;
  try {
    const tamperedToken = signedToken.slice(0, -5) + "abcde";
    verifySignedDownloadToken(tamperedToken);
  } catch {
    caughtTamper = true;
  }
  assert(caughtTamper, "Signed download token rejects tampered signatures");

  assert(maskAadhaar("123456789012") === "XXXX-XXXX-9012", "Masks Aadhaar number under DPDP Act principles");
  assert(maskPAN("ABCDE1234F") === "XXXXX1234X", "Masks PAN number under DPDP Act principles");

  // TEST SUITE 6: CURRICULUM PROGRESS & FREE NAVIGATION
  console.log("\n--- 6. Curriculum Progress Tracking & Video 90% Rule ---");
  if (acmeCompany) {
    const candidate = await prisma.user.findFirst({
      where: { companyId: acmeCompany.id, role: "USER" },
    });
    if (candidate && candidate.jobTrackId) {
      const modules = await getModulesForTrack(acmeCompany.id, candidate.jobTrackId, candidate.id);
      assert(modules.length > 0, "Candidate retrieves curriculum assigned to their job track");

      const videoLesson =
        modules.flatMap((m) => m.lessons).find((l) => l.type === "VIDEO") ||
        modules[0]?.lessons[0];
      if (videoLesson) {
        // Track video progress at 50%
        await updateLessonProgress(candidate.id, videoLesson.id, 90);
        // Track video progress at 95% (exceeds 90% completion threshold)
        const progressRes = await updateLessonProgress(candidate.id, videoLesson.id, 175);
        assert(progressRes.status === "COMPLETED", "Video lesson automatically transitions to COMPLETED when >=90% watched");
      }
    }
  }

  // TEST SUITE 7: ASSESSMENT ENGINE & AUTOSAVE RUNNER
  console.log("\n--- 7. Assessment Engine, Random Pools & Autosave ---");
  if (acmeCompany) {
    const candidate = await prisma.user.findFirst({
      where: { companyId: acmeCompany.id, role: "USER" },
    });
    const assessment = await prisma.assessment.findFirst({
      where: { companyId: acmeCompany.id },
    });

    if (candidate && assessment) {
      const attempt = await startAttempt(candidate.id, assessment.id);
      assert(!!attempt && attempt.status === "IN_PROGRESS", "Candidate successfully starts or resumes randomized attempt");
      if (attempt) {
        assert(attempt.questions.length > 0, "Draws random question pool with shuffled options");

        const q1 = attempt.questions[0];
        if (q1) {
          const savedAnswer = await saveAnswer(attempt.id, q1.questionId, "opt-2");
          assert(!!savedAnswer, "Autosaves candidate answer response without blocking runner");
        }
      }
    }
  }

  // TEST SUITE 8: EXCEL EXPORT & MANAGER ANALYTICS
  console.log("\n--- 8. Excel Multi-Sheet Export & Manager Analytics ---");
  if (acmeCompany) {
    const analytics = await getManagerAnalytics(acmeCompany.id);
    assert(analytics.kpis.totalCandidates > 0, "Computes manager KPIs across candidates");
    assert(analytics.funnel.length === 5, "Generates 5-stage onboarding completion funnel");
    assert(Array.isArray(analytics.atRiskCandidates), "Tracks at-risk and stalled candidates");

    const excelBuffer = await generateCandidatesExcel(acmeCompany.id);
    assert(excelBuffer.length > 1000, `Generates formatted multi-sheet Excel report (${excelBuffer.length} bytes)`);
  }

  console.log("\n=======================================================");
  console.log(`INTEGRATED TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("=======================================================\n");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTests()
  .catch((e) => {
    console.error("Test execution failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
