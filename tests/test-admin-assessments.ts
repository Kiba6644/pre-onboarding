import { PrismaClient } from "@prisma/client";
import {
  getAdminAssessments,
  updateAssessmentSettings,
  createAssessmentQuestion,
  deleteAssessmentQuestion,
} from "../src/lib/dal/assessments";

const prisma = new PrismaClient();

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${testName} ${detail ? `(${detail})` : ""}`);
    failed++;
  }
}

async function runTests() {
  console.log("\n=======================================================");
  console.log("   ADMIN ASSESSMENTS API & DAL TEST SUITE");
  console.log("=======================================================\n");

  // Fetch a seeded company
  const company = await prisma.company.findFirst();
  if (!company) {
    console.error("No company found in database. Run seed first.");
    process.exit(1);
  }

  // Fetch or find assessment
  let assessment = await prisma.assessment.findFirst({
    where: { companyId: company.id },
  });

  if (!assessment) {
    console.log("Creating temporary assessment for testing...");
    const jobTrack = await prisma.jobTrack.findFirst({
      where: { companyId: company.id },
    });
    if (!jobTrack) {
      console.error("No jobTrack found");
      process.exit(1);
    }
    assessment = await prisma.assessment.create({
      data: {
        companyId: company.id,
        jobTrackId: jobTrack.id,
        title: "Test Assessment",
        instructions: "Test instructions",
        passMark: 80,
        maxAttempts: 3,
        timeLimitSec: 3600,
        drawConfig: JSON.stringify({ mcqCount: 10, writtenCount: 1, audioCount: 1 }),
      },
    });
  }

  // 1. Test getAdminAssessments
  console.log("--- 1. Testing getAdminAssessments ---");
  const adminData = await getAdminAssessments(company.id);
  assert(Array.isArray(adminData.assessments), "Returns assessments array");
  assert(adminData.assessments.length > 0, "Contains at least one assessment");
  assert(Array.isArray(adminData.tracks), "Returns tracks array");
  assert(Array.isArray(adminData.questions), "Returns questions pool array");

  const targetAssessment = adminData.assessments.find((a) => a.id === assessment.id);
  assert(Boolean(targetAssessment), "Found the target assessment in admin list");
  assert(typeof targetAssessment?.drawConfig === "object", "Assessment drawConfig is parsed object");

  // 2. Test updateAssessmentSettings
  console.log("\n--- 2. Testing updateAssessmentSettings ---");
  const originalTitle = assessment.title;
  const updatedAssessment = await updateAssessmentSettings(assessment.id, company.id, {
    title: "Updated Enterprise Final Assessment",
    passMark: 90.0,
    timeLimitSec: 5400,
    maxAttempts: 4,
  });

  assert(updatedAssessment.title === "Updated Enterprise Final Assessment", "Title updated successfully");
  assert(updatedAssessment.passMark === 90.0, "Pass mark updated to 90%");
  assert(updatedAssessment.timeLimitSec === 5400, "Time limit updated to 5400s");
  assert(updatedAssessment.maxAttempts === 4, "Max attempts updated to 4");

  // 3. Test Tenant Isolation on updateAssessmentSettings
  console.log("\n--- 3. Testing Tenant Isolation on updateAssessmentSettings ---");
  let caughtTenantError = false;
  try {
    await updateAssessmentSettings(assessment.id, "wrong-company-id-xyz", {
      title: "Hacked Assessment",
    });
  } catch (err: any) {
    caughtTenantError = err.message.includes("FORBIDDEN");
  }
  assert(caughtTenantError, "Blocked unauthorized tenant update with FORBIDDEN error");

  // 4. Test createAssessmentQuestion - MCQ
  console.log("\n--- 4. Testing createAssessmentQuestion (MCQ) ---");
  const mcqQuestion = await createAssessmentQuestion(company.id, {
    assessmentId: assessment.id,
    type: "MCQ",
    prompt: "Which protocol provides end-to-end transport encryption?",
    maxPoints: 2.0,
    explanation: "TLS provides end-to-end encryption at the transport layer.",
    options: [
      { text: "HTTP", isCorrect: false },
      { text: "TLS / HTTPS", isCorrect: true },
      { text: "Telnet", isCorrect: false },
    ],
  });

  assert(mcqQuestion.type === "MCQ", "MCQ question created with type MCQ");
  assert(mcqQuestion.maxPoints === 2.0, "maxPoints assigned properly (2.0)");
  assert(Array.isArray(mcqQuestion.options) && mcqQuestion.options.length === 3, "All 3 options stored");
  assert(Array.isArray(mcqQuestion.correctAnswer), "Correct answer parsed as array of option IDs");
  assert(mcqQuestion.options[1].isCorrect === true, "Second option marked as correct");

  // 5. Test createAssessmentQuestion - WRITTEN
  console.log("\n--- 5. Testing createAssessmentQuestion (WRITTEN) ---");
  const writtenQuestion = await createAssessmentQuestion(company.id, {
    assessmentId: assessment.id,
    type: "WRITTEN",
    prompt: "Explain the zero-trust security architecture principles.",
    maxPoints: 10.0,
    modelAnswer: "Never trust, always verify. Enforce least privilege and assume breach.",
    rubric: {
      criteria: [{ name: "Zero Trust Core", weight: 10, description: "Mentions least privilege and continuous auth" }],
      maxScore: 10,
    },
  });

  assert(writtenQuestion.type === "WRITTEN", "WRITTEN question created successfully");
  assert(writtenQuestion.modelAnswer?.includes("Never trust"), "Model answer saved");
  assert(writtenQuestion.rubric?.maxScore === 10, "Rubric parsed properly");

  // 6. Test createAssessmentQuestion - AUDIO
  console.log("\n--- 6. Testing createAssessmentQuestion (AUDIO) ---");
  const audioQuestion = await createAssessmentQuestion(company.id, {
    assessmentId: assessment.id,
    type: "AUDIO",
    prompt: "Deliver a 60-second executive summary of your compliance strategy.",
    maxPoints: 10.0,
    maxDurationSec: 60,
  });

  assert(audioQuestion.type === "AUDIO", "AUDIO question created successfully");
  assert(audioQuestion.maxDurationSec === 60, "maxDurationSec stored (60s)");

  // 7. Test Tenant Isolation on createAssessmentQuestion
  console.log("\n--- 7. Testing Tenant Isolation on createAssessmentQuestion ---");
  let caughtCreateTenantError = false;
  try {
    await createAssessmentQuestion("different-company-id", {
      assessmentId: assessment.id,
      type: "MCQ",
      prompt: "Malicious question",
      options: [
        { text: "A", isCorrect: true },
        { text: "B", isCorrect: false },
      ],
    });
  } catch (err: any) {
    caughtCreateTenantError = err.message.includes("FORBIDDEN");
  }
  assert(caughtCreateTenantError, "Blocked unauthorized question creation with FORBIDDEN error");

  // 8. Test deleteAssessmentQuestion
  console.log("\n--- 8. Testing deleteAssessmentQuestion ---");
  // Delete the MCQ question
  const deleteResult = await deleteAssessmentQuestion(mcqQuestion.id, company.id);
  assert(deleteResult.success === true, "deleteAssessmentQuestion returned success");

  const checkDeleted = await prisma.question.findUnique({
    where: { id: mcqQuestion.id },
  });
  assert(checkDeleted === null, "Question confirmed deleted from database");

  // Cleanup the test written and audio questions
  await deleteAssessmentQuestion(writtenQuestion.id, company.id);
  await deleteAssessmentQuestion(audioQuestion.id, company.id);

  // 9. Test Tenant Isolation on deleteAssessmentQuestion
  console.log("\n--- 9. Testing Tenant Isolation on deleteAssessmentQuestion ---");
  // Create another temporary question
  const tempQ = await createAssessmentQuestion(company.id, {
    assessmentId: assessment.id,
    type: "MCQ",
    prompt: "Temp question for tenant check",
    options: [
      { text: "Option 1", isCorrect: true },
      { text: "Option 2", isCorrect: false },
    ],
  });

  let caughtDeleteTenantError = false;
  try {
    await deleteAssessmentQuestion(tempQ.id, "different-company-id");
  } catch (err: any) {
    caughtDeleteTenantError = err.message.includes("FORBIDDEN");
  }
  assert(caughtDeleteTenantError, "Blocked unauthorized delete with FORBIDDEN error");

  // Clean up temp question
  await deleteAssessmentQuestion(tempQ.id, company.id);

  // Restore assessment title
  await updateAssessmentSettings(assessment.id, company.id, {
    title: originalTitle,
  });

  console.log(`\nResults: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

runTests()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
