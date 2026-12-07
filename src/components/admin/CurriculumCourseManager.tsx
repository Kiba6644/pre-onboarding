"use client";

import React, { useState, useEffect, useMemo } from "react";
import { ParsedCompany } from "@/lib/dal/tenant";
import {
  BookOpen,
  Plus,
  Trash2,
  Edit3,
  ChevronDown,
  ChevronRight,
  Video,
  FileText,
  Sparkles,
  Clock,
  CheckCircle2,
  Award,
  HelpCircle,
  Mic,
  Settings,
  Layers,
  ExternalLink,
  AlertCircle,
  Check,
  X,
  Sliders,
  Play,
  RotateCcw,
  ListPlus,
  Tag,
  Search,
  Filter,
  GripVertical,
} from "lucide-react";

interface JobTrack {
  id: string;
  name: string;
  description?: string | null;
}

interface Lesson {
  id: string;
  moduleId: string;
  type: string;
  title: string;
  source: string;
  urlOrFileKey?: string | null;
  content?: string | null;
  durationSec?: number | null;
  sortOrder: number;
}

interface Module {
  id: string;
  companyId: string;
  title: string;
  description: string;
  category: string;
  coverUrl?: string | null;
  status: string;
  lessons: Lesson[];
  moduleTracks: Array<{ jobTrack: JobTrack }>;
  createdAt?: string;
}

interface Question {
  id: string;
  assessmentId: string;
  type: string;
  prompt: string;
  options?: string | null;
  correctAnswer?: string | null;
  rubric?: string | null;
  modelAnswer?: string | null;
  maxPoints: number;
  maxDurationSec?: number | null;
  explanation?: string | null;
}

interface Assessment {
  id: string;
  companyId: string;
  jobTrackId: string;
  title: string;
  instructions?: string | null;
  passMark: number;
  maxAttempts: number;
  timeLimitSec?: number | null;
  drawConfig?: string;
  showAnswers: boolean;
  status: string;
  jobTrack?: JobTrack;
  questions: Question[];
}

interface RubricCriterion {
  name: string;
  weight: number;
  description: string;
}

const DEFAULT_9_GEMINI_RUBRICS: RubricCriterion[] = [
  { name: "Content Clarity & Value Prop", weight: 1.5, description: "Clear articulation of product core value without jargon confusion." },
  { name: "Pitch Structure", weight: 1.5, description: "Follows Hook → Solution → Proof → Decisive CTA progression." },
  { name: "Persuasiveness & ROI", weight: 1.5, description: "Compelling urgency, downtime cost framing, and business rationale." },
  { name: "Professional Tone", weight: 1.0, description: "Consultative, polished, and executive-level maturity." },
  { name: "Confidence & Energy", weight: 1.0, description: "Authoritative vocal projection and steady conviction." },
  { name: "Pace & Cadence (130-160 WPM)", weight: 1.0, description: "Maintains optimal spoken cadence of 130 to 160 words per minute." },
  { name: "Diction & Technical Enunciation", weight: 1.0, description: "Crisp pronunciation of enterprise and architecture terminology." },
  { name: "Filler Word Elimination", weight: 0.75, description: "Minimal or zero verbal fillers (um, uh, you know, like)." },
  { name: "Persona Relevance", weight: 0.75, description: "Tailored specifically to priorities of the executive buyer persona." },
];

export default function CurriculumCourseManager({
  company,
}: {
  company: ParsedCompany;
}) {
  const [activeSubTab, setActiveSubTab] = useState<"courses" | "certification">("courses");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Data
  const [modules, setModules] = useState<Module[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [jobTracks, setJobTracks] = useState<JobTrack[]>([]);

  // Accordion state
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  // Drag-and-drop state
  const [draggedModuleId, setDraggedModuleId] = useState<string | null>(null);
  const [dragOverModuleId, setDragOverModuleId] = useState<string | null>(null);
  const [draggedLesson, setDraggedLesson] = useState<{ moduleId: string; lessonId: string } | null>(null);
  const [dragOverLessonId, setDragOverLessonId] = useState<string | null>(null);

  const handleModuleDragStart = (e: React.DragEvent, moduleId: string) => {
    setDraggedModuleId(moduleId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", moduleId);
  };

  const handleModuleDragOver = (e: React.DragEvent, targetModuleId: string) => {
    e.preventDefault();
    if (!draggedModuleId || draggedModuleId === targetModuleId) return;
    e.dataTransfer.dropEffect = "move";
    setDragOverModuleId(targetModuleId);
  };

  const handleModuleDrop = async (e: React.DragEvent, targetModuleId: string) => {
    e.preventDefault();
    const sourceId = draggedModuleId;
    setDraggedModuleId(null);
    setDragOverModuleId(null);
    if (!sourceId || sourceId === targetModuleId) return;

    const oldIndex = modules.findIndex((m) => m.id === sourceId);
    const newIndex = modules.findIndex((m) => m.id === targetModuleId);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = [...modules];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);

    // Optimistic update
    setModules(reordered);

    try {
      await Promise.all(
        reordered.map((mod, idx) =>
          fetch(`/api/modules/${mod.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sortOrder: idx,
              ...(selectedTrackFilter !== "ALL" ? { jobTrackId: selectedTrackFilter } : {}),
            }),
          })
        )
      );
    } catch (err) {
      console.error("Failed to persist module order:", err);
      setError("Failed to save module order");
    }
  };

  const handleModuleDragEnd = () => {
    setDraggedModuleId(null);
    setDragOverModuleId(null);
  };

  const handleLessonDragStart = (e: React.DragEvent, moduleId: string, lessonId: string) => {
    e.stopPropagation();
    setDraggedLesson({ moduleId, lessonId });
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", lessonId);
  };

  const handleLessonDragOver = (e: React.DragEvent, moduleId: string, targetLessonId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedLesson || draggedLesson.moduleId !== moduleId || draggedLesson.lessonId === targetLessonId) return;
    e.dataTransfer.dropEffect = "move";
    setDragOverLessonId(targetLessonId);
  };

  const handleLessonDrop = async (e: React.DragEvent, moduleId: string, targetLessonId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const source = draggedLesson;
    setDraggedLesson(null);
    setDragOverLessonId(null);
    if (!source || source.moduleId !== moduleId || source.lessonId === targetLessonId) return;

    const mod = modules.find((m) => m.id === moduleId);
    if (!mod) return;

    const oldIndex = mod.lessons.findIndex((l) => l.id === source.lessonId);
    const newIndex = mod.lessons.findIndex((l) => l.id === targetLessonId);
    if (oldIndex === -1 || newIndex === -1) return;

    const reorderedLessons = [...mod.lessons];
    const [moved] = reorderedLessons.splice(oldIndex, 1);
    reorderedLessons.splice(newIndex, 0, moved);
    const updatedLessons = reorderedLessons.map((l, idx) => ({ ...l, sortOrder: idx }));

    // Optimistic update
    setModules((prev) =>
      prev.map((m) => (m.id === moduleId ? { ...m, lessons: updatedLessons } : m))
    );

    try {
      await Promise.all(
        updatedLessons.map((lesson, idx) =>
          fetch(`/api/lessons/${lesson.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sortOrder: idx }),
          })
        )
      );
    } catch (err) {
      console.error("Failed to persist lesson order:", err);
      setError("Failed to save lesson order");
    }
  };

  const handleLessonDragEnd = () => {
    setDraggedLesson(null);
    setDragOverLessonId(null);
  };

  // Filters
  const [selectedTrackFilter, setSelectedTrackFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [questionTypeFilter, setQuestionTypeFilter] = useState<string>("ALL");

  // Selected Assessment for certification view
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>("");

  // Modals state
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [moduleForm, setModuleForm] = useState({
    title: "",
    description: "",
    category: "Training Material",
    status: "PUBLISHED",
    jobTrackIds: [] as string[],
  });

  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [targetModuleId, setTargetModuleId] = useState<string>("");
  const [lessonForm, setLessonForm] = useState({
    title: "",
    type: "VIDEO" as "VIDEO" | "TEXT" | "PRACTICE",
    source: "UPLOAD" as "UPLOAD" | "EMBED",
    urlOrFileKey: "",
    content: "",
    durationMin: 5,
    sortOrder: 0,
  });

  const [examModalOpen, setExamModalOpen] = useState(false);
  const [examForm, setExamForm] = useState({
    title: "",
    instructions: "",
    passMark: 85,
    maxAttempts: 5,
    timeLimitMin: 60,
    status: "PUBLISHED",
  });

  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [questionForm, setQuestionForm] = useState({
    type: "MCQ" as "MCQ" | "WRITTEN" | "AUDIO",
    prompt: "",
    maxPoints: 1,
    explanation: "",
    options: [
      { id: "opt-1", text: "", isCorrect: true },
      { id: "opt-2", text: "", isCorrect: false },
      { id: "opt-3", text: "", isCorrect: false },
      { id: "opt-4", text: "", isCorrect: false },
    ],
    modelAnswer: "",
    maxDurationSec: 90,
    rubricCriteria: [] as RubricCriterion[],
  });

  // Delete confirmation
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    type: "module" | "lesson" | "question";
    id: string;
    title: string;
  } | null>(null);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  // Fetch full curriculum
  const loadCurriculum = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/companies/${company.id}/curriculum`);
      if (!res.ok) throw new Error("Failed to load curriculum records");
      const data = await res.json();
      setModules(data.modules || []);
      setAssessments(data.assessments || []);
      setJobTracks(data.jobTracks || []);

      // Auto expand first module by default
      if (data.modules?.length > 0 && Object.keys(expandedModules).length === 0) {
        setExpandedModules({ [data.modules[0].id]: true });
      }

      // Default selected assessment
      if (data.assessments?.length > 0 && !selectedAssessmentId) {
        setSelectedAssessmentId(data.assessments[0].id);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load curriculum data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCurriculum();
  }, [company.id]);

  const toggleModuleExpand = (modId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [modId]: !prev[modId],
    }));
  };

  // Current active assessment
  const activeAssessment = useMemo(() => {
    if (!assessments.length) return null;
    return (
      assessments.find((a) => a.id === selectedAssessmentId) || assessments[0]
    );
  }, [assessments, selectedAssessmentId]);

  // Filtered modules
  const filteredModules = useMemo(() => {
    return modules.filter((m) => {
      const matchesSearch =
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.category.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (selectedTrackFilter === "ALL") return true;

      return m.moduleTracks.some((mt) => mt.jobTrack?.id === selectedTrackFilter);
    });
  }, [modules, searchQuery, selectedTrackFilter]);

  // Filtered questions
  const filteredQuestions = useMemo(() => {
    if (!activeAssessment) return [];
    return activeAssessment.questions.filter((q) => {
      if (questionTypeFilter === "ALL") return true;
      return q.type === questionTypeFilter;
    });
  }, [activeAssessment, questionTypeFilter]);

  // ==========================================
  // MODULE CRUD
  // ==========================================
  const handleOpenCreateModule = () => {
    setEditingModule(null);
    setModuleForm({
      title: "",
      description: "",
      category: "Product Architecture",
      status: "PUBLISHED",
      jobTrackIds: jobTracks.map((t) => t.id),
    });
    setModuleModalOpen(true);
  };

  const handleOpenEditModule = (mod: Module) => {
    setEditingModule(mod);
    setModuleForm({
      title: mod.title,
      description: mod.description,
      category: mod.category,
      status: mod.status,
      jobTrackIds: mod.moduleTracks.map((mt) => mt.jobTrack.id),
    });
    setModuleModalOpen(true);
  };

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      if (editingModule) {
        const res = await fetch(`/api/modules/${editingModule.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(moduleForm),
        });
        if (!res.ok) throw new Error("Failed to update module");
        showToast("Module updated successfully");
      } else {
        const res = await fetch(`/api/modules`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...moduleForm,
            companyId: company.id,
          }),
        });
        if (!res.ok) throw new Error("Failed to create module");
        showToast("New training module published");
      }
      setModuleModalOpen(false);
      await loadCurriculum();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // LESSON CRUD
  // ==========================================
  const handleOpenCreateLesson = (modId: string) => {
    setEditingLesson(null);
    setTargetModuleId(modId);
    const mod = modules.find((m) => m.id === modId);
    const nextSortOrder = (mod?.lessons.length || 0);

    setLessonForm({
      title: "",
      type: "VIDEO",
      source: "UPLOAD",
      urlOrFileKey: "",
      content: "",
      durationMin: 5,
      sortOrder: nextSortOrder,
    });
    setLessonModalOpen(true);
  };

  const handleOpenEditLesson = (modId: string, lesson: Lesson) => {
    setEditingLesson(lesson);
    setTargetModuleId(modId);
    const durationMin = lesson.durationSec ? Math.round(lesson.durationSec / 60) : 0;

    let computedType: "VIDEO" | "TEXT" | "PRACTICE" = "TEXT";
    if (lesson.type === "VIDEO") computedType = "VIDEO";
    else if (
      lesson.title.toLowerCase().includes("practice") ||
      lesson.title.toLowerCase().includes("studio") ||
      lesson.content?.includes("Practice Studio")
    ) {
      computedType = "PRACTICE";
    }

    setLessonForm({
      title: lesson.title,
      type: computedType,
      source: (lesson.source as any) || "UPLOAD",
      urlOrFileKey: lesson.urlOrFileKey || "",
      content: lesson.content || "",
      durationMin: durationMin || 5,
      sortOrder: lesson.sortOrder,
    });
    setLessonModalOpen(true);
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const payload = {
        moduleId: targetModuleId,
        title: lessonForm.title,
        type: lessonForm.type === "PRACTICE" ? "TEXT" : lessonForm.type,
        source: lessonForm.source,
        urlOrFileKey: lessonForm.urlOrFileKey || null,
        content:
          lessonForm.type === "PRACTICE"
            ? (lessonForm.content || `<p>Welcome to the Interactive Practice Studio. Record and benchmark your verbal delivery before taking the graded certification exam.</p>`)
            : lessonForm.content,
        durationSec: lessonForm.durationMin * 60,
        sortOrder: Number(lessonForm.sortOrder),
      };

      if (editingLesson) {
        const res = await fetch(`/api/lessons/${editingLesson.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to update lesson");
        showToast("Lesson updated");
      } else {
        const res = await fetch(`/api/lessons`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to create lesson");
        showToast("Lesson added to module");
      }
      setLessonModalOpen(false);
      // Auto expand the target module
      setExpandedModules((prev) => ({ ...prev, [targetModuleId]: true }));
      await loadCurriculum();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // EXAM SETTINGS
  // ==========================================
  const handleOpenExamSettings = () => {
    if (!activeAssessment) return;
    setExamForm({
      title: activeAssessment.title,
      instructions: activeAssessment.instructions || "",
      passMark: activeAssessment.passMark,
      maxAttempts: activeAssessment.maxAttempts,
      timeLimitMin: activeAssessment.timeLimitSec
        ? Math.round(activeAssessment.timeLimitSec / 60)
        : 60,
      status: activeAssessment.status,
    });
    setExamModalOpen(true);
  };

  const handleSaveExamSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssessment) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/assessments/${activeAssessment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: examForm.title,
          instructions: examForm.instructions,
          passMark: Number(examForm.passMark),
          maxAttempts: Number(examForm.maxAttempts),
          timeLimitSec: examForm.timeLimitMin ? Number(examForm.timeLimitMin) * 60 : null,
          status: examForm.status,
        }),
      });
      if (!res.ok) throw new Error("Failed to update certification exam rules");
      showToast("Certification Exam settings saved");
      setExamModalOpen(false);
      await loadCurriculum();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // QUESTION CRUD
  // ==========================================
  const handleOpenCreateQuestion = (defaultType: "MCQ" | "WRITTEN" | "AUDIO" = "MCQ") => {
    setEditingQuestion(null);
    let rubricCriteria: RubricCriterion[] = [];
    let prompt = "";
    let maxPoints = 1;
    let maxDurationSec = 90;

    if (defaultType === "AUDIO") {
      rubricCriteria = [...DEFAULT_9_GEMINI_RUBRICS];
      prompt = "Record your 90-second spoken pitch evaluated across all 9 core dimensions by Google Gemini.";
      maxPoints = 10;
    } else if (defaultType === "WRITTEN") {
      rubricCriteria = [
        { name: "Hook & Problem Framing", weight: 2.5, description: "Directly articulates acute buyer pain points." },
        { name: "Autonomous Solution Pivot", weight: 2.5, description: "Explains architecture and predictive resolution." },
        { name: "Quantified Proof & Compliance", weight: 2.5, description: "Cites tangible metrics and enterprise compliance standards." },
        { name: "Decisive Call-to-Action", weight: 2.5, description: "Presents low-friction next milestone." },
      ];
      prompt = "Draft your complete 90-second written elevator pitch script using the 4-pillar narrative architecture.";
      maxPoints = 10;
    }

    setQuestionForm({
      type: defaultType,
      prompt,
      maxPoints,
      explanation: "",
      options: [
        { id: "opt-1", text: "", isCorrect: true },
        { id: "opt-2", text: "", isCorrect: false },
        { id: "opt-3", text: "", isCorrect: false },
        { id: "opt-4", text: "", isCorrect: false },
      ],
      modelAnswer: "",
      maxDurationSec,
      rubricCriteria,
    });
    setQuestionModalOpen(true);
  };

  const handleOpenEditQuestion = (q: Question) => {
    setEditingQuestion(q);
    let parsedOptions = [
      { id: "opt-1", text: "", isCorrect: true },
      { id: "opt-2", text: "", isCorrect: false },
    ];
    let parsedRubricCriteria: RubricCriterion[] = [];

    if (q.options) {
      try {
        const raw = JSON.parse(q.options);
        if (Array.isArray(raw)) {
          let correctIds: string[] = [];
          if (q.correctAnswer) {
            try {
              const c = JSON.parse(q.correctAnswer);
              correctIds = Array.isArray(c) ? c : [c];
            } catch {
              correctIds = [q.correctAnswer];
            }
          }
          parsedOptions = raw.map((opt) => ({
            id: opt.id,
            text: opt.text,
            isCorrect: correctIds.includes(opt.id) || !!opt.isCorrect,
          }));
        }
      } catch (e) {
        console.error("Failed to parse options", e);
      }
    }

    if (q.rubric) {
      try {
        const parsed = JSON.parse(q.rubric);
        if (parsed?.criteria && Array.isArray(parsed.criteria)) {
          parsedRubricCriteria = parsed.criteria;
        }
      } catch (e) {
        console.error("Failed to parse rubric", e);
      }
    }

    setQuestionForm({
      type: q.type as any,
      prompt: q.prompt,
      maxPoints: q.maxPoints,
      explanation: q.explanation || "",
      options: parsedOptions,
      modelAnswer: q.modelAnswer || "",
      maxDurationSec: q.maxDurationSec || 90,
      rubricCriteria: parsedRubricCriteria,
    });
    setQuestionModalOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssessment) return;
    setActionLoading(true);
    try {
      const correctOptionIds = questionForm.options
        .filter((o) => o.isCorrect)
        .map((o) => o.id);

      const payload: any = {
        assessmentId: activeAssessment.id,
        type: questionForm.type,
        prompt: questionForm.prompt,
        maxPoints: Number(questionForm.maxPoints),
        explanation: questionForm.explanation || null,
      };

      if (questionForm.type === "MCQ") {
        payload.options = questionForm.options.map((o) => ({
          id: o.id,
          text: o.text,
          isCorrect: o.isCorrect,
        }));
        payload.correctAnswer = correctOptionIds;
        payload.rubric = null;
        payload.modelAnswer = null;
        payload.maxDurationSec = null;
      } else if (questionForm.type === "WRITTEN") {
        payload.options = null;
        payload.correctAnswer = null;
        payload.modelAnswer = questionForm.modelAnswer;
        payload.rubric = {
          criteria: questionForm.rubricCriteria,
          maxScore: Number(questionForm.maxPoints),
        };
        payload.maxDurationSec = null;
      } else if (questionForm.type === "AUDIO") {
        payload.options = null;
        payload.correctAnswer = null;
        payload.modelAnswer = null;
        payload.maxDurationSec = Number(questionForm.maxDurationSec);
        payload.rubric = {
          criteria: questionForm.rubricCriteria,
          maxScore: Number(questionForm.maxPoints),
        };
      }

      if (editingQuestion) {
        const res = await fetch(`/api/questions/${editingQuestion.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to update question");
        showToast("Question updated");
      } else {
        const res = await fetch(`/api/questions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to add question to bank");
        showToast("New question added to bank");
      }
      setQuestionModalOpen(false);
      await loadCurriculum();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // DELETE CONFIRMATION
  // ==========================================
  const executeDelete = async () => {
    if (!deleteDialog) return;
    setActionLoading(true);
    try {
      if (deleteDialog.type === "module") {
        const res = await fetch(`/api/modules/${deleteDialog.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed to delete module");
        showToast("Module deleted");
      } else if (deleteDialog.type === "lesson") {
        const res = await fetch(`/api/lessons/${deleteDialog.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed to delete lesson");
        showToast("Lesson deleted");
      } else if (deleteDialog.type === "question") {
        const res = await fetch(`/api/questions/${deleteDialog.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed to delete question");
        showToast("Question removed from bank");
      }
      setDeleteDialog(null);
      await loadCurriculum();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg border border-status-success-border bg-status-success-bg text-status-success text-xs font-semibold animate-fadeInUp">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Curriculum Studio Sub-Nav */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab("courses")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md flex items-center gap-2 transition-all ${
              activeSubTab === "courses"
                ? "bg-brand text-brand-fg shadow-xs"
                : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Training Modules & Lessons</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                activeSubTab === "courses"
                  ? "bg-brand-fg/20 text-brand-fg"
                  : "bg-surface-subtle text-ink-muted"
              }`}
            >
              {modules.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("certification")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md flex items-center gap-2 transition-all ${
              activeSubTab === "certification"
                ? "bg-brand text-brand-fg shadow-xs"
                : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Final Certification & Exam</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                activeSubTab === "certification"
                  ? "bg-brand-fg/20 text-brand-fg"
                  : "bg-surface-subtle text-ink-muted"
              }`}
            >
              {activeAssessment?.questions.length || 0}
            </span>
          </button>
        </div>

        {/* Global actions / Track filter */}
        <div className="flex items-center gap-2.5">
          {jobTracks.length > 1 && (
            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
              <Filter className="w-3.5 h-3.5" />
              <select
                value={selectedTrackFilter}
                onChange={(e) => setSelectedTrackFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded border border-border bg-surface text-ink focus:outline-hidden"
              >
                <option value="ALL">All Job Tracks ({jobTracks.length})</option>
                {jobTracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeSubTab === "courses" ? (
            <button
              type="button"
              onClick={handleOpenCreateModule}
              className="px-3.5 py-2 rounded-md text-xs font-semibold text-white shadow-xs transition-all flex items-center gap-1.5"
              style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Module</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenExamSettings}
                className="px-3 py-1.5 rounded text-xs font-semibold border border-border bg-surface hover:bg-surface-subtle text-ink flex items-center gap-1.5 transition-colors"
              >
                <Sliders className="w-3.5 h-3.5 text-ink-muted" />
                <span>Exam Rules</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenCreateQuestion("MCQ")}
                className="px-3.5 py-1.5 rounded text-xs font-semibold text-white shadow-xs transition-all flex items-center gap-1.5"
                style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Question</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Areas */}
      {loading ? (
        <div className="py-16 text-center text-xs text-ink-muted flex flex-col items-center justify-center gap-3">
          <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          <span>Loading curriculum structure...</span>
        </div>
      ) : activeSubTab === "courses" ? (
        // ==========================================
        // VIEW 1: MODULES & LESSONS ACCORDION
        // ==========================================
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg border border-border bg-surface-subtle/50 flex flex-col">
              <span className="text-[11px] font-medium text-ink-muted uppercase">Modules</span>
              <span className="text-xl font-bold font-mono tracking-tight text-ink mt-0.5">
                {modules.length}
              </span>
            </div>
            <div className="p-3.5 rounded-lg border border-border bg-surface-subtle/50 flex flex-col">
              <span className="text-[11px] font-medium text-ink-muted uppercase">Total Lessons</span>
              <span className="text-xl font-bold font-mono tracking-tight text-ink mt-0.5">
                {modules.reduce((acc, m) => acc + m.lessons.length, 0)}
              </span>
            </div>
            <div className="p-3.5 rounded-lg border border-border bg-surface-subtle/50 flex flex-col">
              <span className="text-[11px] font-medium text-ink-muted uppercase">Total Training Time</span>
              <span className="text-xl font-bold font-mono tracking-tight text-ink mt-0.5">
                {Math.round(
                  modules.reduce(
                    (acc, m) =>
                      acc + m.lessons.reduce((lAcc, l) => lAcc + (l.durationSec || 0), 0),
                    0
                  ) / 60
                )}{" "}
                <span className="text-xs font-normal text-ink-muted">mins</span>
              </span>
            </div>
            <div className="p-3.5 rounded-lg border border-border bg-surface-subtle/50 flex flex-col">
              <span className="text-[11px] font-medium text-ink-muted uppercase">Status</span>
              <div className="flex items-center gap-2 mt-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
                  {modules.filter((m) => m.status === "PUBLISHED").length} Live
                </span>
                {modules.some((m) => m.status === "DRAFT") && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-warning">
                    <span className="w-1.5 h-1.5 rounded-full bg-status-warning" />
                    {modules.filter((m) => m.status === "DRAFT").length} Draft
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Module List Accordion */}
          {filteredModules.length === 0 ? (
            <div className="py-12 text-center rounded-lg border border-dashed border-border bg-surface-subtle/30 p-8 space-y-3">
              <BookOpen className="w-8 h-8 mx-auto text-ink-faint" />
              <h3 className="text-sm font-semibold text-ink">No modules found</h3>
              <p className="text-xs text-ink-muted max-w-sm mx-auto">
                No training modules match your filters. Create your first module to begin structuring courses for your candidates.
              </p>
              <button
                type="button"
                onClick={handleOpenCreateModule}
                className="mt-2 px-4 py-2 text-xs font-semibold rounded bg-brand text-brand-fg inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Module</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredModules.map((moduleItem, index) => {
                const isExpanded = !!expandedModules[moduleItem.id];
                const totalModSec = moduleItem.lessons.reduce(
                  (acc, l) => acc + (l.durationSec || 0),
                  0
                );
                const totalModMin = Math.round(totalModSec / 60);

                return (
                  <div
                    key={moduleItem.id}
                    draggable
                    onDragStart={(e) => handleModuleDragStart(e, moduleItem.id)}
                    onDragOver={(e) => handleModuleDragOver(e, moduleItem.id)}
                    onDrop={(e) => handleModuleDrop(e, moduleItem.id)}
                    onDragEnd={handleModuleDragEnd}
                    className={`rounded-lg border bg-surface overflow-hidden transition-all shadow-2xs ${
                      draggedModuleId === moduleItem.id
                        ? "opacity-50 border-brand"
                        : dragOverModuleId === moduleItem.id
                        ? "border-brand ring-2 ring-brand/20"
                        : "border-border"
                    }`}
                  >
                    {/* Module Accordion Header */}
                    <div
                      className="p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-surface-subtle/40 transition-colors select-none"
                      onClick={() => toggleModuleExpand(moduleItem.id)}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className="cursor-grab active:cursor-grabbing text-ink-faint hover:text-ink-muted shrink-0"
                          title="Drag to reorder module"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <GripVertical className="w-4 h-4" />
                        </div>
                        <div className="w-7 h-7 rounded-md bg-surface-subtle border border-border flex items-center justify-center shrink-0 text-ink-muted">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-mono text-ink-faint">
                              MOD {String(index + 1).padStart(2, "0")}
                            </span>
                            <h3 className="text-sm font-semibold text-ink tracking-tight truncate">
                              {moduleItem.title}
                            </h3>
                            {/* Category Pill */}
                            <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider bg-surface-subtle text-ink-muted border border-border-subtle">
                              {moduleItem.category}
                            </span>
                            {/* Status Badge */}
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide ${
                                moduleItem.status === "PUBLISHED"
                                  ? "bg-status-success-bg text-status-success border border-status-success-border"
                                  : "bg-status-warning-bg text-status-warning border border-status-warning-border"
                              }`}
                            >
                              {moduleItem.status}
                            </span>
                          </div>

                          <p className="text-xs text-ink-muted line-clamp-1 mt-0.5">
                            {moduleItem.description}
                          </p>
                        </div>
                      </div>

                      {/* Header Right Actions */}
                      <div
                        className="flex items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="text-right hidden sm:block mr-2">
                          <span className="text-xs font-semibold text-ink">
                            {moduleItem.lessons.length} {moduleItem.lessons.length === 1 ? "lesson" : "lessons"}
                          </span>
                          <span className="text-[11px] text-ink-muted block font-mono">
                            ~{totalModMin} mins
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenCreateLesson(moduleItem.id)}
                          className="px-2.5 py-1.5 rounded text-xs font-medium border border-border bg-surface hover:bg-surface-subtle text-ink flex items-center gap-1 transition-colors"
                          title="Add Lesson"
                        >
                          <Plus className="w-3.5 h-3.5 text-brand" />
                          <span className="hidden md:inline">Lesson</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditModule(moduleItem)}
                          className="p-1.5 rounded text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors"
                          title="Edit Module"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setDeleteDialog({
                              isOpen: true,
                              type: "module",
                              id: moduleItem.id,
                              title: moduleItem.title,
                            })
                          }
                          className="p-1.5 rounded text-ink-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                          title="Delete Module"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Module Track Association Pills */}
                    {moduleItem.moduleTracks.length > 0 && (
                      <div className="px-4 pb-2.5 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] uppercase font-semibold text-ink-faint">
                          Assigned to:
                        </span>
                        {moduleItem.moduleTracks.map((mt) => (
                          <span
                            key={mt.jobTrack.id}
                            className="px-2 py-0.5 rounded text-[10px] font-medium bg-brand/10 text-brand border border-brand/20"
                          >
                            {mt.jobTrack.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Expandable Lessons List */}
                    {isExpanded && (
                      <div className="border-t border-border-subtle bg-surface-subtle/20 p-4 space-y-2">
                        {moduleItem.lessons.length === 0 ? (
                          <div className="py-6 text-center text-xs text-ink-muted">
                            <p>No lessons added to this module yet.</p>
                            <button
                              type="button"
                              onClick={() => handleOpenCreateLesson(moduleItem.id)}
                              className="mt-2 text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add first lesson</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {moduleItem.lessons.map((lesson, lIdx) => {
                              const isVideo = lesson.type === "VIDEO";
                              const isPractice =
                                lesson.title.toLowerCase().includes("practice") ||
                                lesson.title.toLowerCase().includes("studio") ||
                                lesson.content?.includes("Practice Studio");

                              const lessonMin = lesson.durationSec
                                ? Math.round(lesson.durationSec / 60)
                                : 0;

                              return (
                                <div
                                  key={lesson.id}
                                  draggable
                                  onDragStart={(e) => handleLessonDragStart(e, moduleItem.id, lesson.id)}
                                  onDragOver={(e) => handleLessonDragOver(e, moduleItem.id, lesson.id)}
                                  onDrop={(e) => handleLessonDrop(e, moduleItem.id, lesson.id)}
                                  onDragEnd={handleLessonDragEnd}
                                  className={`p-3 rounded-md border bg-surface hover:border-border transition-all flex items-center justify-between gap-3 group ${
                                    draggedLesson?.lessonId === lesson.id
                                      ? "opacity-50 border-brand"
                                      : dragOverLessonId === lesson.id
                                      ? "border-brand ring-2 ring-brand/20"
                                      : "border-border-subtle"
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className="cursor-grab active:cursor-grabbing text-ink-faint hover:text-ink-muted shrink-0"
                                      title="Drag to reorder lesson"
                                    >
                                      <GripVertical className="w-3.5 h-3.5" />
                                    </div>
                                    <span className="text-xs font-mono text-ink-faint w-5 shrink-0 text-right">
                                      #{lIdx + 1}
                                    </span>

                                    {/* Type Icon Indicator */}
                                    <div
                                      className={`w-7 h-7 rounded flex items-center justify-center shrink-0 ${
                                        isPractice
                                          ? "bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400"
                                          : isVideo
                                          ? "bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
                                          : "bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400"
                                      }`}
                                    >
                                      {isPractice ? (
                                        <Sparkles className="w-3.5 h-3.5" />
                                      ) : isVideo ? (
                                        <Video className="w-3.5 h-3.5" />
                                      ) : (
                                        <FileText className="w-3.5 h-3.5" />
                                      )}
                                    </div>

                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <h4 className="text-xs font-semibold text-ink truncate">
                                          {lesson.title}
                                        </h4>
                                        {isPractice && (
                                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                                            Interactive AI Practice
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 text-[11px] text-ink-muted mt-0.5">
                                        <span className="uppercase text-[10px] font-mono">
                                          {isPractice
                                            ? "AI Studio"
                                            : isVideo
                                            ? `${lesson.source} Video`
                                            : "Text / Reading"}
                                        </span>
                                        {lesson.urlOrFileKey && (
                                          <>
                                            <span>•</span>
                                            <span className="font-mono text-[10px] text-ink-faint truncate max-w-xs">
                                              {lesson.urlOrFileKey}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-[11px] font-mono text-ink-muted flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-ink-faint" />
                                      {lessonMin}m
                                    </span>

                                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditLesson(moduleItem.id, lesson)}
                                        className="p-1 rounded text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors"
                                        title="Edit Lesson"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteDialog({
                                            isOpen: true,
                                            type: "lesson",
                                            id: lesson.id,
                                            title: lesson.title,
                                          })
                                        }
                                        className="p-1 rounded text-ink-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                                        title="Delete Lesson"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        // ==========================================
        // VIEW 2: FINAL CERTIFICATION & QUESTION BANK
        // ==========================================
        <div className="space-y-6">
          {/* Assessment Header Card */}
          {activeAssessment && (
            <div className="card-paper p-5 border border-border rounded-lg bg-surface space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-brand/10 text-brand border border-brand/20">
                      Final Qualification Exam
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide ${
                        activeAssessment.status === "PUBLISHED"
                          ? "bg-status-success-bg text-status-success border border-status-success-border"
                          : "bg-status-warning-bg text-status-warning border border-status-warning-border"
                      }`}
                    >
                      {activeAssessment.status}
                    </span>
                  </div>
                  <h3 className="text-base font-bold tracking-tight text-ink mt-1">
                    {activeAssessment.title}
                  </h3>
                  <p className="text-xs text-ink-muted mt-1 max-w-2xl">
                    {activeAssessment.instructions ||
                      "Complete this final certification assignment to qualify for company onboarding and trigger official offer release."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleOpenExamSettings}
                  className="px-3 py-1.5 rounded text-xs font-semibold border border-border bg-surface hover:bg-surface-subtle text-ink flex items-center gap-1.5 self-start shrink-0 transition-colors"
                >
                  <Sliders className="w-3.5 h-3.5 text-brand" />
                  <span>Configure Rules</span>
                </button>
              </div>

              {/* Exam Rules Pill Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border-subtle">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-ink-faint">
                    Passing Threshold
                  </span>
                  <span className="text-sm font-bold font-mono text-ink mt-0.5">
                    {activeAssessment.passMark}% Score
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-ink-faint">
                    Max Attempts
                  </span>
                  <span className="text-sm font-bold font-mono text-ink mt-0.5">
                    {activeAssessment.maxAttempts} Attempts
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-ink-faint">
                    Time Limit
                  </span>
                  <span className="text-sm font-bold font-mono text-ink mt-0.5">
                    {activeAssessment.timeLimitSec
                      ? `${Math.round(activeAssessment.timeLimitSec / 60)} mins`
                      : "Unlimited"}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-ink-faint">
                    Track Alignment
                  </span>
                  <span className="text-sm font-bold text-ink mt-0.5 truncate">
                    {activeAssessment.jobTrack?.name || "General Track"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Question Bank Manager Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div>
              <h3 className="text-sm font-bold tracking-tight text-ink flex items-center gap-2">
                <span>Certification Question Bank</span>
                <span className="text-xs font-mono font-normal text-ink-muted">
                  ({activeAssessment?.questions.length || 0} questions)
                </span>
              </h3>
              <p className="text-xs text-ink-muted">
                Manage questions randomized or presented to candidates during final certification.
              </p>
            </div>

            {/* Question Type Filter Tabs */}
            <div className="flex items-center gap-1.5 p-1 rounded-md border border-border bg-surface-subtle">
              {[
                { id: "ALL", label: "All" },
                { id: "MCQ", label: "MCQ / Multi" },
                { id: "WRITTEN", label: "Written AI" },
                { id: "AUDIO", label: "Audio Pitch" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQuestionTypeFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                    questionTypeFilter === tab.id
                      ? "bg-surface text-ink font-semibold shadow-2xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Question List */}
          {filteredQuestions.length === 0 ? (
            <div className="py-12 text-center rounded-lg border border-dashed border-border bg-surface-subtle/30 p-8 space-y-3">
              <HelpCircle className="w-8 h-8 mx-auto text-ink-faint" />
              <h3 className="text-sm font-semibold text-ink">No questions in this filter</h3>
              <p className="text-xs text-ink-muted max-w-sm mx-auto">
                Add MCQs, written response prompts, or spoken pitch assignments to evaluate candidate readiness.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenCreateQuestion("MCQ")}
                  className="px-3 py-1.5 rounded text-xs font-semibold border border-border bg-surface hover:bg-surface-subtle text-ink"
                >
                  + Add MCQ
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenCreateQuestion("WRITTEN")}
                  className="px-3 py-1.5 rounded text-xs font-semibold border border-border bg-surface hover:bg-surface-subtle text-ink"
                >
                  + Add Written
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenCreateQuestion("AUDIO")}
                  className="px-3 py-1.5 rounded text-xs font-semibold text-white bg-brand"
                >
                  + Add Audio Pitch
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQuestions.map((q, idx) => {
                const isAudio = q.type === "AUDIO";
                const isWritten = q.type === "WRITTEN";
                const isMcq = q.type === "MCQ" || q.type === "MULTI";

                // Parse options
                let parsedOptions: Array<{ id: string; text: string }> = [];
                let correctOptionIds: string[] = [];
                if (q.options) {
                  try {
                    parsedOptions = JSON.parse(q.options);
                  } catch {}
                }
                if (q.correctAnswer) {
                  try {
                    const c = JSON.parse(q.correctAnswer);
                    correctOptionIds = Array.isArray(c) ? c : [c];
                  } catch {
                    correctOptionIds = [q.correctAnswer];
                  }
                }

                // Parse rubric
                let rubricCriteria: RubricCriterion[] = [];
                if (q.rubric) {
                  try {
                    const r = JSON.parse(q.rubric);
                    rubricCriteria = r.criteria || [];
                  } catch {}
                }

                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-lg border border-border bg-surface space-y-3 hover:border-border transition-all shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-ink-faint">
                          Q{idx + 1}
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            isAudio
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                              : isWritten
                              ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20"
                              : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                          }`}
                        >
                          {isAudio ? "🎙️ Spoken Audio Pitch" : isWritten ? "✍️ Written AI" : "🔘 MCQ"}
                        </span>

                        <span className="text-xs font-mono text-ink-muted font-semibold">
                          {q.maxPoints} {q.maxPoints === 1 ? "pt" : "pts"}
                        </span>

                        {isAudio && q.maxDurationSec && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-surface-subtle text-ink-muted border border-border-subtle">
                            Max {q.maxDurationSec}s
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditQuestion(q)}
                          className="p-1.5 rounded text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors"
                          title="Edit Question"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteDialog({
                              isOpen: true,
                              type: "question",
                              id: q.id,
                              title: `Question #${idx + 1}`,
                            })
                          }
                          className="p-1.5 rounded text-ink-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                          title="Delete Question"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Question Prompt */}
                    <p className="text-xs font-medium text-ink leading-relaxed whitespace-pre-line">
                      {q.prompt}
                    </p>

                    {/* MCQ Options Display */}
                    {isMcq && parsedOptions.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {parsedOptions.map((opt) => {
                          const isCorrect = correctOptionIds.includes(opt.id);
                          return (
                            <div
                              key={opt.id}
                              className={`p-2 rounded text-xs flex items-center gap-2 border ${
                                isCorrect
                                  ? "bg-status-success-bg/40 border-status-success-border text-ink font-semibold"
                                  : "bg-surface-subtle/40 border-border-subtle text-ink-muted"
                              }`}
                            >
                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[10px] ${
                                  isCorrect
                                    ? "bg-status-success text-white"
                                    : "border border-border text-ink-faint"
                                }`}
                              >
                                {isCorrect ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : null}
                              </div>
                              <span className="truncate">{opt.text}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Written Model Answer */}
                    {isWritten && q.modelAnswer && (
                      <div className="p-2.5 rounded bg-surface-subtle/50 border border-border-subtle text-xs space-y-1">
                        <span className="text-[10px] uppercase font-bold text-ink-muted tracking-wider block">
                          Model Answer Reference for Gemini AI:
                        </span>
                        <p className="text-ink-muted line-clamp-3 text-[11px] leading-relaxed">
                          {q.modelAnswer}
                        </p>
                      </div>
                    )}

                    {/* Rubric Criteria Tags for Written & Audio */}
                    {(isAudio || isWritten) && rubricCriteria.length > 0 && (
                      <div className="pt-2 border-t border-border-subtle">
                        <span className="text-[10px] uppercase font-bold text-ink-faint tracking-wider block mb-1.5">
                          Evaluation Criteria ({rubricCriteria.length} Rubrics):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {rubricCriteria.map((rc, rIdx) => (
                            <span
                              key={rIdx}
                              className="px-2 py-0.5 rounded text-[10px] font-medium bg-surface-subtle text-ink-muted border border-border-subtle inline-flex items-center gap-1"
                              title={rc.description}
                            >
                              <span>{rc.name}</span>
                              <span className="text-ink-faint font-mono">({rc.weight}pt)</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Question Explanation */}
                    {q.explanation && (
                      <div className="text-[11px] text-ink-faint italic pt-1">
                        Explanation: {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 1: CREATE / EDIT MODULE               */}
      {/* ========================================== */}
      {moduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeInUp">
          <div className="card-paper p-6 rounded-lg max-w-lg w-full bg-surface shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
              <h3 className="text-sm font-bold text-ink tracking-tight">
                {editingModule ? "Edit Training Module" : "Create New Training Module"}
              </h3>
              <button
                type="button"
                onClick={() => setModuleModalOpen(false)}
                className="p-1 rounded text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModule} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Module Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ApexCloud AI: Product Architecture & Buyer Persona"
                  value={moduleForm.title}
                  onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Summary of learning outcomes and target objectives..."
                  value={moduleForm.description}
                  onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Category
                  </label>
                  <select
                    value={moduleForm.category}
                    onChange={(e) => setModuleForm({ ...moduleForm, category: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:outline-hidden"
                  >
                    <option value="Product Architecture">Product Architecture</option>
                    <option value="Pitch">Pitch & Verbal Cadence</option>
                    <option value="Executive SOP">Executive SOP</option>
                    <option value="Training Material">Training Material</option>
                    <option value="Rules & Regulations">Rules & Regulations</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Publication Status
                  </label>
                  <select
                    value={moduleForm.status}
                    onChange={(e) => setModuleForm({ ...moduleForm, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:outline-hidden"
                  >
                    <option value="PUBLISHED">PUBLISHED (Visible to Candidates)</option>
                    <option value="DRAFT">DRAFT (Admin Only)</option>
                  </select>
                </div>
              </div>

              {/* Job Track Assignments */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1.5">
                  Assign to Job Track(s)
                </label>
                {jobTracks.length === 0 ? (
                  <p className="text-xs text-ink-muted">No tracks configured yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {jobTracks.map((track) => {
                      const isChecked = moduleForm.jobTrackIds.includes(track.id);
                      return (
                        <label
                          key={track.id}
                          className="flex items-center gap-2 p-2 rounded border border-border-subtle hover:bg-surface-subtle/50 text-xs text-ink cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              const newIds = isChecked
                                ? moduleForm.jobTrackIds.filter((id) => id !== track.id)
                                : [...moduleForm.jobTrackIds, track.id];
                              setModuleForm({ ...moduleForm, jobTrackIds: newIds });
                            }}
                            className="rounded border-border text-brand focus:ring-brand"
                          />
                          <span className="font-medium">{track.name}</span>
                          {track.description && (
                            <span className="text-[11px] text-ink-muted line-clamp-1">
                              ({track.description})
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-border-subtle flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModuleModalOpen(false)}
                  className="px-3 py-1.5 rounded text-xs font-semibold border border-border text-ink hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded text-xs font-semibold text-white bg-brand shadow-xs disabled:opacity-50"
                  style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
                >
                  {actionLoading ? "Saving..." : editingModule ? "Save Changes" : "Create Module"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 2: ADD / EDIT LESSON                 */}
      {/* ========================================== */}
      {lessonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeInUp">
          <div className="card-paper p-6 rounded-lg max-w-lg w-full bg-surface shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
              <h3 className="text-sm font-bold text-ink tracking-tight">
                {editingLesson ? "Edit Lesson" : "Add New Lesson"}
              </h3>
              <button
                type="button"
                onClick={() => setLessonModalOpen(false)}
                className="p-1 rounded text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLesson} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Lesson Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Executive Product Brief & Downtime Framing"
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
                />
              </div>

              {/* Lesson Type Visual Selector */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1.5">
                  Lesson Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: "VIDEO",
                      label: "Video Lesson",
                      icon: Video,
                      desc: "MP4 stream or YouTube",
                    },
                    {
                      id: "TEXT",
                      label: "Text / Reading",
                      icon: FileText,
                      desc: "HTML or Markdown guide",
                    },
                    {
                      id: "PRACTICE",
                      label: "Practice Studio",
                      icon: Sparkles,
                      desc: "AI Spoken Rehearsal",
                    },
                  ].map((t) => {
                    const isSelected = lessonForm.type === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setLessonForm({ ...lessonForm, type: t.id as any })
                        }
                        className={`p-2.5 rounded-lg border text-left flex flex-col items-start gap-1 transition-all ${
                          isSelected
                            ? "bg-brand/10 border-brand text-brand ring-1 ring-brand"
                            : "border-border bg-surface hover:bg-surface-subtle text-ink"
                        }`}
                      >
                        <t.icon className="w-4 h-4" />
                        <span className="text-xs font-semibold">{t.label}</span>
                        <span className="text-[10px] text-ink-muted line-clamp-1">{t.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Conditional Fields based on Lesson Type */}
              {lessonForm.type === "VIDEO" && (
                <div className="space-y-3 p-3 rounded-lg border border-border-subtle bg-surface-subtle/30">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                        Video Source
                      </label>
                      <select
                        value={lessonForm.source}
                        onChange={(e) =>
                          setLessonForm({ ...lessonForm, source: e.target.value as any })
                        }
                        className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                      >
                        <option value="UPLOAD">Direct MP4 / Local Stream</option>
                        <option value="EMBED">YouTube / Vimeo Embed</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                        Duration (Minutes)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={lessonForm.durationMin}
                        onChange={(e) =>
                          setLessonForm({ ...lessonForm, durationMin: Number(e.target.value) })
                        }
                        className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                      Stream Video URL / Path *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. /videos/executive-pitch-walkthrough.mp4 or https://youtube.com/..."
                      value={lessonForm.urlOrFileKey}
                      onChange={(e) =>
                        setLessonForm({ ...lessonForm, urlOrFileKey: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink font-mono"
                    />
                  </div>
                </div>
              )}

              {lessonForm.type === "TEXT" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                      Reading Content (HTML / Markdown)
                    </label>
                    <textarea
                      rows={6}
                      placeholder="<h3>Core Blueprint</h3><p>Enter comprehensive training material or SOP guidelines here...</p>"
                      value={lessonForm.content}
                      onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                      Estimated Reading Time (Minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={lessonForm.durationMin}
                      onChange={(e) =>
                        setLessonForm({ ...lessonForm, durationMin: Number(e.target.value) })
                      }
                      className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                    />
                  </div>
                </div>
              )}

              {lessonForm.type === "PRACTICE" && (
                <div className="p-3 rounded-lg border border-purple-500/20 bg-purple-500/5 space-y-2 text-xs text-ink">
                  <div className="flex items-center gap-2 font-semibold text-purple-600 dark:text-purple-400">
                    <Sparkles className="w-4 h-4" />
                    <span>Gemini AI Practice Pitch Studio Enabled</span>
                  </div>
                  <p className="text-ink-muted text-[11px] leading-relaxed">
                    This lesson will embed the live audio recording & AI coaching studio into the candidate reader. Candidates can record unlimited rehearsal takes and receive real-time WPM cadence analysis and Gemini diagnostic feedback before taking the official exam.
                  </p>
                  <div>
                    <label className="block text-[10px] font-semibold text-ink-muted uppercase mb-1">
                      Practice Studio Guidance / Instructions (Optional HTML)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Guidance text shown above the practice microphone recorder..."
                      value={lessonForm.content}
                      onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                    />
                  </div>
                </div>
              )}

              {/* Sort Order */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Sort Order Position
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={lessonForm.sortOrder}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, sortOrder: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-border-subtle flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLessonModalOpen(false)}
                  className="px-3 py-1.5 rounded text-xs font-semibold border border-border text-ink hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded text-xs font-semibold text-white bg-brand shadow-xs disabled:opacity-50"
                  style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
                >
                  {actionLoading ? "Saving..." : editingLesson ? "Update Lesson" : "Add Lesson"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 3: EXAM SETTINGS                     */}
      {/* ========================================== */}
      {examModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeInUp">
          <div className="card-paper p-6 rounded-lg max-w-md w-full bg-surface shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
              <h3 className="text-sm font-bold text-ink tracking-tight">
                Certification Exam Configuration
              </h3>
              <button
                type="button"
                onClick={() => setExamModalOpen(false)}
                className="p-1 rounded text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExamSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Exam Title
                </label>
                <input
                  type="text"
                  required
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Instructions for Candidates
                </label>
                <textarea
                  rows={3}
                  value={examForm.instructions}
                  onChange={(e) => setExamForm({ ...examForm, instructions: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Passing Threshold (%)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={examForm.passMark}
                    onChange={(e) => setExamForm({ ...examForm, passMark: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Max Attempts
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={examForm.maxAttempts}
                    onChange={(e) =>
                      setExamForm({ ...examForm, maxAttempts: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Time Limit (Minutes)
                  </label>
                  <input
                    type="number"
                    min={10}
                    placeholder="e.g. 60"
                    value={examForm.timeLimitMin}
                    onChange={(e) =>
                      setExamForm({ ...examForm, timeLimitMin: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Exam Status
                  </label>
                  <select
                    value={examForm.status}
                    onChange={(e) => setExamForm({ ...examForm, status: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                  >
                    <option value="PUBLISHED">PUBLISHED (Active)</option>
                    <option value="DRAFT">DRAFT (Inactive)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-border-subtle flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setExamModalOpen(false)}
                  className="px-3 py-1.5 rounded text-xs font-semibold border border-border text-ink hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded text-xs font-semibold text-white bg-brand shadow-xs"
                  style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
                >
                  {actionLoading ? "Saving..." : "Save Exam Rules"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 4: ADD / EDIT ASSIGNMENT QUESTION    */}
      {/* ========================================== */}
      {questionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeInUp">
          <div className="card-paper p-6 rounded-lg max-w-xl w-full bg-surface shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
              <h3 className="text-sm font-bold text-ink tracking-tight">
                {editingQuestion ? "Edit Assignment Question" : "Add New Assignment Question"}
              </h3>
              <button
                type="button"
                onClick={() => setQuestionModalOpen(false)}
                className="p-1 rounded text-ink-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-4">
              {/* Question Type Visual Selector */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1.5">
                  Question Format
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "MCQ", label: "Multiple Choice", desc: "Choice options & correct answer" },
                    { id: "WRITTEN", label: "Written Response", desc: "Evaluated against model answer" },
                    { id: "AUDIO", label: "Spoken Pitch", desc: "Transcribed & graded on 9 dimensions" },
                  ].map((t) => {
                    const isSelected = questionForm.type === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          let criteria = questionForm.rubricCriteria;
                          let pts = questionForm.maxPoints;
                          if (t.id === "AUDIO" && criteria.length === 0) {
                            criteria = [...DEFAULT_9_GEMINI_RUBRICS];
                            pts = 10;
                          } else if (t.id === "WRITTEN" && criteria.length === 0) {
                            criteria = [
                              { name: "Hook & Pain Framing", weight: 2.5, description: "States acute downtime cost." },
                              { name: "Solution Pivot", weight: 2.5, description: "Explains autonomous remediation." },
                              { name: "Quantified Proof", weight: 2.5, description: "Cites 40% Sev-1 reduction." },
                              { name: "Decisive CTA", weight: 2.5, description: "15-minute demo proposal." },
                            ];
                            pts = 10;
                          } else if (t.id === "MCQ") {
                            pts = 1;
                          }
                          setQuestionForm({
                            ...questionForm,
                            type: t.id as any,
                            maxPoints: pts,
                            rubricCriteria: criteria,
                          });
                        }}
                        className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                          isSelected
                            ? "bg-brand/10 border-brand text-brand ring-1 ring-brand"
                            : "border-border bg-surface hover:bg-surface-subtle text-ink"
                        }`}
                      >
                        <span className="text-xs font-semibold">{t.label}</span>
                        <span className="text-[10px] text-ink-muted line-clamp-1">{t.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Prompt Input */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Question Prompt / Assignment Task *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={
                    questionForm.type === "AUDIO"
                      ? "e.g. Record your 90-second spoken elevator pitch for ApexCloud AI addressed to Sarah Jenkins, VP of Engineering..."
                      : questionForm.type === "WRITTEN"
                      ? "e.g. Draft your complete written elevator pitch script using the 4-pillar narrative arc..."
                      : "e.g. Which hook is most effective when opening an enterprise sales pitch to a VP of Engineering?"
                  }
                  value={questionForm.prompt}
                  onChange={(e) => setQuestionForm({ ...questionForm, prompt: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink focus:outline-hidden focus:ring-1 focus:ring-brand"
                />
              </div>

              {/* Points & Duration Limit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Max Points Weight
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={questionForm.maxPoints}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, maxPoints: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink font-mono"
                  />
                </div>

                {questionForm.type === "AUDIO" && (
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                      Max Duration Limit
                    </label>
                    <select
                      value={questionForm.maxDurationSec}
                      onChange={(e) =>
                        setQuestionForm({
                          ...questionForm,
                          maxDurationSec: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink font-mono"
                    >
                      <option value={60}>60 Seconds (1 minute)</option>
                      <option value={90}>90 Seconds (Recommended elevator pitch)</option>
                      <option value={120}>120 Seconds (2 minutes)</option>
                      <option value={180}>180 Seconds (3 minutes)</option>
                    </select>
                  </div>
                )}
              </div>

              {/* MCQ Options Editor */}
              {questionForm.type === "MCQ" && (
                <div className="space-y-2 pt-2 border-t border-border-subtle">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-ink-muted uppercase">
                      Choice Options (Mark the correct answer)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setQuestionForm({
                          ...questionForm,
                          options: [
                            ...questionForm.options,
                            {
                              id: `opt-${questionForm.options.length + 1}`,
                              text: "",
                              isCorrect: false,
                            },
                          ],
                        })
                      }
                      className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Option</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {questionForm.options.map((opt, oIdx) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = questionForm.options.map((o, idx) => ({
                              ...o,
                              isCorrect: idx === oIdx,
                            }));
                            setQuestionForm({ ...questionForm, options: updated });
                          }}
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                            opt.isCorrect
                              ? "bg-status-success text-white border-status-success"
                              : "border-border text-transparent hover:border-ink-muted"
                          }`}
                          title={opt.isCorrect ? "Correct answer" : "Mark as correct answer"}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>

                        <input
                          type="text"
                          required
                          placeholder={`Option #${oIdx + 1}`}
                          value={opt.text}
                          onChange={(e) => {
                            const updated = [...questionForm.options];
                            updated[oIdx].text = e.target.value;
                            setQuestionForm({ ...questionForm, options: updated });
                          }}
                          className="flex-1 px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                        />

                        {questionForm.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = questionForm.options.filter((_, idx) => idx !== oIdx);
                              setQuestionForm({ ...questionForm, options: updated });
                            }}
                            className="p-1 text-ink-muted hover:text-status-danger"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Written Model Answer */}
              {questionForm.type === "WRITTEN" && (
                <div className="space-y-2 pt-2 border-t border-border-subtle">
                  <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                    Ideal Model Answer for Gemini AI Evaluation *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Enter the gold-standard reference pitch script that candidate submissions will be semantically benchmarked against..."
                    value={questionForm.modelAnswer}
                    onChange={(e) =>
                      setQuestionForm({ ...questionForm, modelAnswer: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded border border-border bg-surface text-ink font-mono text-[11px]"
                  />
                </div>
              )}

              {/* Rubric Criteria Builder (Written or Audio) */}
              {(questionForm.type === "AUDIO" || questionForm.type === "WRITTEN") && (
                <div className="space-y-2 pt-2 border-t border-border-subtle">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-ink-muted uppercase">
                      Evaluation Rubric Criteria ({questionForm.rubricCriteria.length})
                    </label>
                    {questionForm.type === "AUDIO" && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestionForm({
                            ...questionForm,
                            rubricCriteria: [...DEFAULT_9_GEMINI_RUBRICS],
                          })
                        }
                        className="text-xs text-brand hover:underline font-semibold"
                      >
                        Reset to 9 Gemini Criteria
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {questionForm.rubricCriteria.map((rc, rcIdx) => (
                      <div
                        key={rcIdx}
                        className="p-2.5 rounded border border-border-subtle bg-surface-subtle/40 space-y-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Criteria Name"
                            value={rc.name}
                            onChange={(e) => {
                              const updated = [...questionForm.rubricCriteria];
                              updated[rcIdx].name = e.target.value;
                              setQuestionForm({ ...questionForm, rubricCriteria: updated });
                            }}
                            className="flex-1 px-2 py-1 text-xs rounded border border-border bg-surface text-ink font-semibold"
                          />
                          <input
                            type="number"
                            step="0.25"
                            placeholder="Weight"
                            value={rc.weight}
                            onChange={(e) => {
                              const updated = [...questionForm.rubricCriteria];
                              updated[rcIdx].weight = Number(e.target.value);
                              setQuestionForm({ ...questionForm, rubricCriteria: updated });
                            }}
                            className="w-20 px-2 py-1 text-xs rounded border border-border bg-surface text-ink font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = questionForm.rubricCriteria.filter(
                                (_, idx) => idx !== rcIdx
                              );
                              setQuestionForm({ ...questionForm, rubricCriteria: updated });
                            }}
                            className="p-1 text-ink-muted hover:text-status-danger"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          placeholder="What this dimension evaluates..."
                          value={rc.description}
                          onChange={(e) => {
                            const updated = [...questionForm.rubricCriteria];
                            updated[rcIdx].description = e.target.value;
                            setQuestionForm({ ...questionForm, rubricCriteria: updated });
                          }}
                          className="w-full px-2 py-1 text-[11px] rounded border border-border bg-surface text-ink-muted"
                        />
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        setQuestionForm({
                          ...questionForm,
                          rubricCriteria: [
                            ...questionForm.rubricCriteria,
                            { name: "New Criterion", weight: 1.0, description: "Dimension details" },
                          ],
                        })
                      }
                      className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1 pt-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Rubric Dimension</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Explanation Field */}
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase mb-1">
                  Answer Explanation / Feedback Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Shown to candidate after review or attempt completion"
                  value={questionForm.explanation}
                  onChange={(e) =>
                    setQuestionForm({ ...questionForm, explanation: e.target.value })
                  }
                  className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface text-ink"
                />
              </div>

              <div className="pt-3 border-t border-border-subtle flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuestionModalOpen(false)}
                  className="px-3 py-1.5 rounded text-xs font-semibold border border-border text-ink hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded text-xs font-semibold text-white bg-brand shadow-xs disabled:opacity-50"
                  style={{ backgroundColor: "var(--color-primary, #0E4E4D)" }}
                >
                  {actionLoading ? "Saving..." : editingQuestion ? "Update Question" : "Add to Question Bank"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* DELETE CONFIRMATION DIALOG                 */}
      {/* ========================================== */}
      {deleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeInUp">
          <div className="card-paper p-5 rounded-lg max-w-sm w-full bg-surface shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-status-danger">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h4 className="text-sm font-bold text-ink">Confirm Deletion</h4>
            </div>

            <p className="text-xs text-ink-muted leading-relaxed">
              Are you sure you want to permanently delete{" "}
              <strong className="text-ink">{deleteDialog.title}</strong>? This action cannot be
              undone.
            </p>

            <div className="pt-3 border-t border-border-subtle flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteDialog(null)}
                className="px-3 py-1.5 rounded text-xs font-semibold border border-border text-ink hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                disabled={actionLoading}
                className="px-3.5 py-1.5 rounded text-xs font-semibold text-white bg-status-danger hover:bg-red-700 shadow-xs"
              >
                {actionLoading ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
