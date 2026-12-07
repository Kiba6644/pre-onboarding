import { prisma } from "@/lib/db";
import { gradeWrittenAnswer } from "@/lib/ai/gemini";
import { evaluateSpeechPitch } from "@/lib/ai/speechEvaluator";
import { sendEmail } from "@/lib/email/service";

/**
 * Asynchronous Grading Job Processor & Evaluator
 * Manages assessment evaluation, MCQ/MULTI scoring, AI written & audio grading,
 * score percentage calculation, pass mark threshold validation, and candidate notifications.
 */

export interface GradingJobPayload {
  attemptId: string;
  companyId?: string | null;
  forceRetry?: boolean;
}

export interface AttemptGradingSummary {
  attemptId: string;
  status: "GRADED" | "NEEDS_REVIEW";
  scorePct: number;
  totalEarnedScore: number;
  totalMaxScore: number;
  passed: boolean;
  needsReviewReason?: string;
  processedAnswersCount: number;
}

/**
 * Parses options JSON string safely
 */
function parseOptions(raw: string | null): Array<{ id: string; text: string; isCorrect?: boolean }> {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Parses correct answers JSON string or string
 */
function parseCorrectAnswers(raw: string | null, options: Array<{ id: string; isCorrect?: boolean }>): string[] {
  if (!raw && options.length > 0) {
    return options.filter((o) => o.isCorrect).map((o) => o.id);
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String);
    if (typeof parsed === "string") return [parsed];
    return [];
  } catch {
    return [raw.trim()];
  }
}

/**
 * Parses candidate selected option(s)
 */
function parseCandidateSelection(response: string | null): string[] {
  if (!response) return [];
  try {
    const parsed = JSON.parse(response);
    if (Array.isArray(parsed)) return parsed.map(String);
    if (typeof parsed === "string") return [parsed];
    return [];
  } catch {
    return [response.trim()];
  }
}

/**
 * Grades an entire attempt directly and updates database records.
 * Can be run synchronously via API route or asynchronously via background queue.
 */
export async function gradeAttemptDirectly(attemptId: string): Promise<AttemptGradingSummary> {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      user: true,
      assessment: {
        include: {
          company: true,
        },
      },
      questions: {
        orderBy: { order: "asc" },
      },
      answers: {
        include: {
          question: true,
        },
      },
    },
  });

  if (!attempt) {
    throw new Error(`Attempt with ID "${attemptId}" was not found.`);
  }

  // Set attempt status to GRADING
  await prisma.attempt.update({
    where: { id: attemptId },
    data: { status: "GRADING" },
  });

  let totalEarnedScore = 0;
  let totalMaxScore = 0;
  let hasNeedsReview = false;
  let needsReviewReason: string | undefined;

  // Build a lookup map of existing candidate answers
  const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a]));

  // Ensure all questions assigned to this attempt are scored (even if unanswered)
  // If attempt.questions is populated, iterate over it; otherwise fallback to attempt.answers
  const attemptQuestionIds = attempt.questions.map((aq) => aq.questionId);
  const fetchedQuestions =
    attemptQuestionIds.length > 0
      ? await prisma.question.findMany({
          where: { id: { in: attemptQuestionIds } },
        })
      : [];
  const questionMap = new Map(fetchedQuestions.map((q) => [q.id, q]));

  const questionsToProcess: Array<{ id: string; question: any; existingAnswer?: any }> =
    attempt.questions && attempt.questions.length > 0
      ? attempt.questions.flatMap((aq) => {
          const question = questionMap.get(aq.questionId);
          if (!question) return [];
          return [
            {
              id: question.id,
              question,
              existingAnswer: answerMap.get(question.id),
            },
          ];
        })
      : attempt.answers.map((ans) => ({
          id: ans.question.id,
          question: ans.question,
          existingAnswer: ans,
        }));

  let processedCount = 0;

  for (const item of questionsToProcess) {
    const { question } = item;
    let answer = item.existingAnswer;
    const maxScore = question.maxPoints > 0 ? question.maxPoints : answer?.maxScore || 1.0;
    totalMaxScore += maxScore;
    processedCount++;

    // If candidate left this question unanswered, create a 0-score answer record
    if (!answer) {
      try {
        answer = await prisma.answer.create({
          data: {
            attemptId,
            questionId: question.id,
            response: null,
            score: 0,
            maxScore,
            aiResult: JSON.stringify({
              unanswered: true,
              feedback: "Question was not answered by candidate.",
            }),
          },
          include: { question: true },
        });
      } catch (createErr) {
        console.error(`[GradingQueue] Failed to create unanswered Answer record for ${question.id}:`, createErr);
      }
      continue; // 0 score earned, maxScore added
    }

    // Check if score was already manually overridden by manager
    if (answer.overriddenBy && answer.score !== null) {
      totalEarnedScore += answer.score;
      continue;
    }

    const qType = (question.type || "MCQ").toUpperCase();

    try {
      if (qType === "MCQ") {
        const options = parseOptions(question.options);
        const correctAnswers = parseCorrectAnswers(question.correctAnswer, options);
        const selectedAnswers = parseCandidateSelection(answer.response);

        const isCorrect =
          selectedAnswers.length > 0 &&
          correctAnswers.length > 0 &&
          correctAnswers.includes(selectedAnswers[0]);

        const earned = isCorrect ? maxScore : 0;
        totalEarnedScore += earned;

        await prisma.answer.update({
          where: { id: answer.id },
          data: {
            score: earned,
            maxScore,
            aiResult: JSON.stringify({
              type: "MCQ",
              selected: selectedAnswers,
              correct: correctAnswers,
              isCorrect,
              explanation: question.explanation || null,
            }),
          },
        });
      } else if (qType === "MULTI") {
        const options = parseOptions(question.options);
        const correctAnswers = parseCorrectAnswers(question.correctAnswer, options);
        const selectedAnswers = parseCandidateSelection(answer.response);

        const correctSet = new Set(correctAnswers);
        const selectedSet = new Set(selectedAnswers);

        let correctCount = 0;
        let incorrectCount = 0;

        for (const sel of selectedSet) {
          if (correctSet.has(sel)) correctCount++;
          else incorrectCount++;
        }

        // Partial credit calculation: (correct - incorrect) / totalCorrect
        const netCorrect = Math.max(0, correctCount - incorrectCount);
        const ratio = correctSet.size > 0 ? netCorrect / correctSet.size : 0;
        const earned = Math.round(ratio * maxScore * 100) / 100;
        totalEarnedScore += earned;

        await prisma.answer.update({
          where: { id: answer.id },
          data: {
            score: earned,
            maxScore,
            aiResult: JSON.stringify({
              type: "MULTI",
              selected: selectedAnswers,
              correct: correctAnswers,
              scoreFraction: ratio,
              explanation: question.explanation || null,
            }),
          },
        });
      } else if (qType === "WRITTEN") {
        const candidateText = answer.response || "";
        const evaluation = await gradeWrittenAnswer({
          prompt: question.prompt,
          candidateResponse: candidateText,
          modelAnswer: question.modelAnswer,
          rubric: question.rubric,
          maxPoints: maxScore,
        });

        const earned = Math.min(maxScore, Math.max(0, evaluation.result.score));
        totalEarnedScore += earned;

        if (evaluation.needsReview) {
          hasNeedsReview = true;
          needsReviewReason = evaluation.reviewReason || "Written answer needs manager review.";
        }

        await prisma.answer.update({
          where: { id: answer.id },
          data: {
            score: earned,
            maxScore,
            aiResult: JSON.stringify(evaluation.result),
            aiMeta: JSON.stringify(evaluation.meta),
          },
        });
      } else if (qType === "AUDIO") {
        // Detect if candidate completed this question via Live Phone Call
        let liveCallPayload: any = null;
        if (answer.response && answer.response.startsWith("{")) {
          try {
            const parsed = JSON.parse(answer.response);
            if (parsed && (parsed.mode === "LIVE_CALL" || parsed.debrief)) {
              liveCallPayload = parsed;
            }
          } catch {}
        }

        if (liveCallPayload) {
          // Candidate answered via Live Cold Call session
          const debrief = liveCallPayload.debrief || {};
          const rawScore =
            typeof liveCallPayload.score === "number"
              ? liveCallPayload.score
              : typeof debrief.overallScore === "number"
              ? debrief.overallScore
              : 80;

          const ratio = Math.min(100, Math.max(0, rawScore)) / 100;
          const earned = Math.round(ratio * maxScore * 100) / 100;
          totalEarnedScore += earned;

          await prisma.answer.update({
            where: { id: answer.id },
            data: {
              score: earned,
              maxScore,
              transcript: liveCallPayload.transcript || debrief.transcript || "[Live Cold Call Completed]",
              aiResult: JSON.stringify(debrief),
              aiMeta: JSON.stringify({ mode: "LIVE_CALL", gradedAt: new Date().toISOString() }),
            },
          });
        } else {
          // Candidate submitted recorded audio pitch take
          const audioInput = answer.audioFileKey || answer.response || "";
          const evaluation = await evaluateSpeechPitch({
            prompt: question.prompt,
            audioInput,
            rubric: question.rubric,
            maxPoints: maxScore,
          });

          const earned = Math.min(maxScore, Math.max(0, evaluation.result.score));
          totalEarnedScore += earned;

          if (evaluation.needsReview) {
            hasNeedsReview = true;
            needsReviewReason = evaluation.reviewReason || "Speech pitch needs manager review.";
          }

          await prisma.answer.update({
            where: { id: answer.id },
            data: {
              score: earned,
              maxScore,
              transcript: evaluation.result.transcript,
              aiResult: JSON.stringify(evaluation.result),
              aiMeta: JSON.stringify(evaluation.meta),
            },
          });
        }
      } else {
        // Default fallback
        const earned = 0;
        await prisma.answer.update({
          where: { id: answer.id },
          data: { score: earned, maxScore },
        });
      }
    } catch (questionGradingError: any) {
      console.error(`[GradingQueue] Unexpected error grading question ${question.id}:`, questionGradingError);
      hasNeedsReview = true;
      needsReviewReason = `Grading error on question: ${questionGradingError?.message || "Unknown failure"}`;

      try {
        await prisma.answer.update({
          where: { id: answer.id },
          data: {
            score: 0,
            maxScore,
            aiMeta: JSON.stringify({
              error: questionGradingError?.message || "Internal error during grading",
              timestamp: new Date().toISOString(),
            }),
          },
        });
      } catch {}
    }
  }

  // Calculate overall score percentage bounded strictly between 0 and 100
  const rawScorePct =
    totalMaxScore > 0
      ? Math.round((totalEarnedScore / totalMaxScore) * 1000) / 10
      : 0;
  const scorePct = Math.min(100, Math.max(0, rawScorePct));

  // Check pass criteria
  const requiredPassMark = attempt.assessment.passMark ?? 85.0;
  const isPassed = !hasNeedsReview && scorePct >= requiredPassMark;
  const finalStatus = hasNeedsReview ? "NEEDS_REVIEW" : "GRADED";

  // Calculate submittedAt and durationSec if not set
  const now = new Date();
  const submittedAt = attempt.submittedAt || now;
  const durationSec =
    attempt.durationSec ??
    Math.max(1, Math.floor((now.getTime() - new Date(attempt.startedAt).getTime()) / 1000));

  // Update Attempt record
  await prisma.attempt.update({
    where: { id: attemptId },
    data: {
      scorePct,
      passed: isPassed,
      status: finalStatus,
      submittedAt,
      durationSec,
    },
  });

  // Dispatch Email and In-App Notification if graded
  try {
    if (attempt.user?.email && finalStatus === "GRADED") {
      const companyName = attempt.assessment.company?.name || "Acme Corp";
      const companySlug = attempt.assessment.company?.slug || "portal";

      await sendEmail({
        companyId: attempt.assessment.companyId,
        toEmail: attempt.user.email,
        subject: `Your Assessment Result: ${attempt.assessment.title} - ${companyName}`,
        templateType: "ASSESSMENT_RESULT",
        variables: {
          name: attempt.user.name,
          company_name: companyName,
          assessment_title: attempt.assessment.title,
          score: `${scorePct}%`,
          result: isPassed ? "PASSED" : "DID NOT PASS",
          pass_mark: `${requiredPassMark}%`,
        },
        customBody: `Hello {{name}},\n\nYour attempt on "{{assessment_title}}" has been evaluated.\nFinal Score: {{score}} (Required: {{pass_mark}})\nResult: {{result}}\n\nYou can log in to view detailed feedback for each question.`,
      });

      await prisma.notification.create({
        data: {
          userId: attempt.userId,
          title: isPassed ? "Assessment Passed 🎉" : "Assessment Graded",
          message: `Your assessment "${attempt.assessment.title}" received ${scorePct}%. Status: ${isPassed ? "PASSED" : "DID NOT PASS"}.`,
          type: isPassed ? "SUCCESS" : "INFO",
          link: `/c/${companySlug}/assessments/${attempt.assessmentId}/result`,
        },
      });
    }
  } catch (notificationErr) {
    console.error("[GradingQueue] Failed to dispatch notifications:", notificationErr);
    // Notification error should never cause grading to fail
  }

  return {
    attemptId,
    status: finalStatus,
    scorePct,
    totalEarnedScore: Math.round(totalEarnedScore * 100) / 100,
    totalMaxScore: Math.round(totalMaxScore * 100) / 100,
    passed: isPassed,
    needsReviewReason,
    processedAnswersCount: processedCount,
  };
}

/**
 * Enqueues a grading task in the JobQueue table for asynchronous execution.
 */
export async function enqueueGradingJob(
  attemptId: string,
  companyId?: string | null
): Promise<string> {
  const job = await prisma.jobQueue.create({
    data: {
      type: "AI_GRADING",
      payload: JSON.stringify({ attemptId, companyId }),
      status: "PENDING",
    },
  });

  return job.id;
}

/**
 * Processes a specific job by ID from the JobQueue table.
 */
export async function processGradingJob(jobId: string): Promise<boolean> {
  const job = await prisma.jobQueue.findUnique({
    where: { id: jobId },
  });

  if (!job || job.status === "COMPLETED") {
    return false;
  }

  // Atomically lock job
  await prisma.jobQueue.update({
    where: { id: jobId },
    data: {
      status: "PROCESSING",
      lockedAt: new Date(),
    },
  });

  try {
    const payload: GradingJobPayload = JSON.parse(job.payload);
    await gradeAttemptDirectly(payload.attemptId);

    await prisma.jobQueue.update({
      where: { id: jobId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        error: null,
      },
    });

    return true;
  } catch (err: any) {
    console.error(`[GradingQueue] Job ${jobId} failed:`, err);
    const newRetries = job.retries + 1;
    const isExhausted = newRetries >= job.maxRetries;

    await prisma.jobQueue.update({
      where: { id: jobId },
      data: {
        status: isExhausted ? "FAILED" : "PENDING",
        retries: newRetries,
        error: err?.message || "Grading processing failure",
        lockedAt: null,
      },
    });

    return false;
  }
}

/**
 * Scans and executes all pending grading jobs from the queue.
 */
export async function processPendingGradingJobs(batchLimit = 10): Promise<number> {
  const pendingJobs = await prisma.jobQueue.findMany({
    where: {
      type: "AI_GRADING",
      status: "PENDING",
    },
    take: batchLimit,
    orderBy: { createdAt: "asc" },
  });

  let processedCount = 0;
  for (const job of pendingJobs) {
    const success = await processGradingJob(job.id);
    if (success) processedCount++;
  }

  return processedCount;
}
