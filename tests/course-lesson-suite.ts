import { PrismaClient } from "@prisma/client";
import {
  createModule,
  getModulesForTrack,
  getModuleById,
  updateModule,
  deleteModule,
  createLesson,
  getLessonById,
  updateLesson,
  deleteLesson,
} from "../src/lib/dal/modules";
import { NextRequest } from "next/server";
import { GET as getModulesRoute, POST as postModuleRoute } from "../src/app/api/modules/route";
import { GET as getModuleByIdRoute, PATCH as patchModuleRoute, DELETE as deleteModuleRoute } from "../src/app/api/modules/[id]/route";
import { GET as getLessonsRoute, POST as postLessonRoute } from "../src/app/api/lessons/route";
import { GET as getLessonByIdRoute, PATCH as patchLessonRoute, DELETE as deleteLessonRoute } from "../src/app/api/lessons/[id]/route";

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

async function runCourseLessonSuite() {
  console.log("\n=======================================================");
  console.log("   COURSE & LESSON MANAGEMENT INTEGRATED TEST SUITE");
  console.log("=======================================================\n");

  // 1. Fetch seed companies and job tracks
  console.log("--- 1. Seed Tenant & Job Track Verification ---");
  const acme = await prisma.company.findUnique({ where: { slug: "acme" }, include: { jobTracks: true } });
  const helix = await prisma.company.findUnique({ where: { slug: "helix" }, include: { jobTracks: true } });

  assert(!!acme && acme.jobTracks.length > 0, "Acme company and job tracks exist");
  assert(!!helix && helix.jobTracks.length > 0, "Helix company and job tracks exist");

  if (!acme || !helix) {
    console.error("Missing test companies");
    process.exit(1);
  }

  const track1 = acme.jobTracks[0];
  const track2 = acme.jobTracks.length > 1 ? acme.jobTracks[1] : acme.jobTracks[0];

  // 2. Module Creation
  console.log("\n--- 2. Module Creation & Track Association ---");
  const createdMod = await createModule(acme.id, {
    title: "Engineering Security Standards",
    description: "Fundamental cybersecurity protocols and coding standards.",
    category: "RULES_REGULATIONS",
    status: "DRAFT",
    coverUrl: "https://example.com/cover.png",
    jobTrackIds: [track1.id],
    lessons: [
      {
        title: "Introduction to Zero Trust",
        type: "TEXT",
        content: "<p>Zero Trust security model description.</p>",
        sortOrder: 0,
      },
    ],
  });

  assert(!!createdMod.id, "Module created successfully with CUID");
  assert(createdMod.companyId === acme.id, "Module assigned to correct tenant (Acme)");
  assert(createdMod.category === "RULES_REGULATIONS", "Module category assigned correctly");
  assert(createdMod.status === "DRAFT", "Module status assigned as DRAFT");

  const modWithRelations = await getModuleById(createdMod.id);
  assert(!!modWithRelations, "getModuleById retrieves created module");
  assert(modWithRelations?.tracks.length === 1 && modWithRelations.tracks[0].id === track1.id, "Module associated with specified JobTrack");
  assert(modWithRelations?.lessons.length === 1 && modWithRelations.lessons[0].title === "Introduction to Zero Trust", "Initial lesson created with module");

  // 3. Module Querying & Track Association
  console.log("\n--- 3. Module Listing & Status Filtering ---");
  const allAcmeModules = await getModulesForTrack(acme.id, undefined, undefined, "ALL");
  assert(allAcmeModules.some((m) => m.id === createdMod.id), "getModulesForTrack lists newly created module with statusFilter ALL");

  const publishedOnly = await getModulesForTrack(acme.id, undefined, undefined, "PUBLISHED");
  assert(!publishedOnly.some((m) => m.id === createdMod.id), "getModulesForTrack excludes DRAFT modules when statusFilter is PUBLISHED");

  // 4. Module Update
  console.log("\n--- 4. Module Update & Track Re-mapping ---");
  const updatedMod = await updateModule(createdMod.id, {
    title: "Enterprise Security & Compliance",
    description: "Updated comprehensive guidelines.",
    status: "PUBLISHED",
    jobTrackIds: [track1.id, track2.id],
  });

  assert(updatedMod.title === "Enterprise Security & Compliance", "Module title updated");
  assert(updatedMod.status === "PUBLISHED", "Module status updated to PUBLISHED");

  const reloadedMod = await getModuleById(createdMod.id);
  assert(reloadedMod?.tracks.length === (track1.id === track2.id ? 1 : 2), "Module tracks re-mapped correctly on update");
  assert(reloadedMod?.jobTrackIds.includes(track1.id), "Module track IDs included in DAL response");

  // 5. Lesson Creation (POST /api/lessons functionality)
  console.log("\n--- 5. Lesson Creation & Auto-Sort Ordering ---");
  // Lesson 1: VIDEO lesson
  const videoLesson = await createLesson({
    moduleId: createdMod.id,
    title: "Secure Coding Walkthrough",
    type: "VIDEO",
    source: "UPLOAD",
    urlOrFileKey: "videos/secure-coding.mp4",
    durationSec: 600,
  });

  assert(!!videoLesson.id, "VIDEO lesson created");
  assert(videoLesson.type === "VIDEO" && videoLesson.durationSec === 600, "VIDEO lesson properties set correctly");
  assert(videoLesson.sortOrder === 1, "Lesson sortOrder auto-incremented to 1 when omitted");

  // Lesson 2: PDF lesson
  const pdfLesson = await createLesson({
    moduleId: createdMod.id,
    title: "Security Handbook PDF",
    type: "PDF",
    source: "EMBED",
    urlOrFileKey: "docs/handbook.pdf",
    sortOrder: 5,
  });

  assert(!!pdfLesson.id, "PDF lesson created");
  assert(pdfLesson.type === "PDF" && pdfLesson.source === "EMBED", "PDF lesson source EMBED verified");
  assert(pdfLesson.sortOrder === 5, "Explicit sortOrder respected");

  // 6. Lesson Retrieval
  console.log("\n--- 6. Lesson Retrieval & Module Relation ---");
  const fetchedLesson = await getLessonById(videoLesson.id);
  assert(!!fetchedLesson, "getLessonById retrieves lesson");
  assert(fetchedLesson?.module.id === createdMod.id, "Lesson includes parent module relation");
  assert(fetchedLesson?.module.companyId === acme.id, "Parent module includes tenant companyId");

  // 7. Lesson Update (PATCH /api/lessons/[id] functionality)
  console.log("\n--- 7. Lesson Update ---");
  const updatedLesson = await updateLesson(videoLesson.id, {
    title: "Advanced Secure Coding Walkthrough",
    durationSec: 720,
    content: "Detailed walkthrough notes.",
  });

  assert(updatedLesson.title === "Advanced Secure Coding Walkthrough", "Lesson title updated");
  assert(updatedLesson.durationSec === 720, "Lesson durationSec updated");
  assert(updatedLesson.content === "Detailed walkthrough notes.", "Lesson content updated");

  // 8. Lesson Progress & Safe Deletion
  console.log("\n--- 8. Lesson Progress & Safe Deletion ---");
  const testCandidate = await prisma.user.findFirst({
    where: { companyId: acme.id, role: "USER" },
  });

  if (testCandidate) {
    // Add progress record
    await prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: {
          userId: testCandidate.id,
          lessonId: pdfLesson.id,
        },
      },
      create: {
        userId: testCandidate.id,
        lessonId: pdfLesson.id,
        status: "COMPLETED",
        positionSec: 100,
      },
      update: {
        status: "COMPLETED",
      },
    });

    const progressBefore = await prisma.lessonProgress.findUnique({
      where: {
        userId_lessonId: {
          userId: testCandidate.id,
          lessonId: pdfLesson.id,
        },
      },
    });
    assert(!!progressBefore, "LessonProgress entry created for candidate");

    // Delete lesson
    await deleteLesson(pdfLesson.id);

    const lessonAfter = await prisma.lesson.findUnique({ where: { id: pdfLesson.id } });
    assert(lessonAfter === null, "Lesson deleted from database");

    const progressAfter = await prisma.lessonProgress.findUnique({
      where: {
        userId_lessonId: {
          userId: testCandidate.id,
          lessonId: pdfLesson.id,
        },
      },
    });
    assert(progressAfter === null, "Associated LessonProgress cascaded and deleted safely");
  }

  // 9. Safe Module Deletion (DELETE /api/modules/[id] functionality)
  console.log("\n--- 9. Safe Module Deletion (Tracks & Lessons Cascade) ---");
  const deleteResult = await deleteModule(createdMod.id);
  assert(deleteResult.id === createdMod.id, "deleteModule executed transactionally");

  const modAfterDelete = await prisma.module.findUnique({ where: { id: createdMod.id } });
  assert(modAfterDelete === null, "Module deleted from database");

  const tracksAfterDelete = await prisma.moduleTrack.findMany({ where: { moduleId: createdMod.id } });
  assert(tracksAfterDelete.length === 0, "All ModuleTrack associations cleaned up");

  const remainingLessons = await prisma.lesson.findMany({ where: { moduleId: createdMod.id } });
  assert(remainingLessons.length === 0, "All lessons under module cleaned up");

  // 10. Multi-Tenant Isolation
  console.log("\n--- 10. Tenant Isolation Guarantee ---");
  const acmeModules = await getModulesForTrack(acme.id, undefined, undefined, "ALL");
  const helixModules = await getModulesForTrack(helix.id, undefined, undefined, "ALL");

  const acmeModIds = new Set(acmeModules.map((m) => m.id));
  const hasHelixLeak = helixModules.some((hm) => acmeModIds.has(hm.id));
  assert(!hasHelixLeak, "Zero module leakage across Acme and Helix tenants");

  // 11. API Route Handler Security Checks (Unauthenticated Request Rejection)
  console.log("\n--- 11. API Route Security & Role Guard Enforcement ---");

  // GET /api/modules without session
  const getModReq = new NextRequest("http://localhost:3000/api/modules");
  const getModRes = await getModulesRoute(getModReq);
  assert(getModRes.status === 401, "GET /api/modules returns 401 Unauthorized for unauthenticated request");

  // POST /api/modules without session
  const postModReq = new NextRequest("http://localhost:3000/api/modules", {
    method: "POST",
    body: JSON.stringify({ title: "Test", description: "Desc" }),
  });
  const postModRes = await postModuleRoute(postModReq);
  assert(postModRes.status === 401, "POST /api/modules returns 401 Unauthorized without session");

  // GET /api/modules/[id] without session
  const getModIdReq = new NextRequest("http://localhost:3000/api/modules/fake-id");
  const getModIdRes = await getModuleByIdRoute(getModIdReq, { params: Promise.resolve({ id: "fake-id" }) });
  assert(getModIdRes.status === 401, "GET /api/modules/[id] returns 401 Unauthorized without session");

  // PATCH /api/modules/[id] without session
  const patchModReq = new NextRequest("http://localhost:3000/api/modules/fake-id", {
    method: "PATCH",
    body: JSON.stringify({ title: "New Title" }),
  });
  const patchModRes = await patchModuleRoute(patchModReq, { params: Promise.resolve({ id: "fake-id" }) });
  assert(patchModRes.status === 401, "PATCH /api/modules/[id] returns 401 Unauthorized without session");

  // DELETE /api/modules/[id] without session
  const delModReq = new NextRequest("http://localhost:3000/api/modules/fake-id", { method: "DELETE" });
  const delModRes = await deleteModuleRoute(delModReq, { params: Promise.resolve({ id: "fake-id" }) });
  assert(delModRes.status === 401, "DELETE /api/modules/[id] returns 401 Unauthorized without session");

  // GET /api/lessons without session
  const getLessReq = new NextRequest("http://localhost:3000/api/lessons?moduleId=fake-id");
  const getLessRes = await getLessonsRoute(getLessReq);
  assert(getLessRes.status === 401, "GET /api/lessons returns 401 Unauthorized without session");

  // POST /api/lessons without session
  const postLessReq = new NextRequest("http://localhost:3000/api/lessons", {
    method: "POST",
    body: JSON.stringify({ moduleId: "fake-id", title: "Test Lesson", type: "TEXT" }),
  });
  const postLessRes = await postLessonRoute(postLessReq);
  assert(postLessRes.status === 401, "POST /api/lessons returns 401 Unauthorized without session");

  // GET /api/lessons/[id] without session
  const getLessIdReq = new NextRequest("http://localhost:3000/api/lessons/fake-id");
  const getLessIdRes = await getLessonByIdRoute(getLessIdReq, { params: Promise.resolve({ id: "fake-id" }) });
  assert(getLessIdRes.status === 401, "GET /api/lessons/[id] returns 401 Unauthorized without session");

  // PATCH /api/lessons/[id] without session
  const patchLessReq = new NextRequest("http://localhost:3000/api/lessons/fake-id", {
    method: "PATCH",
    body: JSON.stringify({ title: "Updated Lesson" }),
  });
  const patchLessRes = await patchLessonRoute(patchLessReq, { params: Promise.resolve({ id: "fake-id" }) });
  assert(patchLessRes.status === 401, "PATCH /api/lessons/[id] returns 401 Unauthorized without session");

  // DELETE /api/lessons/[id] without session
  const delLessReq = new NextRequest("http://localhost:3000/api/lessons/fake-id", { method: "DELETE" });
  const delLessRes = await deleteLessonRoute(delLessReq, { params: Promise.resolve({ id: "fake-id" }) });
  assert(delLessRes.status === 401, "DELETE /api/lessons/[id] returns 401 Unauthorized without session");

  console.log("\n=======================================================");
  console.log(`COURSE & LESSON TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("=======================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runCourseLessonSuite()
  .catch((e) => {
    console.error("Test execution failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
