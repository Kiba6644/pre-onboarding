"use client";

import React, { useState, useRef, useEffect } from "react";
import { Mic, Square, Play, RotateCcw, Volume2, AlertCircle, Check } from "lucide-react";
import { AudioVisualizer3D } from "./AudioVisualizer3D";

export interface AudioPitchRecorderProps {
  initialAudio?: string | null;
  maxDurationSec?: number | null;
  onAudioSaved: (audioBase64: string) => void;
  tokens: {
    primary: string;
    primaryFg: string;
    primaryLight: string;
    accent: string;
  };
}

export function AudioPitchRecorder({
  initialAudio,
  maxDurationSec = 120,
  onAudioSaved,
  tokens,
}: AudioPitchRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(initialAudio || null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const durationLimit = maxDurationSec || 120;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    audioChunksRef.current = [];

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg("Microphone access is not supported by your browser.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

        // Convert to base64 data URL for autosaving
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64data = reader.result as string;
          onAudioSaved(base64data);
        };

        // Stop all audio tracks to release microphone
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start(250); // collect 250ms chunks
      setIsRecording(true);
      setRecordingSeconds(0);

      // Start elapsed timer
      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev + 1 >= durationLimit) {
            stopRecording();
            return durationLimit;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err: any) {
      console.error("Microphone access error:", err);
      setErrorMsg("Microphone permission denied. Please allow microphone access to record your audio pitch.");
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

  const resetRecording = () => {
    setAudioUrl(null);
    setRecordingSeconds(0);
    setErrorMsg(null);
  };

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="card-paper p-5 space-y-4 border border-border bg-surface-subtle/50">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-ink-muted" />
          <span className="text-xs font-semibold text-ink">Audio Pitch Response</span>
        </div>
        <span className="text-xs font-mono text-ink-muted">
          Max Duration: {formatTime(durationLimit)}
        </span>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3D Audio Visualizer Display */}
      <AudioVisualizer3D
        isRecording={isRecording}
        isPlaying={!!audioUrl && !isRecording}
        tokens={{ primary: tokens.primary, accent: tokens.accent }}
      />

      {/* Recording State Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-lg bg-surface border border-border">
        {!audioUrl ? (
          <div className="flex items-center gap-4 w-full sm:w-auto">
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                className="px-4 py-2.5 rounded text-xs font-semibold flex items-center gap-2 transition-all shadow-xs active:scale-95"
                style={{ backgroundColor: tokens.primary, color: tokens.primaryFg }}
              >
                <Mic className="w-4 h-4" />
                <span>Start Recording</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="px-4 py-2.5 rounded text-xs font-semibold bg-red-600 text-white flex items-center gap-2 shadow-xs transition-all active:scale-95 animate-pulse"
              >
                <Square className="w-4 h-4" />
                <span>Stop Recording ({formatTime(recordingSeconds)})</span>
              </button>
            )}

            {isRecording && (
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                <span className="text-xs font-mono font-bold text-red-600">
                  RECORDING · {formatTime(recordingSeconds)} / {formatTime(durationLimit)}
                </span>
              </div>
            )}
          </div>
        ) : (
          /* Playback Preview & Re-record */
          <div className="flex flex-wrap items-center gap-4 w-full">
            <audio src={audioUrl} controls className="h-10 flex-1 min-w-[240px]" />

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Pitch Recorded
              </span>

              <button
                type="button"
                onClick={resetRecording}
                className="px-3 py-1.5 rounded text-xs font-semibold border border-border hover:bg-surface-subtle text-ink-muted hover:text-ink flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Re-record
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-ink-muted leading-relaxed">
        Speak clearly into your microphone. State your recommendation, architectural rationale, and execution steps. Your recording will be graded by the enterprise evaluation engine for articulation, structure, and technical depth.
      </p>
    </div>
  );
}
