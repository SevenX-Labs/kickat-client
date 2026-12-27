import type Lenis from 'lenis';

/** Content above a section can keep loading for a while and push it down. */
const FOLLOW_MS = 10000;
const CHECK_EVERY_MS = 150;
/** Slow start and slow stop, so a long glide does not lurch */
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const USER_INPUT_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Smoothly scrolls to the element named by `hash`, just below the sticky header,
 * and stays on target if the page shifts while loading. Any user input takes over.
 * Returns a function that stops following.
 */
export function followHash(lenis: Lenis, hash: string): () => void {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  const stopAt = Date.now() + FOLLOW_MS;
  const immediate = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const check = () => {
    if (Date.now() > stopAt) {
      stop();
      return;
    }
    const target = document.getElementById(id);
    if (!target || lenis.isScrolling === 'smooth') return;

    const headerHeight = document.querySelector('header')?.offsetHeight ?? 0;
    const distance = target.getBoundingClientRect().top - headerHeight;
    if (Math.abs(distance) < 2) return;

    lenis.resize();
    lenis.scrollTo(window.scrollY + distance, {
      immediate,
      duration: 1.1,
      easing: easeInOutCubic,
    });
  };

  const stop = () => {
    clearInterval(timer);
    USER_INPUT_EVENTS.forEach((event) => window.removeEventListener(event, stop));
  };

  const timer = setInterval(check, CHECK_EVERY_MS);
  USER_INPUT_EVENTS.forEach((event) => window.addEventListener(event, stop, { passive: true }));
  check();

  return stop;
}
