"use client";

import { useEffect } from "react";
import confetti from "canvas-confetti";

export function ConfettiTrigger() {
  useEffect(() => {
    // Fire confetti cannon
    const end = Date.now() + 2.5 * 1000;
    const colors = ["#0E4E4D", "#D97706", "#10B981", "#3B82F6"];

    (function frame() {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors,
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors,
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    })();
  }, []);

  return null;
}
