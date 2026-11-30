import confetti from 'canvas-confetti';

const STAR_COLORS = ['#ffffff', '#e5e3f2', '#b3aedb', '#8178c3'];
const GLITTER_COLORS = ['#ffffff', '#cecae7', '#5f55a6'];

function originOf(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return {
    x: (rect.left + rect.width / 2) / window.innerWidth,
    y: (rect.top + rect.height / 2) / window.innerHeight,
  };
}

export function sparkleFrom(element: HTMLElement): void {
  if (element.closest('[data-effects="off"]')) return;
  const origin = originOf(element);
  void confetti({
    origin,
    shapes: ['star'],
    colors: STAR_COLORS,
    particleCount: 22,
    spread: 360,
    startVelocity: 13,
    gravity: 0.45,
    decay: 0.9,
    ticks: 110,
    scalar: 0.7,
    zIndex: 60,
  });
  void confetti({
    origin,
    shapes: ['circle'],
    colors: GLITTER_COLORS,
    particleCount: 18,
    spread: 360,
    startVelocity: 7,
    gravity: 0.25,
    decay: 0.93,
    ticks: 160,
    scalar: 0.4,
    zIndex: 60,
  });
}
