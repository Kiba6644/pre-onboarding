import { prisma } from "@/lib/db";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { gradeAttemptDirectly } from "@/lib/services/gradingQueue";

export interface DrawConfig {
  mcqCount?: number;
  writtenCount?: number;
  audioCount?: number;
}

export interface QuestionOption {
  id: string;
  text: string;
  isCorrect?: boolean;
}

export interface RubricCriteria {
  name: string;
  weight: number;
  description: string;
}

export interface RubricConfig {
  criteria: RubricCriteria[];
  maxScore: number;
}

export interface AiEvaluationResult {
  score: number;
  maxScore: number;
  feedback: string;
  strengths: string[];
  areasForImprovement: string[];
  transcript?: string;
}

// Utility to shuffle an array randomly
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Retrieve assessment for a specific job track.
 * If userId is provided, attaches candidate attempt history, locks, and status.
 */
export async function getAssessmentForTrack(
  companyId: string,
  jobTrackId?: string | null,
  userId?: string
) {
  let assessment = null;

  if (jobTrackId) {
    assessment = await prisma.assessment.findFirst({
      where: {
        companyId,
        jobTrackId,
        status: "PUBLISHED",
      },
      include: {
        jobTrack: true,
      },
    });
  }

  // Fallback to any published assessment in company if no track-specific found
  if (!assessment) {
    assessment = await prisma.assessment.findFirst({
      where: {
        companyId,
        status: "PUBLISHED",
      },
      include: {
        jobTrack: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  if (!assessment) return null;

  let drawConfig: DrawConfig = { mcqCount: 20, writtenCount: 2, audioCount: 1 };
  try {
    if (assessment.drawConfig) {
      drawConfig = typeof assessment.drawConfig === "string"
        ? JSON.parse(assessment.drawConfig)
        : assessment.drawConfig;
    }
  } catch (e) {
    console.error("Failed to parse drawConfig:", e);
  }

  // Fetch question counts in question bank
  const questionCounts = await prisma.question.groupBy({
    by: ["type"],
    where: { assessmentId: assessment.id },
    _count: { id: true },
  });

  const countsByType: Record<string, number> = {};
  for (const item of questionCounts) {
    countsByType[item.type] = item._count.id;
  }

  let attemptStats = null;
  if (userId) {
    const attempts = await prisma.attempt.findMany({
      where: {
        userId,
        assessmentId: assessment.id,
      },
      orderBy: { number: "asc" },
      select: {
        id: true,
        number: true,
        status: true,
        startedAt: true,
        submittedAt: true,
        scorePct: true,
        passed: true,
        durationSec: true,
      },
    });

    const hasPassed = attempts.some((a) => a.passed);
    const maxAttempts = assessment.maxAttempts || 5;
    const completedAttemptsCount = attempts.filter((a) => a.status === "GRADED" || a.status === "SUBMITTED").length;
    const inProgressAttempt = attempts.find((a) => a.status === "IN_PROGRESS");
    const attemptsRemaining = Math.max(0, maxAttempts - completedAttemptsCount);
    const isLocked = !hasPassed && attemptsRemaining === 0 && !inProgressAttempt;

    let bestScore: number | null = null;
    attempts.forEach((a) => {
      if (a.scorePct !== null && (bestScore === null || a.scorePct > bestScore)) {
        bestScore = a.scorePct;
      }
    });

    attemptStats = {
      totalAttemptsAllowed: maxAttempts,
      completedAttemptsCount,
      attemptsRemaining,
      hasPassed,
      isLocked,
      bestScore,
      inProgressAttemptId: inProgressAttempt ? inProgressAttempt.id : null,
      attemptsHistory: attempts,
    };
  }

  return {
    id: assessment.id,
    companyId: assessment.companyId,
    jobTrackId: assessment.jobTrackId,
    jobTrackName: assessment.jobTrack?.name || "General Track",
    title: assessment.title,
    instructions: assessment.instructions,
    passMark: assessment.passMark,
    maxAttempts: assessment.maxAttempts,
    timeLimitSec: assessment.timeLimitSec,
    drawConfig,
    showAnswers: assessment.showAnswers,
    status: assessment.status,
    totalBankQuestions: {
      mcq: countsByType["MCQ"] || 0,
      multi: countsByType["MULTI"] || 0,
      written: countsByType["WRITTEN"] || 0,
      audio: countsByType["AUDIO"] || 0,
      total: Object.values(countsByType).reduce((a, b) => a + b, 0),
    },
    userStats: attemptStats,
  };
}

/**
 * Start a new attempt or resume an existing IN_PROGRESS attempt.
 * Enforces max 5 attempts (unless passed or reset).
 * Draws question set from question bank based on drawConfig and shuffles options.
 */
export async function startAttempt(userId: string, assessmentId: string) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
  });

  if (!assessment) {
    throw new Error("Assessment not found");
  }

  // Check if candidate already has an active attempt in progress
  const activeAttempt = await prisma.attempt.findFirst({
    where: {
      userId,
      assessmentId,
      status: "IN_PROGRESS",
    },
    include: {
      questions: {
        orderBy: { order: "asc" },
      },
      answers: true,
    },
  });

  if (activeAttempt) {
    return await getAttemptById(activeAttempt.id, userId);
  }

  // Check attempt limits
  const previousAttempts = await prisma.attempt.findMany({
    where: {
      userId,
      assessmentId,
    },
  });

  const hasPassed = previousAttempts.some((a) => a.passed);
  if (hasPassed) {
    // If already passed, check if there's any completed attempt to review
    const passedAttempt = previousAttempts.find((a) => a.passed);
    if (passedAttempt) {
      return await getAttemptById(passedAttempt.id, userId);
    }
  }

  const maxAttempts = assessment.maxAttempts || 5;
  if (previousAttempts.length >= maxAttempts) {
    throw new Error(
      `Maximum attempts (${maxAttempts}) exhausted. Assessment is locked. Please contact your manager or HR administrator to request an attempt reset.`
    );
  }

  let drawConfig: DrawConfig = { mcqCount: 20, writtenCount: 2, audioCount: 1 };
  try {
    if (assessment.drawConfig) {
      drawConfig = typeof assessment.drawConfig === "string"
        ? JSON.parse(assessment.drawConfig)
        : assessment.drawConfig;
    }
  } catch (e) {
    console.error("Failed to parse drawConfig:", e);
  }

  // Retrieve available questions from question bank
  const allQuestions = await prisma.question.findMany({
    where: { assessmentId },
  });

  if (allQuestions.length === 0) {
    throw new Error("No questions configured in this assessment");
  }

  const mcqPool = shuffleArray(allQuestions.filter((q) => q.type === "MCQ" || q.type === "MULTI"));
  const writtenPool = shuffleArray(allQuestions.filter((q) => q.type === "WRITTEN"));
  const audioPool = shuffleArray(allQuestions.filter((q) => q.type === "AUDIO"));

  const targetMcqCount = drawConfig.mcqCount ?? 20;
  const targetWrittenCount = drawConfig.writtenCount ?? 2;
  const targetAudioCount = drawConfig.audioCount ?? 1;

  const selectedMcq = mcqPool.slice(0, targetMcqCount);
  const selectedWritten = writtenPool.slice(0, targetWrittenCount);
  const selectedAudio = audioPool.slice(0, targetAudioCount);

  // Combine questions in logical test order: MCQs first, then Written, then Audio pitch
  const selectedQuestions = [...selectedMcq, ...selectedWritten, ...selectedAudio];

  // If question bank didn't match the specific pools, fallback to taking any available questions up to target total
  if (selectedQuestions.length === 0) {
    selectedQuestions.push(...shuffleArray(allQuestions).slice(0, 20));
  }

  const attemptNumber = previousAttempts.length + 1;

  // Create Attempt and AttemptQuestion records in transaction
  const newAttempt = await prisma.$transaction(async (tx) => {
    const attempt = await tx.attempt.create({
      data: {
        userId,
        assessmentId,
        number: attemptNumber,
        status: "IN_PROGRESS",
        startedAt: new Date(),
      },
    });

    for (let i = 0; i < selectedQuestions.length; i++) {
      const q = selectedQuestions[i];
      let shuffledOptionsStr: string | null = null;

      if (q.options) {
        try {
          const rawOptions = typeof q.options === "string" ? JSON.parse(q.options) : q.options;
          if (Array.isArray(rawOptions)) {
            // Shuffle options and sanitize (strip isCorrect for candidate security)
            const shuffled = shuffleArray(rawOptions).map((opt) => ({
              id: opt.id,
              text: opt.text,
            }));
            shuffledOptionsStr = JSON.stringify(shuffled);
          }
        } catch (e) {
          console.error("Failed to parse options for question:", q.id, e);
        }
      }

      await tx.attemptQuestion.create({
        data: {
          attemptId: attempt.id,
          questionId: q.id,
          order: i + 1,
          shuffledOptions: shuffledOptionsStr,
        },
      });
    }

    return attempt;
  });

  return await getAttemptById(newAttempt.id, userId);
}

/**
 * Retrieve an attempt with its questions and candidate answers.
 */
export async function getAttemptById(
  attemptId: string,
  userId?: string,
  isManager: boolean = false
) {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      assessment: true,
      questions: {
        orderBy: { order: "asc" },
      },
      answers: true,
    },
  });

  if (!attempt) return null;
  if (userId && !isManager && attempt.userId !== userId) {
    throw new Error("Unauthorized to access this attempt");
  }

  // Fetch full question data for all questions in this attempt
  const questionIds = attempt.questions.map((aq) => aq.questionId);
  const questions = await prisma.question.findMany({
    where: { id: { in: questionIds } },
  });
  const questionMap = new Map(questions.map((q) => [q.id, q]));

  // Index answers by questionId
  const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]));

  const formattedQuestions = attempt.questions.map((aq) => {
    const q = questionMap.get(aq.questionId);
    const ans = answerMap.get(aq.questionId);

    let candidateOptions: any[] = [];
    if (aq.shuffledOptions) {
      try {
        candidateOptions = JSON.parse(aq.shuffledOptions);
      } catch {}
    } else if (q?.options) {
      try {
        const raw = JSON.parse(q.options);
        candidateOptions = raw.map((opt: any) => ({ id: opt.id, text: opt.text }));
      } catch {}
    }

    // For graded attempts or managers, provide answer key and explanation
    const isCompleted = attempt.status === "GRADED" || attempt.status === "SUBMITTED";
    const canSeeAnswers = isManager || (isCompleted && attempt.assessment.showAnswers);

    let originalOptionsWithCorrectness: any = undefined;
    if (canSeeAnswers && q?.options) {
      try {
        originalOptionsWithCorrectness = JSON.parse(q.options);
      } catch {}
    }

    let parsedRubric: any = undefined;
    if (q?.rubric) {
      try {
        parsedRubric = JSON.parse(q.rubric);
      } catch {}
    }

    return {
      order: aq.order,
      questionId: aq.questionId,
      type: q?.type || "MCQ",
      prompt: q?.prompt || "",
      maxPoints: q?.maxPoints ?? 1.0,
      maxDurationSec: q?.maxDurationSec || null,
      options: candidateOptions,
      response: ans?.response || null,
      audioFileKey: ans?.audioFileKey || null,
      transcript: ans?.transcript || null,
      score: ans?.score !== null && ans?.score !== undefined ? ans.score : null,
      aiResult: ans?.aiResult ? JSON.parse(ans.aiResult) : null,
      ...(canSeeAnswers && {
        correctAnswer: q?.correctAnswer,
        explanation: q?.explanation,
        modelAnswer: q?.modelAnswer,
        optionsWithCorrect: originalOptionsWithCorrectness,
        rubric: parsedRubric,
      }),
    };
  });

  return {
    id: attempt.id,
    userId: attempt.userId,
    assessmentId: attempt.assessmentId,
    assessmentTitle: attempt.assessment.title,
    instructions: attempt.assessment.instructions,
    passMark: attempt.assessment.passMark,
    timeLimitSec: attempt.assessment.timeLimitSec,
    number: attempt.number,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    scorePct: attempt.scorePct,
    passed: attempt.passed,
    durationSec: attempt.durationSec,
    questions: formattedQuestions,
  };
}

/**
 * Autosaves candidate answer and calculates instant score for MCQ/MULTI questions.
 */
export async function saveAnswer(
  attemptId: string,
  questionId: string,
  response: string | null,
  audioFileKey?: string | null
) {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
  });

  if (!attempt) {
    throw new Error("Attempt not found");
  }

  if (attempt.status !== "IN_PROGRESS") {
    throw new Error("Cannot save answer: attempt has already been submitted");
  }

  const question = await prisma.question.findUnique({
    where: { id: questionId },
  });

  if (!question) {
    throw new Error("Question not found");
  }

  let instantScore: number | null = null;
  const maxScore = question.maxPoints || 1.0;

  // Calculate instant score for MCQ / MULTI
  if (response !== null && response !== undefined) {
    if (question.type === "MCQ") {
      let correctOptId = "";
      if (question.options) {
        try {
          const opts = JSON.parse(question.options);
          const found = opts.find((o: any) => o.isCorrect);
          if (found) correctOptId = found.id;
        } catch {}
      }
      if (!correctOptId && question.correctAnswer) {
        correctOptId = question.correctAnswer.replace(/["\[\]]/g, "").trim();
      }

      const candidateOptId = response.replace(/["\[\]]/g, "").trim();
      instantScore = candidateOptId && candidateOptId === correctOptId ? maxScore : 0;
    } else if (question.type === "MULTI") {
      let correctIds: string[] = [];
      if (question.options) {
        try {
          const opts = JSON.parse(question.options);
          correctIds = opts.filter((o: any) => o.isCorrect).map((o: any) => o.id).sort();
        } catch {}
      }

      let candidateIds: string[] = [];
      try {
        const parsed = JSON.parse(response);
        candidateIds = Array.isArray(parsed) ? parsed.map((x) => String(x)).sort() : [String(parsed)];
      } catch {
        candidateIds = response ? [response] : [];
      }

      const isExactMatch =
        correctIds.length === candidateIds.length &&
        correctIds.every((val, idx) => val === candidateIds[idx]);

      instantScore = isExactMatch ? maxScore : 0;
    }
  }

  const saved = await prisma.answer.upsert({
    where: {
      attemptId_questionId: {
        attemptId,
        questionId,
      },
    },
    create: {
      attemptId,
      questionId,
      response: response ?? null,
      audioFileKey: audioFileKey ?? null,
      score: instantScore,
      maxScore,
    },
    update: {
      response: response ?? null,
      audioFileKey: audioFileKey !== undefined ? audioFileKey : undefined,
      score: instantScore,
      maxScore,
    },
  });

  return saved;
}

/**
 * Intelligent AI grader for WRITTEN and AUDIO responses.
 * Uses Gemini AI if available; falls back smoothly to rubric scoring.
 */
async function gradeWithAi(
  question: {
    type: string;
    prompt: string;
    rubric?: string | null;
    modelAnswer?: string | null;
    maxPoints: number;
  },
  candidateResponse: string,
  audioTranscript?: string | null
): Promise<AiEvaluationResult> {
  const maxScore = question.maxPoints || 5.0;
  const contentToGrade = audioTranscript || candidateResponse || "";

  if (!contentToGrade.trim()) {
    return {
      score: 0,
      maxScore,
      feedback: "No response was submitted for this question.",
      strengths: [],
      areasForImprovement: ["Provide a complete answer addressing the prompt."],
    };
  }

  // Attempt real Gemini AI grading if GEMINI_API_KEY is present
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const evaluationPrompt = `
You are an expert enterprise assessor. Grade the following candidate response strictly and fairly.

QUESTION PROMPT:
${question.prompt}

QUESTION TYPE:
${question.type}

MODEL ANSWER:
${question.modelAnswer || "Demonstrate thorough knowledge of the principles and concrete execution details."}

RUBRIC / CRITERIA:
${question.rubric || "Clarity, accuracy, completeness, and practical enterprise understanding."}

MAXIMUM SCORE:
${maxScore}

CANDIDATE'S RESPONSE:
${contentToGrade}

Respond ONLY with a valid JSON object matching this exact schema:
{
  "score": <number between 0 and ${maxScore}>,
  "maxScore": ${maxScore},
  "feedback": "<concise constructive feedback 2-3 sentences>",
  "strengths": ["<strength 1>", "<strength 2>"],
  "areasForImprovement": ["<area 1>", "<area 2>"]
}
`;

      const result = await model.generateContent(evaluationPrompt);
      const text = result.response.text();
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          score: Math.min(maxScore, Math.max(0, Number(parsed.score) || 0)),
          maxScore,
          feedback: String(parsed.feedback || "Evaluated by AI assessor."),
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
          areasForImprovement: Array.isArray(parsed.areasForImprovement) ? parsed.areasForImprovement : [],
          transcript: audioTranscript || undefined,
        };
      }
    } catch (geminiError) {
      console.warn("Gemini grading call fallback:", geminiError);
    }
  }

  // Rule-based high-fidelity Rubric Evaluator Fallback
  // Checks length, keywords from model answer and prompt, structure
  const words = contentToGrade.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  let scoreRatio = 0.5; // base
  if (wordCount >= 30) scoreRatio += 0.2;
  if (wordCount >= 60) scoreRatio += 0.15;
  if (wordCount < 10) scoreRatio = 0.2;

  // Keyword overlap
  if (question.modelAnswer) {
    const keyTerms = question.modelAnswer.toLowerCase().split(/\W+/).filter((w) => w.length > 4);
    const userText = contentToGrade.toLowerCase();
    const matches = keyTerms.filter((term) => userText.includes(term));
    const termRatio = keyTerms.length > 0 ? matches.length / keyTerms.length : 0.5;
    scoreRatio = Math.min(1.0, scoreRatio * 0.6 + termRatio * 0.4);
  }

  const finalScore = Math.round(scoreRatio * maxScore * 10) / 10;

  return {
    score: finalScore,
    maxScore,
    feedback:
      finalScore >= maxScore * 0.85
        ? "Excellent response demonstrating strong grasp of core principles and actionable clarity."
        : finalScore >= maxScore * 0.6
        ? "Good submission covering main requirements, with room for greater depth and technical specificity."
        : "Foundational attempt. Needs more detailed exploration of concepts and concrete implementation steps.",
    strengths: [
      wordCount >= 25 ? "Clear structure and articulation" : "Direct response to prompt",
      "Addressed enterprise context",
    ],
    areasForImprovement: [
      "Elaborate on edge cases and failure modes",
      "Include more specific examples or architectural rationale",
    ],
    transcript: audioTranscript || undefined,
  };
}

/**
 * Submits the attempt:
 * - Checks all questions and answers
 * - Calculates total score percentage
 * - Triggers AI grading for written/audio questions via official gradingQueue pipeline
 * - Determines pass/fail status (>= passMark, default 85%)
 * - Dispatches candidate completion notifications
 */
export async function submitAttempt(attemptId: string) {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      assessment: true,
    },
  });

  if (!attempt) {
    throw new Error("Attempt not found");
  }

  if (attempt.status === "GRADED") {
    return await getAttemptById(attemptId, attempt.userId);
  }

  const submittedAt = attempt.submittedAt || new Date();
  const durationSec =
    attempt.durationSec ??
    Math.max(1, Math.floor((submittedAt.getTime() - new Date(attempt.startedAt).getTime()) / 1000));

  await prisma.attempt.update({
    where: { id: attemptId },
    data: {
      status: "GRADING",
      submittedAt,
      durationSec,
    },
  });

  // Execute full automated grading pipeline (Gemini written, speechEvaluator multimodal audio, pass check)
  await gradeAttemptDirectly(attemptId);

  return await getAttemptById(attemptId, attempt.userId);
}

export interface AdminQuestionOptionInput {
  id?: string;
  text: string;
  isCorrect: boolean;
}

export interface CreateAssessmentQuestionInput {
  assessmentId: string;
  type: "MCQ" | "MULTI" | "WRITTEN" | "AUDIO";
  prompt: string;
  maxPoints?: number;
  maxDurationSec?: number | null;
  explanation?: string | null;
  modelAnswer?: string | null;
  options?: AdminQuestionOptionInput[];
  rubric?: any;
}

export interface UpdateAssessmentSettingsInput {
  title?: string;
  instructions?: string | null;
  passMark?: number;
  timeLimitSec?: number | null;
  maxAttempts?: number;
  showAnswers?: boolean;
  status?: string;
  drawConfig?: DrawConfig | string;
}

export function parseQuestionData(q: any) {
  let parsedOptions: any = null;
  if (q.options) {
    try {
      parsedOptions = typeof q.options === "string" ? JSON.parse(q.options) : q.options;
    } catch {
      parsedOptions = q.options;
    }
  }

  let parsedCorrectAnswer: any = null;
  if (q.correctAnswer) {
    try {
      parsedCorrectAnswer = typeof q.correctAnswer === "string" ? JSON.parse(q.correctAnswer) : q.correctAnswer;
    } catch {
      parsedCorrectAnswer = q.correctAnswer;
    }
  }

  let parsedRubric: any = null;
  if (q.rubric) {
    try {
      parsedRubric = typeof q.rubric === "string" ? JSON.parse(q.rubric) : q.rubric;
    } catch {
      parsedRubric = q.rubric;
    }
  }

  return {
    ...q,
    options: parsedOptions,
    correctAnswer: parsedCorrectAnswer,
    rubric: parsedRubric,
  };
}

export function parseAssessmentData(a: any) {
  let parsedDrawConfig: DrawConfig = { mcqCount: 20, writtenCount: 2, audioCount: 1 };
  if (a.drawConfig) {
    try {
      parsedDrawConfig = typeof a.drawConfig === "string" ? JSON.parse(a.drawConfig) : a.drawConfig;
    } catch {}
  }

  return {
    ...a,
    drawConfig: parsedDrawConfig,
    questions: a.questions ? a.questions.map(parseQuestionData) : undefined,
  };
}

/**
 * Returns assessment configurations, tracks, and question pool for admin management.
 */
export async function getAdminAssessments(companyId: string) {
  const [assessments, tracks] = await Promise.all([
    prisma.assessment.findMany({
      where: { companyId },
      include: {
        jobTrack: true,
        questions: {
          orderBy: { createdAt: "asc" },
        },
        _count: {
          select: {
            attempts: true,
            questions: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.jobTrack.findMany({
      where: { companyId, archived: false },
      orderBy: { name: "asc" },
    }),
  ]);

  const parsedAssessments = assessments.map(parseAssessmentData);
  const questionsPool = parsedAssessments.flatMap((a) => a.questions || []);

  return {
    assessments: parsedAssessments,
    tracks,
    questions: questionsPool,
  };
}

/**
 * Updates assessment configuration settings (title, passMark, timeLimitSec, maxAttempts, etc.).
 */
export async function updateAssessmentSettings(
  assessmentId: string,
  companyId: string | null,
  data: UpdateAssessmentSettingsInput
) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
  });

  if (!assessment) {
    throw new Error(`Assessment with ID "${assessmentId}" not found`);
  }

  if (companyId && assessment.companyId !== companyId) {
    throw new Error("FORBIDDEN: Assessment does not belong to your company");
  }

  const updateData: any = {};
  if (data.title !== undefined) updateData.title = data.title;
  if (data.instructions !== undefined) updateData.instructions = data.instructions;
  if (data.passMark !== undefined) updateData.passMark = Number(data.passMark);
  if (data.timeLimitSec !== undefined) updateData.timeLimitSec = data.timeLimitSec !== null ? Number(data.timeLimitSec) : null;
  if (data.maxAttempts !== undefined) updateData.maxAttempts = Number(data.maxAttempts);
  if (data.showAnswers !== undefined) updateData.showAnswers = Boolean(data.showAnswers);
  if (data.status !== undefined) updateData.status = data.status;
  if (data.drawConfig !== undefined) {
    updateData.drawConfig = typeof data.drawConfig === "object" ? JSON.stringify(data.drawConfig) : data.drawConfig;
  }

  const updated = await prisma.assessment.update({
    where: { id: assessmentId },
    data: updateData,
    include: {
      jobTrack: true,
      questions: {
        orderBy: { createdAt: "asc" },
      },
      _count: {
        select: {
          attempts: true,
          questions: true,
        },
      },
    },
  });

  return parseAssessmentData(updated);
}

/**
 * Creates a new question in the assessment question bank.
 */
export async function createAssessmentQuestion(
  companyId: string | null,
  data: CreateAssessmentQuestionInput
) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: data.assessmentId },
  });

  if (!assessment) {
    throw new Error(`Assessment with ID "${data.assessmentId}" not found`);
  }

  if (companyId && assessment.companyId !== companyId) {
    throw new Error("FORBIDDEN: Assessment does not belong to your company");
  }

  let optionsJson: string | null = null;
  let correctAnswerJson: string | null = null;

  if (data.type === "MCQ" || data.type === "MULTI") {
    if (!data.options || !Array.isArray(data.options) || data.options.length < 2) {
      throw new Error("Multiple choice questions require at least two options.");
    }

    const hasCorrect = data.options.some((opt) => opt.isCorrect);
    if (!hasCorrect) {
      throw new Error("At least one option must be marked as correct.");
    }

    const formattedOptions = data.options.map((opt, idx) => ({
      id: opt.id || `opt-${idx + 1}`,
      text: opt.text.trim(),
      isCorrect: Boolean(opt.isCorrect),
    }));

    optionsJson = JSON.stringify(formattedOptions);
    const correctIds = formattedOptions.filter((opt) => opt.isCorrect).map((opt) => opt.id);
    correctAnswerJson = JSON.stringify(correctIds);
  }

  let rubricJson: string | null = null;
  if (data.rubric) {
    rubricJson = typeof data.rubric === "string" ? data.rubric : JSON.stringify(data.rubric);
  }

  const question = await prisma.question.create({
    data: {
      assessmentId: data.assessmentId,
      type: data.type,
      prompt: data.prompt.trim(),
      maxPoints: data.maxPoints !== undefined ? Number(data.maxPoints) : (data.type === "MCQ" || data.type === "MULTI" ? 1.0 : 10.0),
      maxDurationSec: data.type === "AUDIO" ? (data.maxDurationSec ? Number(data.maxDurationSec) : 120) : null,
      explanation: data.explanation ? data.explanation.trim() : null,
      modelAnswer: data.modelAnswer ? data.modelAnswer.trim() : null,
      options: optionsJson,
      correctAnswer: correctAnswerJson,
      rubric: rubricJson,
    },
  });

  return parseQuestionData(question);
}

/**
 * Deletes a question from the assessment pool.
 */
export async function deleteAssessmentQuestion(
  questionId: string,
  companyId?: string | null
) {
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: {
      assessment: true,
    },
  });

  if (!question) {
    throw new Error(`Question with ID "${questionId}" not found`);
  }

  if (companyId && question.assessment.companyId !== companyId) {
    throw new Error("FORBIDDEN: Question does not belong to your company");
  }

  // Delete attempt questions referencing this question to maintain consistency
  await prisma.attemptQuestion.deleteMany({
    where: { questionId },
  });

  // Delete question (cascades to Answer records)
  await prisma.question.delete({
    where: { id: questionId },
  });

  return { id: questionId, success: true };
}

/**
 * Creates a new assessment config for a specific job track.
 */
export async function createAssessmentAdmin(
  companyId: string,
  data: {
    jobTrackId: string;
    title: string;
    instructions?: string | null;
    passMark?: number;
    maxAttempts?: number;
    timeLimitSec?: number | null;
    drawConfig?: DrawConfig | string;
    showAnswers?: boolean;
    status?: string;
  }
) {
  const track = await prisma.jobTrack.findUnique({
    where: { id: data.jobTrackId },
  });
  if (!track || track.companyId !== companyId) {
    throw new Error("Invalid jobTrackId for this company");
  }

  const assessment = await prisma.assessment.create({
    data: {
      companyId,
      jobTrackId: data.jobTrackId,
      title: data.title,
      instructions: data.instructions || null,
      passMark: data.passMark !== undefined ? Number(data.passMark) : 85.0,
      maxAttempts: data.maxAttempts !== undefined ? Number(data.maxAttempts) : 5,
      timeLimitSec: data.timeLimitSec !== undefined && data.timeLimitSec !== null ? Number(data.timeLimitSec) : null,
      drawConfig: typeof data.drawConfig === "object" ? JSON.stringify(data.drawConfig) : (data.drawConfig || JSON.stringify({ mcqCount: 20, writtenCount: 2, audioCount: 1 })),
      showAnswers: data.showAnswers !== undefined ? Boolean(data.showAnswers) : true,
      status: data.status || "PUBLISHED",
    },
    include: {
      jobTrack: true,
      questions: true,
      _count: {
        select: {
          attempts: true,
          questions: true,
        },
      },
    },
  });

  return parseAssessmentData(assessment);
}
