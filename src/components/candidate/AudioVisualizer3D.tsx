"use client";

import React, { useEffect, useState } from "react";

interface AudioVisualizer3DProps {
  isRecording: boolean;
  isPlaying?: boolean;
  tokens?: {
    primary: string;
    accent: string;
  };
}

export function AudioVisualizer3D({
  isRecording,
  isPlaying = false,
  tokens = { primary: "#0E4E4D", accent: "#D97706" },
}: AudioVisualizer3DProps) {
  const [bars, setBars] = useState<number[]>(() =>
    Array.from({ length: 28 }, (_, i) => 15 + Math.sin(i * 0.4) * 8)
  );

  useEffect(() => {
    let animId: number;
    let t = 0;

    const updateBars = () => {
      t += 0.12;
      if (isRecording) {
        // High-energy voice simulation with natural speech cadence
        setBars((prev) =>
          prev.map((_, i) => {
            const voicePulse = Math.sin(t * 1.5 + i * 0.3) * Math.cos(t * 0.8 + i * 0.2);
            const burst = Math.sin(t * 3.2 + i * 0.5);
            const base = 25 + Math.abs(voicePulse) * 45 + (burst > 0.6 ? 25 : 0);
            return Math.min(95, Math.max(12, base + (Math.random() - 0.5) * 15));
          })
        );
      } else if (isPlaying) {
        // Smooth playback equalizer wave
        setBars((prev) =>
          prev.map((_, i) => {
            const wave = Math.sin(t * 2 + i * 0.45) * 35;
            return Math.min(85, Math.max(15, 45 + wave));
          })
        );
      } else {
        // Idle breathing state
        setBars((prev) =>
          prev.map((_, i) => {
            const idle = Math.sin(t * 0.5 + i * 0.25) * 6;
            return Math.max(8, 14 + idle);
          })
        );
      }
      animId = requestAnimationFrame(updateBars);
    };

    animId = requestAnimationFrame(updateBars);
    return () => cancelAnimationFrame(animId);
  }, [isRecording, isPlaying]);

  return (
    <div className="w-full py-3 px-4 rounded-xl bg-surface-subtle/80 border border-border flex flex-col items-center justify-center relative overflow-hidden select-none">
      {/* 3D Perspective Grid Background */}
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "24px 16px",
          transform: "perspective(300px) rotateX(45deg) translateY(-20%)",
        }}
      />

      {/* Visualizer Status Indicator */}
      <div className="w-full flex items-center justify-between text-[10px] font-mono mb-2 text-ink-muted z-10">
        <span className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              isRecording
                ? "bg-red-500 animate-ping"
                : isPlaying
                ? "bg-primary animate-pulse"
                : "bg-ink-faint"
            }`}
          />
          {isRecording ? "LIVE AUDIO SIGNAL INPUT (ACTIVE)" : isPlaying ? "PLAYBACK MONITOR" : "MIC STANDBY"}
        </span>
        <span className="font-numeric">24-BIT · 48KHZ STUDIO CAPTURE</span>
      </div>

      {/* 3D Equalizer Bars Stage */}
      <div
        className="flex items-end justify-center gap-1 sm:gap-1.5 h-16 w-full max-w-md z-10"
        style={{
          perspective: "600px",
          transformStyle: "preserve-3d",
        }}
      >
        {bars.map((height, i) => {
          const isCenter = Math.abs(i - 14) < 6;
          const barColor = isRecording
            ? isCenter
              ? "linear-gradient(180deg, #EF4444 0%, #B91C1C 100%)"
              : "linear-gradient(180deg, #F87171 0%, #DC2626 100%)"
            : isPlaying
            ? "linear-gradient(180deg, var(--color-accent) 0%, var(--color-primary) 100%)"
            : "linear-gradient(180deg, var(--color-ink-faint) 0%, var(--color-border) 100%)";

          return (
            <div
              key={i}
              className="flex-1 max-w-[8px] rounded-full transition-all duration-75 relative group"
              style={{
                height: `${height}%`,
                background: barColor,
                boxShadow: isRecording
                  ? "0 0 8px rgba(239, 68, 68, 0.4)"
                  : isPlaying
                  ? "0 0 6px rgba(20, 184, 166, 0.3)"
                  : "none",
                transform: `translateZ(${Math.sin(i * 0.3) * 10}px)`,
              }}
            >
              {/* Top highlight cap */}
              <div className="w-full h-1 rounded-t-full bg-white/40 absolute top-0" />
            </div>
          );
        })}
      </div>

      {/* Dynamic Floor Reflection */}
      <div
        className="w-full max-w-md h-3 mt-1 flex items-start justify-center gap-1 sm:gap-1.5 opacity-25 overflow-hidden blur-[1px] pointer-events-none"
        style={{ transform: "scaleY(-1)" }}
      >
        {bars.map((height, i) => (
          <div
            key={i}
            className="flex-1 max-w-[8px] rounded-full"
            style={{
              height: `${Math.min(height * 0.4, 12)}px`,
              background: isRecording ? "#EF4444" : "var(--color-primary)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
