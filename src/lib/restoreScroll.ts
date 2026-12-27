import type Lenis from 'lenis';

/** Give up if the page never grows tall enough again, e.g. a product list got shorter */
const RESTORE_MS = 5000;
/** Keep correcting for a moment after arriving, while late content settles */
const SETTLE_MS = 400;
const USER_INPUT_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Jumps to `y`, waiting for the page to be tall enough if its content is still loading.
 * Any user input takes over. Calls `onDone` once, and returns a function that stops early.
 */
export function restoreScroll(lenis: Lenis, y: number, onDone: () => void): () => void {
  const startedAt = Date.now();
  let arrivedAt: number | null = null;
  let frame = 0;
  let isDone = false;

  const stop = () => {
    if (isDone) return;
    isDone = true;
    cancelAnimationFrame(frame);
    USER_INPUT_EVENTS.forEach((event) => window.removeEventListener(event, stop));
    onDone();
  };

  const step = () => {
    if (Math.abs(window.scrollY - y) > 1) {
      lenis.resize();
      lenis.scrollTo(y, { immediate: true, force: true });
    }
    const now = Date.now();
    if (arrivedAt === null && Math.abs(window.scrollY - y) <= 1) arrivedAt = now;

    const isSettled = arrivedAt !== null && now - arrivedAt > SETTLE_MS;
    if (isSettled || now - startedAt > RESTORE_MS) {
      stop();
      return;
    }
    frame = requestAnimationFrame(step);
  };

  USER_INPUT_EVENTS.forEach((event) => window.addEventListener(event, stop, { passive: true }));
  step();

  return stop;
}
