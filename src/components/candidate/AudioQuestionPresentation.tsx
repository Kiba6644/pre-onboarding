"use client";

import React, { useState } from "react";
import {
  Store,
  User,
  Target,
  Clock,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Lightbulb,
  ShieldAlert,
  Mic,
  Award,
} from "lucide-react";

export interface AudioQuestionPresentationProps {
  prompt: string;
  maxDurationSec?: number | null;
  maxPoints?: number;
  tokens?: {
    primary?: string;
    primaryFg?: string;
    primaryLight?: string;
    accent?: string;
    accentHover?: string;
    accentLight?: string;
  };
}

interface ParsedPromptData {
  title: string;
  scenario: {
    headline: string;
    targetPersona: string;
    businessContext: string;
    tags: string[];
  };
  objective: {
    headline: string;
    bullets: string[];
    callToAction: string;
    targetDuration: string;
  };
  objectionsAndRules: {
    headline: string;
    objections: string[];
    deliveryTips: string[];
  };
  evaluationDimensions: string[];
}

function parseAudioPrompt(rawPrompt: string, maxDurationSec: number = 90): ParsedPromptData {
  const text = rawPrompt.trim();
  const lower = text.toLowerCase();

  // 1. Check for specific offline retail / bakery cold outreach scenario (the standard benchmark)
  const isPatelOrRetail =
    lower.includes("patel") ||
    lower.includes("ananya") ||
    lower.includes("offline business") ||
    lower.includes("instagram account") ||
    lower.includes("local reels");

  if (isPatelOrRetail) {
    return {
      title: "Cold Call & Pitch Simulation: Local Offline Business",
      scenario: {
        headline: "Target Prospect: Traditional Offline Business Owner",
        targetPersona: "Ramesh Patel (Patel Hardware & Paint Supplies) or Ananya Sharma (The Artisan Crust Bakery)",
        businessContext:
          "An established neighborhood establishment operating 100% offline for 20+ years. The owner relies purely on foot-traffic and word-of-mouth, with zero Instagram or digital footprint.",
        tags: ["Offline Retail / Bakery", "Zero Social Presence", "20+ Years Traditional", "Skeptical Prospect"],
      },
      objective: {
        headline: "What You Must Achieve",
        bullets: [
          "Hook the owner by revealing how local competitors are capturing new neighborhood foot-traffic via reels.",
          "Pitch setting up their official Instagram presence and producing localized short-form video reels.",
          "Overcome their initial brush-off or skepticism respectfully without sounding robotic or dismissive.",
        ],
        callToAction: "Secure agreement for a free, zero-risk trial setup or introductory sample reel shoot (do not push a paid contract).",
        targetDuration: `${maxDurationSec || 90} Seconds`,
      },
      objectionsAndRules: {
        headline: "Anticipated Objections & Guardrails",
        objections: [
          '"We\'ve survived 25 years without internet; my customers don\'t look at social media."',
          '"I don\'t have money for expensive digital marketing agencies."',
          '"I\'m too busy managing inventory and customers to do videos."',
        ],
        deliveryTips: [
          "Use a consultative, empathetic tone — acknowledge their past success first.",
          "Structure: Quick Hook → Empathy/Problem → Proof/Solution → Zero-Risk CTA.",
          "Pacing: Keep cadence steady at 130–160 WPM; avoid rushed delivery or nervous filler words.",
        ],
      },
      evaluationDimensions: [
        "Content Clarity",
        "Pitch Structure",
        "Persuasiveness",
        "Consultative Tone",
        "Confidence & Projection",
        "Pace (130-160 WPM)",
        "Crisp Diction",
        "Minimal Filler Words",
        "Persona Relevance",
      ],
    };
  }

  // 2. Generic prompt parser: Intelligent extraction for custom prompts
  // Attempt to split paragraphs or sentences
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const sentences = text
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Extract scenario / persona
  const personaSentences = sentences.filter(
    (s) =>
      /call|calling|pitch to|owner|prospect|client|customer|manager|founder|cto|vp|executive|director/i.test(s)
  );

  // Extract objectives
  const objectiveSentences = sentences.filter(
    (s) =>
      /pitch|convince|present|explain|propose|secure|close|offer|schedule|meeting|demo|objective|goal/i.test(s)
  );

  // Extract constraints / objections
  const objectionSentences = sentences.filter(
    (s) =>
      /skeptic|hesitant|objection|concern|budget|worry|risk|reluctant|constraint|refusal|rule/i.test(s)
  );

  // Extract criteria
  const criteriaSentences = sentences.filter(
    (s) => /evaluat|criteria|rubric|wpm|grade|score|gemini/i.test(s)
  );

  const scenarioDesc =
    personaSentences.length > 0
      ? personaSentences.join(" ")
      : paragraphs[0] || "Live communication exercise with an industry prospect.";

  const bullets =
    objectiveSentences.length > 0
      ? objectiveSentences.slice(0, 3)
      : sentences.slice(0, 3);

  const objections =
    objectionSentences.length > 0
      ? objectionSentences.slice(0, 3)
      : [
          "Expect natural resistance or skepticism to unfamiliar changes.",
          "Prospect is protective of their time and resources.",
        ];

  return {
    title: "Spoken Assessment Brief & Scenario",
    scenario: {
      headline: "Role & Target Persona",
      targetPersona: "Assigned Prospect / Stakeholder",
      businessContext: scenarioDesc,
      tags: ["Spoken Assessment", "Live Interaction", "AI Graded"],
    },
    objective: {
      headline: "Your Objectives",
      bullets: bullets.map((b) => b.replace(/^(record your \d+-second spoken.*?to|your task is to)\s*/i, "").trim()),
      callToAction: "Establish clear value and secure a concrete next step or meeting.",
      targetDuration: `${maxDurationSec || 90} Seconds`,
    },
    objectionsAndRules: {
      headline: "Key Objections & Delivery Focus",
      objections,
      deliveryTips: [
        "Maintain a consultative, calm, and professional posture.",
        "Articulate points clearly without rushing (ideal: 130–160 WPM).",
        "Acknowledge the prospect's viewpoint before countering.",
      ],
    },
    evaluationDimensions: [
      "Clarity of Delivery",
      "Structure & Flow",
      "Persuasiveness",
      "Professional Tone",
      "Confidence",
      "Optimal Cadence",
    ],
  };
}

export function AudioQuestionPresentation({
  prompt,
  maxDurationSec = 90,
  maxPoints,
  tokens,
}: AudioQuestionPresentationProps) {
  const [showVerbatim, setShowVerbatim] = useState(false);
  const data = parseAudioPrompt(prompt, maxDurationSec || 90);

  return (
    <div className="space-y-4">
      {/* Main Structured Scenario Card */}
      <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden transition-all">
        {/* Header Ribbon */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-teal-900 via-teal-800 to-emerald-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 backdrop-blur-xs flex items-center justify-center text-teal-200">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest font-bold px-2 py-0.5 rounded bg-white/15 text-teal-100">
                  Roleplay & Spoken Brief
                </span>
                <span className="text-[10px] font-mono text-emerald-300 font-semibold">
                  {maxDurationSec || 90}s Time Window
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white mt-0.5 tracking-tight">
                {data.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-400/20 text-emerald-100 border border-emerald-400/30">
              <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
              <span>Google Gemini 9-Criteria AI</span>
            </span>
            {maxPoints !== undefined && (
              <span className="text-[11px] font-mono font-bold px-2 py-1 rounded bg-white/10 text-white">
                {maxPoints} {maxPoints === 1 ? "Point" : "Points"}
              </span>
            )}
          </div>
        </div>

        {/* 3-Column Structured Information Deck */}
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4 bg-surface">
          {/* Card 1: Role & Scenario */}
          <div className="p-4 rounded-xl border border-teal-500/25 bg-gradient-to-b from-teal-50/50 to-teal-50/20 dark:from-teal-950/20 dark:to-transparent flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                  <Store className="w-4 h-4" />
                </div>
                <span className="text-[11px] font-bold text-teal-950 dark:text-teal-200 uppercase tracking-wider">
                  1. Role & Scenario
                </span>
              </div>

              <div>
                <div className="text-xs font-bold text-ink">
                  {data.scenario.targetPersona}
                </div>
                <p className="text-xs text-ink-muted leading-relaxed mt-1.5">
                  {data.scenario.businessContext}
                </p>
              </div>
            </div>

            <div className="mt-3.5 pt-2.5 border-t border-teal-500/15 flex flex-wrap gap-1.5">
              {data.scenario.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] font-medium px-2 py-0.5 rounded bg-teal-100/70 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Card 2: Your Core Objective */}
          <div className="p-4 rounded-xl border border-blue-500/25 bg-gradient-to-b from-blue-50/50 to-blue-50/20 dark:from-blue-950/20 dark:to-transparent flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                  <Target className="w-4 h-4" />
                </div>
                <span className="text-[11px] font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
                  2. Your Objective
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-ink">
                  {data.objective.headline}
                </div>
                <ul className="space-y-1.5 text-xs text-ink leading-relaxed">
                  {data.objective.bullets.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-blue-600 font-bold mt-0.5 shrink-0">▸</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-3.5 pt-2.5 border-t border-blue-500/15">
              <div className="p-2 rounded-lg bg-blue-100/60 dark:bg-blue-900/30 text-[11px] text-blue-900 dark:text-blue-200 flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                <span>
                  <strong>Winning CTA:</strong> {data.objective.callToAction}
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Key Objections & Delivery Tips */}
          <div className="p-4 rounded-xl border border-amber-500/25 bg-gradient-to-b from-amber-50/50 to-amber-50/20 dark:from-amber-950/20 dark:to-transparent flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider">
                  3. Key Objections & Tips
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-ink">
                  {data.objectionsAndRules.headline}
                </div>
                <ul className="space-y-1.5 text-xs text-ink-muted leading-relaxed">
                  {data.objectionsAndRules.objections.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-amber-600 font-bold mt-0.5 shrink-0">•</span>
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-3.5 pt-2.5 border-t border-amber-500/15 space-y-1">
              <div className="text-[10px] font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1">
                <Lightbulb className="w-3 h-3 text-amber-600" />
                <span>Delivery Advice:</span>
              </div>
              <p className="text-[11px] text-ink-muted leading-tight">
                {data.objectionsAndRules.deliveryTips[0]}
              </p>
            </div>
          </div>
        </div>

        {/* Evaluation Dimensions Footer Strip */}
        <div className="px-5 py-3 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Award className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            <span className="text-[11px] font-bold text-ink uppercase tracking-wider">
              Graded Dimensions:
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {data.evaluationDimensions.map((dim) => (
              <span
                key={dim}
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface border border-border text-ink"
              >
                {dim}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Collapsible Verbatim Original Prompt */}
      <div className="px-1">
        <button
          type="button"
          onClick={() => setShowVerbatim(!showVerbatim)}
          className="text-[11px] font-medium text-ink-muted hover:text-ink flex items-center gap-1.5 transition-colors"
        >
          <FileText className="w-3 h-3" />
          <span>{showVerbatim ? "Hide full prompt text" : "View verbatim question text"}</span>
          {showVerbatim ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {showVerbatim && (
          <div className="mt-2 p-3.5 rounded-lg bg-surface-subtle border border-border text-xs text-ink-muted leading-relaxed font-sans whitespace-pre-line animate-fade-in">
            {prompt}
          </div>
        )}
      </div>
    </div>
  );
}
