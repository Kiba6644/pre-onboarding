"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Mic,
  Square,
  RotateCcw,
  Volume2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  TrendingUp,
  Gauge,
  Clock,
  Award,
  ChevronDown,
  ChevronUp,
  Phone,
  PhoneCall,
  PhoneOff,
  User,
  Store,
  ShieldAlert,
  Send,
  VolumeX,
  Radio,
  Headphones,
} from "lucide-react";
import { AudioVisualizer3D } from "./AudioVisualizer3D";

export interface PracticeFeedbackData {
  success: boolean;
  isPractice: boolean;
  mode?: string;
  notice: string;
  transcript?: string;
  diagnosticScore: number;
  wordCount: number;
  estimatedWpm: number;
  keyStrengths: string[];
  improvements: string[];
  summary: string;
  focusAreas: {
    hookAndProblemFraming: { score: number; rating: string; feedback: string };
    autonomousValueProposition: { score: number; rating: string; feedback: string };
    quantifiedRoi: { score: number; rating: string; feedback: string };
    callToAction: { score: number; rating: string; feedback: string };
    cadenceAndTone: { score: number; rating: string; feedback: string };
  };
  criteria?: {
    contentClarity?: { score: number; rating: string; observation: string };
    structure?: { score: number; rating: string; observation: string };
    persuasiveness?: { score: number; rating: string; observation: string };
    tone?: { score: number; rating: string; observation: string };
    confidence?: { score: number; rating: string; observation: string };
    pace?: { score: number; rating: string; observation: string; wordsPerMinute?: number };
    pronunciation?: { score: number; rating: string; observation: string };
    fillerWords?: { score: number; rating: string; observation: string; fillerWordCount?: number };
    relevanceToPrompt?: { score: number; rating: string; observation: string };
  };
}

export interface LiveDebriefData {
  overallScore: number;
  verdict: string;
  executiveSummary: string;
  refusalHandling: {
    score: number;
    strengths: string[];
    critique: string;
  };
  valueProposition: {
    score: number;
    offeredSolutions: string[];
    critique: string;
  };
  poiseAndConfidence: {
    score: number;
    critique: string;
  };
  closingTactics: {
    score: number;
    critique: string;
  };
  actionableTips: string[];
}

export interface PracticePitchStudioProps {
  tokens?: {
    primary?: string;
    primaryFg?: string;
    primaryLight?: string;
    accent?: string;
    accentHover?: string;
    accentLight?: string;
  };
  customPrompt?: string;
  isAssessmentMode?: boolean;
  onCallCompleted?: (result: { transcript: string; score: number; debrief: LiveDebriefData }) => void;
}

const LIVE_SCENARIOS = [
  {
    id: "traditional_retail",
    name: "Ramesh Patel",
    business: "Patel Hardware & Paint Supplies",
    role: "Owner",
    category: "Local Offline Retail",
    avatar: "RP",
    contextNote: "A traditional neighborhood hardware store operating for 25 years. Believes in word-of-mouth.",
  },
  {
    id: "burned_bakery",
    name: "Ananya Sharma",
    business: "The Artisan Crust Bakery & Cafe",
    role: "Founder & Pastry Chef",
    category: "Artisanal Food & Beverage",
    avatar: "AS",
    contextNote: "A busy neighborhood cafe and bakery. Highly protective of her marketing budget.",
  },
];

export function PracticePitchStudio({
  tokens = {
    primary: "#0E4E4D",
    primaryFg: "#FFFFFF",
    primaryLight: "#E6F4F1",
    accent: "#D97706",
    accentHover: "#B45309",
    accentLight: "#FEF3C7",
  },
  customPrompt,
  isAssessmentMode = false,
  onCallCompleted,
}: PracticePitchStudioProps) {
  // Main Studio Mode: "live" (default) vs "recorded"
  // When embedded in assessment mode, this is strictly "live" because AssessmentRunner controls the mode.
  const [studioMode, setStudioMode] = useState<"live" | "recorded">("live");
  const effectiveStudioMode = isAssessmentMode ? "live" : studioMode;

  // ==========================================
  // 1. RECORDED PITCH STATE
  // ==========================================
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [feedback, setFeedback] = useState<PracticeFeedbackData | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const maxDurationSec = 90;

  // ==========================================
  // 2. LIVE ROLEPLAY CALL STATE (HANDS-FREE)
  // ==========================================
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("traditional_retail");
  const [callState, setCallState] = useState<"idle" | "dialing" | "connected" | "ended">("idle");
  const [callSeconds, setCallSeconds] = useState(0);
  const [callHistory, setCallHistory] = useState<Array<{ speaker: "prospect" | "candidate"; text: string }>>([]);
  const [candidateInputText, setCandidateInputText] = useState("");
  const [isSpeechListening, setIsSpeechListening] = useState(false);
  const [isProspectSpeaking, setIsProspectSpeaking] = useState(false);
  const [isLiveLoading, setIsLiveLoading] = useState(false);
  const [speechAudioEnabled, setSpeechAudioEnabled] = useState(true);
  const [liveDebrief, setLiveDebrief] = useState<LiveDebriefData | null>(null);
  const [micVolumeLevel, setMicVolumeLevel] = useState(0);
  const [silenceCountdown, setSilenceCountdown] = useState<number | null>(null);

  const callTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<any>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const silenceCountdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const accumulatedSpeechRef = useRef<string>("");
  const isProspectSpeakingRef = useRef(false);
  const isLiveLoadingRef = useRef(false);
  const callHistoryRef = useRef<Array<{ speaker: "prospect" | "candidate"; text: string }>>([]);
  const candidateInputTextRef = useRef<string>("");

  // Dual-Stream Audio & VAD Refs
  const callStateRef = useRef<"idle" | "dialing" | "connected" | "ended">("idle");
  const liveMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const liveAudioChunksRef = useRef<Blob[]>([]);
  const speechStartTimeRef = useRef<number | null>(null);
  const speechDurationRef = useRef<number>(0);
  const hasSpokenSufficientlyRef = useRef<boolean>(false);
  const lastSpeechTimestampRef = useRef<number | null>(null);
  const isTurnSendingRef = useRef<boolean>(false);
  const isUserTypingRef = useRef<boolean>(false);

  // Sync refs to avoid stale closures in recognition callbacks
  isProspectSpeakingRef.current = isProspectSpeaking;
  isLiveLoadingRef.current = isLiveLoading;
  callHistoryRef.current = callHistory;
  callStateRef.current = callState;
  candidateInputTextRef.current = candidateInputText;

  const currentScenario =
    LIVE_SCENARIOS.find((s) => s.id === selectedScenarioId) || LIVE_SCENARIOS[0];

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, []);

  const cleanupAudio = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (callTimerRef.current) clearInterval(callTimerRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (silenceCountdownIntervalRef.current) clearInterval(silenceCountdownIntervalRef.current);
    if (liveMediaRecorderRef.current && liveMediaRecorderRef.current.state !== "inactive") {
      try {
        liveMediaRecorderRef.current.stop();
      } catch {}
      liveMediaRecorderRef.current = null;
    }
    liveAudioChunksRef.current = [];
    if (currentAudioSourceRef.current) {
      try {
        currentAudioSourceRef.current.stop();
      } catch {}
      currentAudioSourceRef.current = null;
    }
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.pause();
        currentAudioRef.current.currentTime = 0;
      } catch {}
      currentAudioRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    isProspectSpeakingRef.current = false;
    isLiveLoadingRef.current = false;
    isTurnSendingRef.current = false;
    candidateInputTextRef.current = "";
    lastSpeechTimestampRef.current = null;
    speechStartTimeRef.current = null;
    speechDurationRef.current = 0;
    hasSpokenSufficientlyRef.current = false;
    setSilenceCountdown(null);
  };

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const triggerTurnSendRef = useRef<() => void>(() => {});

  const getSupportedAudioMimeType = () => {
    if (typeof MediaRecorder === "undefined") return "";
    const types = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/mp4",
      "audio/aac",
    ];
    for (const t of types) {
      if (MediaRecorder.isTypeSupported(t)) return t;
    }
    return "";
  };

  const startLiveTurnRecording = () => {
    if (!audioStreamRef.current) return;
    if (liveMediaRecorderRef.current && liveMediaRecorderRef.current.state !== "inactive") {
      try {
        liveMediaRecorderRef.current.stop();
      } catch {}
    }
    liveAudioChunksRef.current = [];
    try {
      const mime = getSupportedAudioMimeType();
      const recorder = mime
        ? new MediaRecorder(audioStreamRef.current, { mimeType: mime })
        : new MediaRecorder(audioStreamRef.current);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          liveAudioChunksRef.current.push(e.data);
        }
      };
      recorder.start(100);
      liveMediaRecorderRef.current = recorder;
    } catch (err) {
      console.warn("Could not start turn MediaRecorder:", err);
    }
  };

  const stopLiveTurnRecording = (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const recorder = liveMediaRecorderRef.current;
      const getFallbackMime = () => recorder?.mimeType || getSupportedAudioMimeType() || "audio/webm";

      if (!recorder || recorder.state === "inactive") {
        if (liveAudioChunksRef.current.length > 0) {
          resolve(new Blob(liveAudioChunksRef.current, { type: getFallbackMime() }));
        } else {
          resolve(null);
        }
        return;
      }

      recorder.onstop = () => {
        if (liveAudioChunksRef.current.length > 0) {
          resolve(new Blob(liveAudioChunksRef.current, { type: getFallbackMime() }));
        } else {
          resolve(null);
        }
      };

      try {
        recorder.stop();
      } catch (e) {
        if (liveAudioChunksRef.current.length > 0) {
          resolve(new Blob(liveAudioChunksRef.current, { type: getFallbackMime() }));
        } else {
          resolve(null);
        }
      }
    });
  };

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = reader.result as string;
        const base64 = res.split(",")[1] || res;
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // Live microphone audio meter & continuous VAD
  const initMicAudioMeter = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Microphone API not supported");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      audioStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const checkVolume = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const avg = sum / bufferLength;
        const normalized = Math.min(100, Math.round((avg / 128) * 100));
        setMicVolumeLevel(normalized);

        // VAD (Voice Activity Detection) during active candidate listening turns
        const isListening =
          callStateRef.current === "connected" &&
          !isProspectSpeakingRef.current &&
          !isLiveLoadingRef.current &&
          !isTurnSendingRef.current;

        if (isListening) {
          const now = Date.now();
          if (normalized > 8) {
            // User is actively speaking (>8 volume)
            if (speechStartTimeRef.current === null) {
              speechStartTimeRef.current = now;
            }
            const duration = now - speechStartTimeRef.current;
            speechDurationRef.current = duration;
            if (duration >= 500) {
              hasSpokenSufficientlyRef.current = true;
            }
            lastSpeechTimestampRef.current = now;
            setSilenceCountdown(null);
          } else {
            // Volume <= 8 (Silence)
            speechStartTimeRef.current = null;

            const hasSpoken =
              hasSpokenSufficientlyRef.current ||
              accumulatedSpeechRef.current.trim().length > 0 ||
              candidateInputTextRef.current.trim().length > 0;

            if (hasSpoken && lastSpeechTimestampRef.current !== null && !isUserTypingRef.current) {
              const silenceElapsed = now - lastSpeechTimestampRef.current;

              if (silenceElapsed >= 200 && silenceElapsed < 1400) {
                const remaining = Math.max(0.1, Math.round(((1400 - silenceElapsed) / 1000) * 10) / 10);
                setSilenceCountdown(remaining);
              } else if (silenceElapsed >= 1400) {
                setSilenceCountdown(null);
                lastSpeechTimestampRef.current = null;
                triggerTurnSendRef.current();
              }
            }
          }
        } else {
          speechStartTimeRef.current = null;
          speechDurationRef.current = 0;
          setSilenceCountdown(null);
        }

        animFrameRef.current = requestAnimationFrame(checkVolume);
      };

      checkVolume();
      return true;
    } catch (err: any) {
      console.warn("Microphone access error:", err);
      return false;
    }
  };

  // Play realistic neural audio generated by backend using Web Audio API (never blocked by autoplay policy)
  const playProspectAudio = async (audioBase64: string | undefined, text: string) => {
    if (!speechAudioEnabled) {
      isProspectSpeakingRef.current = false;
      setIsProspectSpeaking(false);
      setTimeout(() => startHandsFreeListening(), 100);
      return;
    }

    // Stop candidate mic while prospect speaks
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsSpeechListening(false);

    if (currentAudioSourceRef.current) {
      try {
        currentAudioSourceRef.current.stop();
      } catch {}
      currentAudioSourceRef.current = null;
    }
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.pause();
        currentAudioRef.current.currentTime = 0;
      } catch {}
      currentAudioRef.current = null;
    }

    if (audioBase64) {
      try {
        if (!audioContextRef.current || audioContextRef.current.state === "closed") {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          audioContextRef.current = new AudioCtx();
        }
        const ctx = audioContextRef.current;
        if (ctx.state === "suspended") {
          await ctx.resume();
        }

        const binaryString = atob(audioBase64);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;

        // Authentic telephone receiver bandpass filter
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 1750;
        filter.Q.value = 0.9;

        source.connect(filter);
        filter.connect(ctx.destination);

        currentAudioSourceRef.current = source;
        isProspectSpeakingRef.current = true;
        setIsProspectSpeaking(true);

        source.onended = () => {
          isProspectSpeakingRef.current = false;
          setIsProspectSpeaking(false);
          currentAudioSourceRef.current = null;
          startHandsFreeListening();
        };

        source.start(0);
        return;
      } catch (err) {
        console.warn("Web Audio decode error, falling back to Audio element:", err);
      }
    }

    // Secondary fallback: HTML5 Audio
    if (audioBase64) {
      try {
        const audio = new Audio("data:audio/mp3;base64," + audioBase64);
        currentAudioRef.current = audio;
        isProspectSpeakingRef.current = true;
        setIsProspectSpeaking(true);

        const onAudioEnd = () => {
          isProspectSpeakingRef.current = false;
          setIsProspectSpeaking(false);
          currentAudioRef.current = null;
          startHandsFreeListening();
        };

        audio.onended = onAudioEnd;
        audio.onerror = onAudioEnd;
        audio.play().catch(() => {
          onAudioEnd();
        });
        return;
      } catch {}
    }

    isProspectSpeakingRef.current = false;
    setIsProspectSpeaking(false);
    startHandsFreeListening();
  };

  // Core Send Function supporting both candidateMessage (text) and candidateAudioBase64 (raw audio)
  const sendCandidateTurn = useCallback(
    async (payload: { text?: string; audioBase64?: string }) => {
      const textToSend = payload.text?.trim() || "";
      const audioToSend = payload.audioBase64 || "";

      if (!textToSend && !audioToSend) {
        isTurnSendingRef.current = false;
        return;
      }

      if (isLiveLoadingRef.current) {
        isTurnSendingRef.current = false;
        return;
      }

      isTurnSendingRef.current = true;
      setIsLiveLoading(true);
      isLiveLoadingRef.current = true;
      setCandidateInputText("");
      candidateInputTextRef.current = "";
      setSilenceCountdown(null);
      isUserTypingRef.current = false;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (silenceCountdownIntervalRef.current) clearInterval(silenceCountdownIntervalRef.current);

      // Stop speech recognition and recorder while AI formulation is underway
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsSpeechListening(false);
      if (liveMediaRecorderRef.current && liveMediaRecorderRef.current.state !== "inactive") {
        try {
          liveMediaRecorderRef.current.stop();
        } catch {}
      }

      const historySnapshot = callHistoryRef.current;
      const placeholderText = textToSend || "🎙️ [Spoken audio message...]";
      const candidateTurnIndex = historySnapshot.length;
      const updatedHistory = [
        ...historySnapshot,
        { speaker: "candidate" as const, text: placeholderText },
      ];
      setCallHistory(updatedHistory);

      try {
        const res = await fetch("/api/practice/live-call", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId: selectedScenarioId,
            history: historySnapshot,
            candidateMessage: textToSend,
            candidateAudioBase64: audioToSend,
            action: "reply",
          }),
        });

        const data = await res.json();
        const replyText = data.reply || "Look, I'm busy. What exactly are you offering?";

        // If transcribed from audio, update the candidate message text with actual transcription
        let historyWithTranscript = updatedHistory;
        if (data.candidateTranscript) {
          historyWithTranscript = updatedHistory.map((item, idx) =>
            idx === candidateTurnIndex ? { ...item, text: data.candidateTranscript } : item
          );
        }

        const finalHistory = [
          ...historyWithTranscript,
          { speaker: "prospect" as const, text: replyText },
        ];
        setCallHistory(finalHistory);

        // Reset loading before playing prospect audio
        setIsLiveLoading(false);
        isLiveLoadingRef.current = false;
        isTurnSendingRef.current = false;

        await playProspectAudio(data.audioBase64, replyText);
      } catch (err) {
        console.error("Live call reply error:", err);
        const fallbackText = "Look, I'm busy. What exactly are you offering?";
        const finalHistory = [
          ...updatedHistory,
          { speaker: "prospect" as const, text: fallbackText },
        ];
        setCallHistory(finalHistory);

        setIsLiveLoading(false);
        isLiveLoadingRef.current = false;
        isTurnSendingRef.current = false;

        await playProspectAudio(undefined, fallbackText);
      } finally {
        setIsLiveLoading(false);
        isLiveLoadingRef.current = false;
        isTurnSendingRef.current = false;
      }
    },
    [selectedScenarioId]
  );

  const triggerTurnSend = useCallback(async () => {
    if (isTurnSendingRef.current || isLiveLoadingRef.current || isProspectSpeakingRef.current) return;
    isTurnSendingRef.current = true;
    setSilenceCountdown(null);

    const recognizedSpeech = accumulatedSpeechRef.current.trim();
    const typedText = candidateInputTextRef.current.trim();
    const textToSend = typedText || recognizedSpeech;
    const hadSufficientSpeech = hasSpokenSufficientlyRef.current;

    accumulatedSpeechRef.current = "";
    hasSpokenSufficientlyRef.current = false;
    lastSpeechTimestampRef.current = null;
    speechStartTimeRef.current = null;
    speechDurationRef.current = 0;

    if (textToSend) {
      // 1. Text is present (typed or recognized speech) -> send immediately!
      candidateInputTextRef.current = "";
      setCandidateInputText("");
      await sendCandidateTurn({ text: textToSend });
    } else if (hadSufficientSpeech) {
      // 2. VAD detected speaking, but recognition produced no text
      // Harvest recorded turn audio from continuous MediaRecorder -> send candidateAudioBase64
      const audioBlob = await stopLiveTurnRecording();
      if (audioBlob && audioBlob.size > 800) {
        try {
          const base64 = await blobToBase64(audioBlob);
          candidateInputTextRef.current = "";
          setCandidateInputText("");
          await sendCandidateTurn({ audioBase64: base64 });
        } catch (e) {
          console.error("Failed to convert audio blob to base64:", e);
          isTurnSendingRef.current = false;
          startLiveTurnRecording();
          startHandsFreeListening();
        }
      } else if (candidateInputTextRef.current.trim()) {
        const textFallback = candidateInputTextRef.current.trim();
        candidateInputTextRef.current = "";
        setCandidateInputText("");
        await sendCandidateTurn({ text: textFallback });
      } else {
        console.warn("Speech detected but audio blob was too small or missing. Restarting listening.");
        isTurnSendingRef.current = false;
        startLiveTurnRecording();
        startHandsFreeListening();
      }
    } else if (candidateInputTextRef.current.trim()) {
      const fallback = candidateInputTextRef.current.trim();
      candidateInputTextRef.current = "";
      setCandidateInputText("");
      await sendCandidateTurn({ text: fallback });
    } else {
      isTurnSendingRef.current = false;
      startLiveTurnRecording();
      startHandsFreeListening();
    }
  }, [sendCandidateTurn]);

  const handleManualSend = useCallback(() => {
    if (isTurnSendingRef.current || isLiveLoadingRef.current || isProspectSpeakingRef.current) return;
    setSilenceCountdown(null);
    lastSpeechTimestampRef.current = null;
    isUserTypingRef.current = false;

    const currentText = candidateInputTextRef.current.trim() || accumulatedSpeechRef.current.trim();
    if (currentText) {
      candidateInputTextRef.current = "";
      setCandidateInputText("");
      sendCandidateTurn({ text: currentText });
    } else if (hasSpokenSufficientlyRef.current) {
      triggerTurnSend();
    }
  }, [sendCandidateTurn, triggerTurnSend]);

  // Keep trigger ref updated
  useEffect(() => {
    triggerTurnSendRef.current = triggerTurnSend;
  }, [triggerTurnSend]);

  // Hands-free continuous speech recognition with Dual-Stream Audio & Silence Detection
  const startHandsFreeListening = () => {
    if (typeof window === "undefined" || isProspectSpeakingRef.current || isLiveLoadingRef.current) {
      return;
    }

    // Reset VAD state for candidate turn
    accumulatedSpeechRef.current = "";
    hasSpokenSufficientlyRef.current = false;
    lastSpeechTimestampRef.current = null;
    speechStartTimeRef.current = null;
    speechDurationRef.current = 0;
    isTurnSendingRef.current = false;
    setSilenceCountdown(null);

    // 1. Always start continuous MediaRecorder on the microphone stream
    startLiveTurnRecording();

    // 2. Also start webkitSpeechRecognition if supported
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSpeechListening(true);
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsSpeechListening(true);
      };

      recognition.onresult = (event: any) => {
        if (isProspectSpeakingRef.current || isLiveLoadingRef.current) return;

        let interim = "";
        let final = "";

        for (let i = 0; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript + " ";
          } else {
            interim += event.results[i][0].transcript;
          }
        }

        const fullCurrentSpoken = (final + interim).trim();
        if (fullCurrentSpoken) {
          accumulatedSpeechRef.current = fullCurrentSpoken;
          if (!isUserTypingRef.current) {
            setCandidateInputText(fullCurrentSpoken);
            candidateInputTextRef.current = fullCurrentSpoken;
          }
          hasSpokenSufficientlyRef.current = true;
          lastSpeechTimestampRef.current = Date.now();
          setSilenceCountdown(null);
        }
      };

      recognition.onerror = (e: any) => {
        console.warn("Speech recognition notice:", e.error);
        // Do not stop listening; VAD + MediaRecorder will handle speech fallback!
      };

      recognition.onend = () => {
        // Automatically restart speech recognition if candidate turn is still active
        if (
          !isProspectSpeakingRef.current &&
          !isLiveLoadingRef.current &&
          callStateRef.current === "connected" &&
          !isTurnSendingRef.current
        ) {
          try {
            recognition.start();
          } catch {}
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn("Failed to start speech recognition:", err);
      setIsSpeechListening(true);
    }
  };

  // Start Live Call with Dynamic AI Pickup
  const startLiveCall = async () => {
    setLiveDebrief(null);
    setCallState("dialing");
    callStateRef.current = "dialing";
    setCallSeconds(0);
    setCallHistory([]);
    setCandidateInputText("");
    candidateInputTextRef.current = "";
    setSilenceCountdown(null);
    accumulatedSpeechRef.current = "";
    hasSpokenSufficientlyRef.current = false;
    lastSpeechTimestampRef.current = null;
    speechStartTimeRef.current = null;
    speechDurationRef.current = 0;
    isTurnSendingRef.current = false;
    isUserTypingRef.current = false;
    isProspectSpeakingRef.current = false;
    isLiveLoadingRef.current = false;

    // 1. Immediately request browser mic permission
    await initMicAudioMeter();

    // 2. Dialing ring animation (1.4s)
    setTimeout(async () => {
      setCallState("connected");
      callStateRef.current = "connected";

      // Start timer
      callTimerRef.current = setInterval(() => {
        setCallSeconds((s) => s + 1);
      }, 1000);

      // 3. Fetch dynamic, non-robotic pickup greeting and authentic audio from Gemini + Neural TTS
      try {
        setIsLiveLoading(true);
        isLiveLoadingRef.current = true;
        const res = await fetch("/api/practice/live-call", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId: selectedScenarioId,
            action: "pickup",
          }),
        });

        const data = await res.json();
        const pickupText =
          data.reply ||
          (selectedScenarioId === "burned_bakery"
            ? "Artisan Crust Bakery, Ananya speaking. How can I help?"
            : "Hello? Patel Hardware, Ramesh here. Who's calling?");
        const initialTurn = { speaker: "prospect" as const, text: pickupText };
        setCallHistory([initialTurn]);

        setIsLiveLoading(false);
        isLiveLoadingRef.current = false;

        await playProspectAudio(data.audioBase64, pickupText);
      } catch (err) {
        console.error("Pickup fetch error:", err);
        const fallback =
          selectedScenarioId === "burned_bakery"
            ? "Artisan Crust Bakery, Ananya here. How can I help?"
            : "Hello? Patel Hardware, Ramesh here. Who's calling?";
        setCallHistory([{ speaker: "prospect", text: fallback }]);

        setIsLiveLoading(false);
        isLiveLoadingRef.current = false;

        await playProspectAudio(undefined, fallback);
      } finally {
        setIsLiveLoading(false);
        isLiveLoadingRef.current = false;
      }
    }, 1400);
  };

  const endLiveCallAndDebrief = async () => {
    cleanupAudio();
    setIsProspectSpeaking(false);
    isProspectSpeakingRef.current = false;
    setIsSpeechListening(false);
    setSilenceCountdown(null);
    setCallState("ended");
    callStateRef.current = "ended";
    setIsLiveLoading(true);
    isLiveLoadingRef.current = true;

    try {
      const res = await fetch("/api/practice/live-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: selectedScenarioId,
          history: callHistory,
          action: "debrief",
        }),
      });
      const data = await res.json();
      if (data.debrief) {
        setLiveDebrief(data.debrief);

        if (isAssessmentMode && onCallCompleted) {
          const fullTranscript = callHistory
            .map((h) => `${h.speaker === "prospect" ? currentScenario.name : "Candidate"}: "${h.text}"`)
            .join("\n\n");
          onCallCompleted({
            transcript: fullTranscript,
            score: data.debrief.overallScore,
            debrief: data.debrief,
          });
        }
      }
    } catch (err) {
      console.error("Debrief error:", err);
    } finally {
      setIsLiveLoading(false);
      isLiveLoadingRef.current = false;
    }
  };

  // ==========================================
  // RECORDED AUDIO MODE HANDLERS
  // ==========================================
  const startRecording = async () => {
    setErrorMsg(null);
    audioChunksRef.current = [];
    setFeedback(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg("Microphone access is not supported by your browser.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          setAudioBase64(reader.result as string);
        };

        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev + 1 >= maxDurationSec) {
            stopRecording();
            return maxDurationSec;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err: any) {
      console.error("Practice microphone access error:", err);
      setErrorMsg("Microphone access denied. Please grant permission to record your practice pitch.");
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const resetPracticeTake = () => {
    setAudioUrl(null);
    setAudioBase64(null);
    setRecordingSeconds(0);
    setErrorMsg(null);
    setFeedback(null);
  };

  const handleCheckFeedback = async () => {
    if (!audioBase64) {
      setErrorMsg("Please record your practice pitch before requesting feedback.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/practice/pitch-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioInput: audioBase64,
          durationSec: recordingSeconds,
          prompt: customPrompt,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${res.status}`);
      }

      const data: PracticeFeedbackData = await res.json();
      setFeedback(data);
    } catch (err: any) {
      console.error("Failed to fetch practice pitch feedback:", err);
      setErrorMsg(err.message || "Failed to analyze practice pitch. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="card-paper p-6 space-y-6 border border-border bg-gradient-to-br from-surface to-teal-50/15 shadow-sm rounded-xl">
      {/* Top Header: Method Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${
                isAssessmentMode ? "bg-rose-700 text-white" : "bg-teal-700 text-white"
              }`}
            >
              {isAssessmentMode ? "OFFICIAL ASSESSMENT METHOD" : "INTERACTIVE SALES STUDIO"}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
              Hands-Free Live Voice AI
            </span>
          </div>
          <h3 className="text-base font-bold text-ink tracking-tight">
            {isAssessmentMode
              ? "Live Interactive Call Assessment (Continuous Voice)"
              : "Cold Outreach & Objection Handling Studio"}
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Mission: Cold call an offline business with <strong>zero online presence</strong>. Pitch setting up their Instagram account and creating local reels.
          </p>
        </div>

        {/* 2 Methods Toggle - ONLY shown in standalone studio, hidden in assessment mode */}
        {!isAssessmentMode && (
          <div className="flex items-center p-1 bg-surface-subtle border border-border rounded-lg self-start md:self-center shrink-0">
            <button
              type="button"
              onClick={() => setStudioMode("live")}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-2 transition-all ${
                effectiveStudioMode === "live"
                  ? "bg-teal-700 text-white shadow-xs font-bold"
                  : "text-ink-muted hover:text-ink hover:bg-surface"
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Live Interactive Call</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("recorded")}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-2 transition-all ${
                effectiveStudioMode === "recorded"
                  ? "bg-teal-700 text-white shadow-xs font-bold"
                  : "text-ink-muted hover:text-ink hover:bg-surface"
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Recorded Audio Pitch</span>
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* METHOD 1: LIVE INTERACTIVE CALL (CONTINUOUS HANDS-FREE VOICE)              */}
      {/* ========================================================================= */}
      {effectiveStudioMode === "live" && (
        <div className="space-y-6">
          {/* Clean Scenario Selection (No Spoilers) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-ink-muted uppercase tracking-wider">
                Select Business to Call
              </label>
              <span className="text-[11px] text-ink-muted">
                {callState === "connected" ? "Call connected · Speak freely into your mic" : "Select prospect and click Dial"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {LIVE_SCENARIOS.map((sc) => {
                const isSelected = selectedScenarioId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      if (callState === "connected" || callState === "dialing") {
                        if (!confirm("Switching business will end your current call. Continue?")) return;
                        endLiveCallAndDebrief();
                      }
                      setSelectedScenarioId(sc.id);
                    }}
                    className={`p-4 rounded-xl border text-left transition-all relative ${
                      isSelected
                        ? "border-teal-700 bg-teal-50/40 ring-1 ring-teal-700 shadow-2xs"
                        : "border-border bg-surface hover:border-ink-muted"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${
                            isSelected ? "bg-teal-700 text-white" : "bg-surface-subtle text-ink-muted"
                          }`}
                        >
                          {sc.avatar}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-ink flex items-center gap-2">
                            <span>{sc.name}</span>
                            <span className="text-[10px] font-normal text-ink-muted">· {sc.role}</span>
                          </div>
                          <div className="text-[11px] font-semibold text-teal-800">{sc.business}</div>
                        </div>
                      </div>

                      <span className="text-[9px] font-bold px-2 py-0.5 rounded uppercase bg-surface-subtle border border-border text-ink-muted">
                        {sc.category}
                      </span>
                    </div>

                    <p className="text-[11px] text-ink-muted mt-2.5 leading-relaxed">{sc.contextNote}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Call Console */}
          <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
            {/* Call Status Bar */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-ink to-ink/90 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      callState === "connected"
                        ? "bg-emerald-400 animate-pulse"
                        : callState === "dialing"
                        ? "bg-amber-400 animate-ping"
                        : "bg-zinc-500"
                    }`}
                  />
                </div>
                <div>
                  <div className="text-xs font-bold flex items-center gap-2">
                    <span>
                      {callState === "idle" && `Ready to call ${currentScenario.name}`}
                      {callState === "dialing" && `Ringing ${currentScenario.name}...`}
                      {callState === "connected" && `Connected: ${currentScenario.name} (${currentScenario.business})`}
                      {callState === "ended" && "Call Concluded · Evaluation Ready"}
                    </span>
                    {callState === "connected" && (
                      <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-white/20">
                        {formatTime(callSeconds)}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-white/70">
                    Offline Store · Zero Instagram Presence
                  </div>
                </div>
              </div>

              {/* Live Mic Meter & Voice Toggle */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 text-[11px] text-white">
                  <Mic className={`w-3.5 h-3.5 ${micVolumeLevel > 10 ? "text-emerald-400" : "text-white/60"}`} />
                  <span>Mic:</span>
                  <div className="w-12 h-2 rounded bg-white/20 overflow-hidden flex items-center">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-75"
                      style={{ width: `${Math.max(6, micVolumeLevel)}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSpeechAudioEnabled(!speechAudioEnabled);
                    if (speechAudioEnabled && typeof window !== "undefined" && window.speechSynthesis) {
                      window.speechSynthesis.cancel();
                    }
                  }}
                  className={`text-[11px] flex items-center gap-1.5 px-2.5 py-1 rounded transition-all ${
                    speechAudioEnabled ? "bg-white/10 text-white hover:bg-white/20" : "bg-rose-500/30 text-rose-200"
                  }`}
                  title="Toggle vocal audio playback of the prospect"
                >
                  {speechAudioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{speechAudioEnabled ? "Voice On" : "Voice Off"}</span>
                </button>
              </div>
            </div>

            {/* CALL STATE: IDLE */}
            {callState === "idle" && (
              <div className="p-8 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-teal-50 border-2 border-teal-600/30 text-teal-700 flex items-center justify-center mx-auto shadow-sm">
                  <Phone className="w-7 h-7" />
                </div>
                <div className="max-w-md mx-auto space-y-1">
                  <h4 className="text-sm font-bold text-ink">
                    Dial {currentScenario.name} ({currentScenario.business})
                  </h4>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Click dial to ring {currentScenario.name}. The AI will pick up naturally in real voice. <strong>Just speak into your mic hands-free</strong>—when you pause for a moment, the system automatically sends your words to the prospect!
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={startLiveCall}
                    className="px-6 py-2.5 rounded-lg text-xs font-bold text-white shadow-sm hover:shadow transition-all flex items-center gap-2 mx-auto"
                    style={{ backgroundColor: tokens.primary }}
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Dial {currentScenario.name} Now</span>
                  </button>
                </div>
              </div>
            )}

            {/* CALL STATE: DIALING */}
            {callState === "dialing" && (
              <div className="p-10 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-amber-50 border-2 border-amber-400 text-amber-600 flex items-center justify-center mx-auto animate-bounce">
                  <PhoneCall className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">Dialing {currentScenario.name}...</h4>
                  <p className="text-xs text-ink-muted animate-pulse">
                    Ring... Ring... Connecting to {currentScenario.business}
                  </p>
                </div>
              </div>
            )}

            {/* CALL STATE: CONNECTED */}
            {callState === "connected" && (
              <div className="p-5 space-y-4">
                {/* Dialogue Feed */}
                <div className="space-y-3 max-h-[360px] overflow-y-auto p-3 bg-surface-subtle/50 rounded-lg border border-border-subtle">
                  {callHistory.map((item, idx) => {
                    const isProspect = item.speaker === "prospect";
                    return (
                      <div
                        key={idx}
                        className={`flex gap-3 ${isProspect ? "justify-start" : "justify-end"}`}
                      >
                        {isProspect && (
                          <div className="w-7 h-7 rounded-full bg-teal-800 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                            {currentScenario.avatar}
                          </div>
                        )}
                        <div
                          className={`max-w-[80%] rounded-xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs ${
                            isProspect
                              ? "bg-surface border border-border text-ink"
                              : "bg-teal-700 text-white"
                          }`}
                        >
                          <div
                            className={`text-[9px] font-bold uppercase tracking-wider mb-1 ${
                              isProspect ? "text-teal-800" : "text-teal-200"
                            }`}
                          >
                            {isProspect ? currentScenario.name : "You (Candidate)"}
                          </div>
                          <div>{item.text}</div>
                        </div>
                      </div>
                    );
                  })}

                  {/* AI Status Indicators */}
                  {isLiveLoading && (
                    <div className="flex items-center gap-2 text-xs text-teal-800 italic pl-10 font-medium">
                      <div className="w-2 h-2 rounded-full bg-teal-600 animate-ping" />
                      <span>{currentScenario.name} is listening and reacting...</span>
                    </div>
                  )}

                  {isProspectSpeaking && (
                    <div className="flex items-center gap-2 text-[11px] text-teal-800 font-semibold pl-10 bg-teal-50/60 p-1.5 rounded">
                      <Volume2 className="w-3.5 h-3.5 animate-pulse text-teal-700" />
                      <span>{currentScenario.name} is speaking...</span>
                    </div>
                  )}
                </div>

                {/* Hands-Free Live Voice Bar */}
                <div className="space-y-3 pt-2 border-t border-border-subtle">
                  {/* Active Hands-Free Status Banner */}
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-teal-50/80 border border-teal-600/30 text-xs text-teal-900">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-2.5 h-2.5 rounded-full ${
                          isProspectSpeaking
                            ? "bg-teal-600 animate-pulse"
                            : isLiveLoading
                            ? "bg-amber-500 animate-ping"
                            : silenceCountdown !== null
                            ? "bg-amber-500 animate-pulse"
                            : micVolumeLevel > 8
                            ? "bg-emerald-500 scale-125 transition-transform"
                            : "bg-emerald-500 animate-pulse"
                        }`}
                      />
                      <span className="font-medium">
                        {isProspectSpeaking
                          ? `${currentScenario.name} is speaking... listening paused`
                          : isLiveLoading
                          ? `${currentScenario.name} is reacting...`
                          : silenceCountdown !== null
                          ? "🤫 Silence detected..."
                          : micVolumeLevel > 8
                          ? "🎙️ Speaking detected... (auto-sends on pause)"
                          : "🎙️ Dual-Stream Mic Active: Speak hands-free or type anytime"}
                      </span>
                    </div>

                    {silenceCountdown !== null && (
                      <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded shadow-xs animate-pulse shrink-0">
                        Auto-sending in {silenceCountdown.toFixed(1)}s... (Click Send or press Enter)
                      </span>
                    )}
                  </div>

                  {/* Candidate Input with Live Transcription & Manual Typing */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 relative">
                      <input
                        type="text"
                        value={candidateInputText}
                        onChange={(e) => {
                          setCandidateInputText(e.target.value);
                          candidateInputTextRef.current = e.target.value;
                          isUserTypingRef.current = e.target.value.trim().length > 0;
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleManualSend();
                          }
                        }}
                        placeholder={
                          isSpeechListening
                            ? "🎙️ Speak into mic (hands-free) or type response & press Enter..."
                            : "Speak into mic or type your response..."
                        }
                        disabled={isLiveLoading || isProspectSpeaking}
                        className="w-full px-3.5 py-2 text-xs rounded-lg border border-border bg-surface text-ink focus:outline-none focus:ring-1 focus:ring-teal-700 pr-10"
                      />
                      <button
                        type="button"
                        onClick={handleManualSend}
                        disabled={
                          (!candidateInputText.trim() &&
                            !hasSpokenSufficientlyRef.current &&
                            !accumulatedSpeechRef.current.trim()) ||
                          isLiveLoading ||
                          isProspectSpeaking
                        }
                        className="absolute right-1.5 top-1.5 p-1 rounded text-teal-700 hover:bg-teal-50 disabled:opacity-40 transition-colors"
                        title="Send now (or pause speaking for hands-free auto-send)"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={endLiveCallAndDebrief}
                      className="px-3.5 py-2 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1.5 shrink-0 transition-all shadow-xs"
                    >
                      <PhoneOff className="w-3.5 h-3.5" />
                      <span>{isAssessmentMode ? "Complete Call" : "End & Review"}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span>
                      ✨ <strong>Dual-Stream Voice & Text:</strong> Speak into your mic or type anytime. Voice auto-sends when you pause speaking!
                    </span>
                    <span>Exchanges: {callHistory.length}</span>
                  </div>
                </div>
              </div>
            )}

            {/* CALL STATE: ENDED / DEBRIEF */}
            {callState === "ended" && (
              <div className="p-6 space-y-6">
                {isLiveLoading ? (
                  <div className="p-8 text-center space-y-3">
                    <div className="w-10 h-10 border-3 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto" />
                    <h4 className="text-sm font-bold text-ink">Evaluating Your Live Call Performance...</h4>
                    <p className="text-xs text-ink-muted">
                      Gemini is analyzing your opening hook, refusal handling, and closing agreement.
                    </p>
                  </div>
                ) : liveDebrief ? (
                  <div className="space-y-6">
                    {/* Verdict Banner */}
                    <div className="p-4 rounded-xl border border-teal-600/30 bg-teal-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-teal-700 text-white">
                            {liveDebrief.verdict}
                          </span>
                          <span className="text-xs font-semibold text-ink-muted">
                            Call Score: <strong>{liveDebrief.overallScore}/100</strong>
                          </span>
                          {isAssessmentMode && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                              ✓ Saved as Official Assessment Answer
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink mt-1.5 font-medium leading-relaxed">
                          {liveDebrief.executiveSummary}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={startLiveCall}
                        className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 transition-all shrink-0 flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Practice Again</span>
                      </button>
                    </div>

                    {/* Performance Criteria Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Refusal Handling */}
                      <div className="p-4 rounded-lg border border-border bg-surface space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-ink">Refusal & Objection Handling</span>
                          <span className="text-xs font-mono font-bold text-teal-700">
                            {liveDebrief.refusalHandling.score}/10
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted">{liveDebrief.refusalHandling.critique}</p>
                        {liveDebrief.refusalHandling.strengths?.length > 0 && (
                          <div className="text-[11px] text-emerald-800 bg-emerald-50 p-2 rounded">
                            <strong>Strengths:</strong> {liveDebrief.refusalHandling.strengths.join(", ")}
                          </div>
                        )}
                      </div>

                      {/* Value Proposition */}
                      <div className="p-4 rounded-lg border border-border bg-surface space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-ink">Value Proposition & Instagram Offer</span>
                          <span className="text-xs font-mono font-bold text-teal-700">
                            {liveDebrief.valueProposition.score}/10
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted">{liveDebrief.valueProposition.critique}</p>
                        {liveDebrief.valueProposition.offeredSolutions?.length > 0 && (
                          <div className="text-[11px] text-teal-800 bg-teal-50 p-2 rounded">
                            <strong>Solutions Offered:</strong> {liveDebrief.valueProposition.offeredSolutions.join(", ")}
                          </div>
                        )}
                      </div>

                      {/* Poise & Confidence */}
                      <div className="p-4 rounded-lg border border-border bg-surface space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-ink">Poise Under Rejection</span>
                          <span className="text-xs font-mono font-bold text-teal-700">
                            {liveDebrief.poiseAndConfidence.score}/10
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted">{liveDebrief.poiseAndConfidence.critique}</p>
                      </div>

                      {/* Closing Tactics */}
                      <div className="p-4 rounded-lg border border-border bg-surface space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-ink">Closing & Next Step Agreement</span>
                          <span className="text-xs font-mono font-bold text-teal-700">
                            {liveDebrief.closingTactics.score}/10
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted">{liveDebrief.closingTactics.critique}</p>
                      </div>
                    </div>

                    {/* Actionable Tips */}
                    {liveDebrief.actionableTips?.length > 0 && (
                      <div className="p-4 rounded-lg border border-amber-300 bg-amber-50/60 space-y-2">
                        <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                          <span>Actionable Coaching Recommendations</span>
                        </div>
                        <ul className="text-xs text-amber-950 space-y-1 list-disc list-inside">
                          {liveDebrief.actionableTips.map((tip, i) => (
                            <li key={i}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* METHOD 2: RECORDED AUDIO PITCH (OFFICIAL AUDIO SUBMISSION)                */}
      {/* ========================================================================= */}
      {effectiveStudioMode === "recorded" && (
        <div className="space-y-6">
          <div className="p-4 rounded-lg bg-surface border border-border space-y-2 text-xs">
            <div className="font-bold text-ink flex items-center gap-2">
              <Store className="w-4 h-4 text-teal-700" />
              <span>Assignment: 90-Second Spoken Pitch for Offline Businesses</span>
            </div>
            <p className="text-ink-muted leading-relaxed">
              Record your complete 60 to 90-second cold outreach pitch. Address an offline business owner who has zero online presence. Acknowledge their offline legacy, pitch setting up their verified Instagram account and filming local reels, and close with a low-friction demo request.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-border bg-surface space-y-6 text-center">
            <div className="space-y-3">
              <AudioVisualizer3D
                isRecording={isRecording}
                tokens={{
                  primary: tokens.primary || "#0E4E4D",
                  accent: tokens.accent || "#D97706",
                }}
              />

              <div className="flex items-center justify-center gap-3">
                <span
                  className={`font-mono text-2xl font-bold tracking-tight ${
                    isRecording ? "text-rose-600 animate-pulse" : "text-ink"
                  }`}
                >
                  {formatTime(recordingSeconds)}
                </span>
                <span className="text-xs text-ink-muted">/ {formatTime(maxDurationSec)}</span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              {!isRecording && !audioUrl && (
                <button
                  type="button"
                  onClick={startRecording}
                  className="px-6 py-2.5 rounded-lg text-xs font-bold text-white shadow-sm hover:shadow transition-all flex items-center gap-2"
                  style={{ backgroundColor: tokens.primary }}
                >
                  <Mic className="w-4 h-4" />
                  <span>Start Recording Pitch</span>
                </button>
              )}

              {isRecording && (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="px-6 py-2.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition-all flex items-center gap-2 animate-pulse"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop Recording</span>
                </button>
              )}

              {audioUrl && !isRecording && (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <audio controls src={audioUrl} className="h-9 rounded-md" />
                  <button
                    type="button"
                    onClick={resetPracticeTake}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-border bg-surface hover:bg-surface-subtle text-ink flex items-center gap-1.5 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Re-record</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckFeedback}
                    disabled={isAnalyzing}
                    className="px-5 py-2 rounded-lg text-xs font-bold text-white shadow-xs transition-all flex items-center gap-2 disabled:opacity-50"
                    style={{ backgroundColor: tokens.accent || "#D97706" }}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isAnalyzing ? "Gemini is Analyzing Pitch..." : "Analyze Pitch with Gemini"}</span>
                  </button>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg border border-rose-300 bg-rose-50 text-rose-800 text-xs flex items-center gap-2 justify-center">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
