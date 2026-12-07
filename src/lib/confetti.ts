import confetti from "canvas-confetti";

export function triggerCelebration(options?: { count?: number; spread?: number }) {
  if (typeof window === "undefined") return;

  const count = options?.count ?? 60;
  const spread = options?.spread ?? 70;

  // Primary brand palette + celebration gold
  const colors = ["#0E4E4D", "#14B8A6", "#D97706", "#F59E0B", "#10B981"];

  try {
    confetti({
      particleCount: count,
      spread: spread,
      origin: { y: 0.65 },
      colors: colors,
      disableForReducedMotion: true,
      scalar: 0.9,
    });
  } catch (err) {
    console.error("Confetti execution skipped", err);
  }
}
