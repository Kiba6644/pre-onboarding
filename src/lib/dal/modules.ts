import { prisma } from "@/lib/db";

export interface CreateLessonInput {
  title: string;
  type: "VIDEO" | "PDF" | "TEXT";
  source?: "UPLOAD" | "EMBED";
  urlOrFileKey?: string | null;
  content?: string | null;
  durationSec?: number | null;
  sortOrder?: number;
}

export interface CreateStandaloneLessonInput {
  moduleId: string;
  title: string;
  type: "VIDEO" | "PDF" | "TEXT";
  source?: "UPLOAD" | "EMBED";
  urlOrFileKey?: string | null;
  content?: string | null;
  durationSec?: number | null;
  sortOrder?: number;
}

export interface UpdateLessonInput {
  title?: string;
  type?: "VIDEO" | "PDF" | "TEXT";
  source?: "UPLOAD" | "EMBED";
  urlOrFileKey?: string | null;
  content?: string | null;
  durationSec?: number | null;
  sortOrder?: number;
}

export interface CreateModuleInput {
  title: string;
  description: string;
  category?: string;
  coverUrl?: string | null;
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  jobTrackIds?: string[];
  lessons?: CreateLessonInput[];
}

export interface UpdateModuleInput {
  title?: string;
  description?: string;
  category?: string;
  coverUrl?: string | null;
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  jobTrackIds?: string[];
}

/**
 * Retrieve all modules for a given company and track.
 * If userId is provided, attaches progress per lesson and calculates completion percentage.
 */
export async function getModulesForTrack(
  companyId: string,
  jobTrackId?: string | null,
  userId?: string,
  statusFilter?: string
) {
  const whereStatus = statusFilter ? statusFilter : "PUBLISHED";

  let modules: any[] = [];

  if (jobTrackId) {
    const trackMappings = await prisma.moduleTrack.findMany({
      where: {
        jobTrackId,
        module: {
          companyId,
          ...(statusFilter === "ALL" ? {} : { status: whereStatus }),
        },
      },
      include: {
        module: {
          include: {
            lessons: {
              orderBy: { sortOrder: "asc" },
              include: userId
                ? {
                    lessonProgress: {
                      where: { userId },
                    },
                  }
                : undefined,
            },
            moduleTracks: {
              include: {
                jobTrack: true,
              },
            },
          },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    modules = trackMappings.map((tm) => tm.module);
  }

  // Fallback or general company modules if no track-specific modules found
  if (modules.length === 0) {
    modules = await prisma.module.findMany({
      where: {
        companyId,
        ...(statusFilter === "ALL" ? {} : { status: whereStatus }),
      },
      include: {
        lessons: {
          orderBy: { sortOrder: "asc" },
          include: userId
            ? {
                lessonProgress: {
                  where: { userId },
                },
              }
            : undefined,
        },
        moduleTracks: {
          include: {
            jobTrack: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  // Process progress metrics for each module
  return modules.map((mod) => {
    const lessons = mod.lessons || [];
    let completedLessons = 0;
    let totalDurationSec = 0;

    const formattedLessons = lessons.map((l: any) => {
      totalDurationSec += l.durationSec || 0;
      const progress = userId && l.lessonProgress?.[0] ? l.lessonProgress[0] : null;
      const isCompleted = progress?.status === "COMPLETED";
      if (isCompleted) completedLessons++;

      return {
        id: l.id,
        moduleId: l.moduleId,
        type: l.type,
        title: l.title,
        source: l.source,
        urlOrFileKey: l.urlOrFileKey,
        content: l.content,
        durationSec: l.durationSec,
        sortOrder: l.sortOrder,
        progress: progress
          ? {
              status: progress.status,
              positionSec: progress.positionSec,
              completedAt: progress.completedAt,
            }
          : {
              status: "NOT_STARTED",
              positionSec: 0,
              completedAt: null,
            },
      };
    });

    const totalLessons = lessons.length;
    const progressPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    return {
      id: mod.id,
      companyId: mod.companyId,
      title: mod.title,
      description: mod.description,
      category: mod.category,
      coverUrl: mod.coverUrl,
      status: mod.status,
      createdAt: mod.createdAt,
      updatedAt: mod.updatedAt,
      totalLessons,
      completedLessons,
      progressPct,
      totalDurationSec,
      tracks: mod.moduleTracks?.map((mt: any) => mt.jobTrack) || [],
      jobTrackIds: mod.moduleTracks?.map((mt: any) => mt.jobTrackId) || [],
      lessons: formattedLessons,
    };
  });
}

/**
 * Retrieve a single module with its lessons and user progress.
 */
export async function getModuleById(moduleId: string, userId?: string) {
  const mod = await prisma.module.findUnique({
    where: { id: moduleId },
    include: {
      lessons: {
        orderBy: { sortOrder: "asc" },
        include: userId
          ? {
              lessonProgress: {
                where: { userId },
              },
            }
          : undefined,
      },
      moduleTracks: {
        include: {
          jobTrack: true,
        },
      },
    },
  });

  if (!mod) return null;

  const lessons = mod.lessons || [];
  let completedLessons = 0;
  let totalDurationSec = 0;

  const formattedLessons = lessons.map((l: any) => {
    totalDurationSec += l.durationSec || 0;
    const progress = userId && l.lessonProgress?.[0] ? l.lessonProgress[0] : null;
    const isCompleted = progress?.status === "COMPLETED";
    if (isCompleted) completedLessons++;

    return {
      id: l.id,
      moduleId: l.moduleId,
      type: l.type,
      title: l.title,
      source: l.source,
      urlOrFileKey: l.urlOrFileKey,
      content: l.content,
      durationSec: l.durationSec,
      sortOrder: l.sortOrder,
      progress: progress
        ? {
            status: progress.status,
            positionSec: progress.positionSec,
            completedAt: progress.completedAt,
          }
        : {
            status: "NOT_STARTED",
            positionSec: 0,
            completedAt: null,
          },
    };
  });

  const totalLessons = lessons.length;
  const progressPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return {
    id: mod.id,
    companyId: mod.companyId,
    title: mod.title,
    description: mod.description,
    category: mod.category,
    coverUrl: mod.coverUrl,
    status: mod.status,
    createdAt: mod.createdAt,
    updatedAt: mod.updatedAt,
    totalLessons,
    completedLessons,
    progressPct,
    totalDurationSec,
    tracks: mod.moduleTracks.map((mt) => mt.jobTrack),
    jobTrackIds: mod.moduleTracks.map((mt) => mt.jobTrackId),
    lessons: formattedLessons,
  };
}

/**
 * Updates a candidate's lesson progress.
 * Logic:
 * - Video watch tracking: resume position and completed at >= 90% watched.
 * - PDF/Text: mark complete on explicit click or completion.
 * - Free navigation: no forced order, no prerequisites.
 */
export async function updateLessonProgress(
  userId: string,
  lessonId: string,
  positionSec: number = 0,
  explicitStatus?: string
) {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
  });

  if (!lesson) {
    throw new Error(`Lesson not found: ${lessonId}`);
  }

  // Retrieve current progress record if any
  const existing = await prisma.lessonProgress.findUnique({
    where: {
      userId_lessonId: {
        userId,
        lessonId,
      },
    },
  });

  let nextStatus = existing?.status || "NOT_STARTED";
  let completedAt = existing?.completedAt;

  if (explicitStatus === "COMPLETED") {
    nextStatus = "COMPLETED";
    if (!completedAt) completedAt = new Date();
  } else if (lesson.type === "VIDEO") {
    // If video reaches >= 90% duration, mark completed
    const duration = lesson.durationSec || 0;
    if (duration > 0 && positionSec >= duration * 0.9) {
      nextStatus = "COMPLETED";
      if (!completedAt) completedAt = new Date();
    } else if (positionSec > 0 && nextStatus !== "COMPLETED") {
      nextStatus = "IN_PROGRESS";
    }
  } else if (positionSec > 0 && nextStatus === "NOT_STARTED") {
    nextStatus = "IN_PROGRESS";
  }

  const updated = await prisma.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId,
        lessonId,
      },
    },
    create: {
      userId,
      lessonId,
      positionSec,
      status: nextStatus,
      completedAt,
    },
    update: {
      positionSec,
      status: nextStatus,
      completedAt,
    },
  });

  return updated;
}

/**
 * Create a new module along with optional lessons and track associations.
 */
export async function createModule(companyId: string, input: CreateModuleInput) {
  const { title, description, category = "TRAINING_MATERIAL", coverUrl, status = "DRAFT", jobTrackIds = [], lessons = [] } = input;

  return await prisma.$transaction(async (tx) => {
    const created = await tx.module.create({
      data: {
        companyId,
        title,
        description,
        category,
        coverUrl: coverUrl || null,
        status,
      },
    });

    if (jobTrackIds.length > 0) {
      for (let i = 0; i < jobTrackIds.length; i++) {
        await tx.moduleTrack.create({
          data: {
            moduleId: created.id,
            jobTrackId: jobTrackIds[i],
            sortOrder: i,
          },
        });
      }
    }

    if (lessons.length > 0) {
      for (let i = 0; i < lessons.length; i++) {
        const l = lessons[i];
        await tx.lesson.create({
          data: {
            moduleId: created.id,
            title: l.title,
            type: l.type,
            source: l.source || "UPLOAD",
            urlOrFileKey: l.urlOrFileKey || null,
            content: l.content || null,
            durationSec: l.durationSec || null,
            sortOrder: l.sortOrder !== undefined ? l.sortOrder : i,
          },
        });
      }
    }

    return created;
  });
}

/**
 * Update module metadata and track associations.
 */
export async function updateModule(moduleId: string, input: UpdateModuleInput) {
  const { title, description, category, coverUrl, status, jobTrackIds } = input;

  return await prisma.$transaction(async (tx) => {
    const updated = await tx.module.update({
      where: { id: moduleId },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(category !== undefined && { category }),
        ...(coverUrl !== undefined && { coverUrl }),
        ...(status !== undefined && { status }),
      },
    });

    if (jobTrackIds !== undefined) {
      // Re-map module tracks
      await tx.moduleTrack.deleteMany({
        where: { moduleId },
      });

      for (let i = 0; i < jobTrackIds.length; i++) {
        await tx.moduleTrack.create({
          data: {
            moduleId,
            jobTrackId: jobTrackIds[i],
            sortOrder: i,
          },
        });
      }
    }

    return updated;
  });
}

/**
 * Reorder modules for a job track.
 */
export async function reorderModules(companyId: string, jobTrackId: string, moduleIdsInOrder: string[]) {
  return await prisma.$transaction(async (tx) => {
    for (let i = 0; i < moduleIdsInOrder.length; i++) {
      const moduleId = moduleIdsInOrder[i];
      await tx.moduleTrack.upsert({
        where: {
          moduleId_jobTrackId: {
            moduleId,
            jobTrackId,
          },
        },
        create: {
          moduleId,
          jobTrackId,
          sortOrder: i,
        },
        update: {
          sortOrder: i,
        },
      });
    }
  });
}

/**
 * Delete module and its track associations safely.
 */
export async function deleteModule(moduleId: string) {
  return await prisma.$transaction(async (tx) => {
    // 1. Delete associated track mappings
    await tx.moduleTrack.deleteMany({
      where: { moduleId },
    });

    // 2. Delete progress and lessons belonging to this module
    const lessons = await tx.lesson.findMany({
      where: { moduleId },
      select: { id: true },
    });

    const lessonIds = lessons.map((l) => l.id);
    if (lessonIds.length > 0) {
      await tx.lessonProgress.deleteMany({
        where: { lessonId: { in: lessonIds } },
      });
      await tx.lesson.deleteMany({
        where: { moduleId },
      });
    }

    // 3. Delete the module itself
    return await tx.module.delete({
      where: { id: moduleId },
    });
  });
}

/**
 * Retrieve a single lesson by ID with its parent module.
 */
export async function getLessonById(lessonId: string) {
  return await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: true,
    },
  });
}

/**
 * Create a new lesson within a module.
 */
export async function createLesson(input: CreateStandaloneLessonInput) {
  let sortOrder = input.sortOrder;
  if (sortOrder === undefined) {
    const lastLesson = await prisma.lesson.findFirst({
      where: { moduleId: input.moduleId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });
    sortOrder = lastLesson ? lastLesson.sortOrder + 1 : 0;
  }

  return await prisma.lesson.create({
    data: {
      moduleId: input.moduleId,
      title: input.title,
      type: input.type,
      source: input.source || "UPLOAD",
      urlOrFileKey: input.urlOrFileKey || null,
      content: input.content || null,
      durationSec: input.durationSec ?? null,
      sortOrder,
    },
  });
}

/**
 * Update lesson fields.
 */
export async function updateLesson(lessonId: string, input: UpdateLessonInput) {
  return await prisma.lesson.update({
    where: { id: lessonId },
    data: {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.type !== undefined && { type: input.type }),
      ...(input.source !== undefined && { source: input.source }),
      ...(input.urlOrFileKey !== undefined && { urlOrFileKey: input.urlOrFileKey }),
      ...(input.content !== undefined && { content: input.content }),
      ...(input.durationSec !== undefined && { durationSec: input.durationSec }),
      ...(input.sortOrder !== undefined && { sortOrder: input.sortOrder }),
    },
  });
}

/**
 * Delete a lesson and its progress records safely.
 */
export async function deleteLesson(lessonId: string) {
  return await prisma.$transaction(async (tx) => {
    await tx.lessonProgress.deleteMany({
      where: { lessonId },
    });
    return await tx.lesson.delete({
      where: { id: lessonId },
    });
  });
}
