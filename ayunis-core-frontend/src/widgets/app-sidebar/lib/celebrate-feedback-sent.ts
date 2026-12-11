import confetti from 'canvas-confetti';

export function celebrateFeedbackSent(): void {
  const shared = {
    particleCount: 50,
    spread: 65,
    startVelocity: 40,
    disableForReducedMotion: true,
  };
  void confetti({ ...shared, angle: 60, origin: { x: 0, y: 0.7 } });
  void confetti({ ...shared, angle: 120, origin: { x: 1, y: 0.7 } });
}
