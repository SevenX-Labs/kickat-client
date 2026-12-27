"use client";

import { useCallback, useEffect, useRef, useState } from 'react';

/** Structural type shared by URLSearchParams and what useSearchParams returns */
interface ReadableParams {
  get(name: string): string | null;
}

export const NO_PARAMS: ReadableParams = new URLSearchParams();

/**
 * Keeps filters, sort and page in the URL, so Back, reload and shared links show the same list.
 * A value equal to its default is left out of the URL.
 */
export function useUrlFilters<K extends string>(defaults: Record<K, string>, params: ReadableParams) {
  const names = Object.keys(defaults) as K[];
  const filters = Object.fromEntries(
    names.map((name) => [name, params.get(name) ?? defaults[name]]),
  ) as Record<K, string>;

  /** `push` adds a history entry, so Back undoes this one change */
  const setFilters = (changes: Partial<Record<K, string>>, { push = false } = {}) => {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(changes) as [K, string][]) {
      if (value === defaults[name]) next.delete(name);
      else next.set(name, value);
    }
    const query = next.toString();
    const url = window.location.pathname + (query ? `?${query}` : '');
    if (push) window.history.pushState(null, '', url);
    else window.history.replaceState(null, '', url);
  };

  return { filters, setFilters };
}

/** A page number from the URL, which can contain anything. */
export function toPageNumber(value: string): number {
  const page = Math.floor(Number(value));
  return page >= 1 ? page : 1;
}

/**
 * For text boxes and sliders: shows every change at once, but passes it on only after a short
 * pause. Follows `value` when something else changes it, such as Back or a reset button.
 */
export function useDelayedInput(value: string, onSettled: (value: string) => void, delay = 300) {
  const [draft, setDraft] = useState(value);
  const [seenValue, setSeenValue] = useState(value);
  const [sentValue, setSentValue] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  if (value !== seenValue) {
    setSeenValue(value);
    if (value !== sentValue) setDraft(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next: string) => {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSentValue(next);
      onSettled(next);
    }, delay);
  };

  /** Shows `next` and forgets any change still waiting */
  const reset = useCallback((next: string) => {
    clearTimeout(timer.current);
    setDraft(next);
    setSentValue(next);
  }, []);

  return { draft, change, reset };
}
