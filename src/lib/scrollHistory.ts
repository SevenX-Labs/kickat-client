/**
 * Remembers how far down each visited page was scrolled, so Back and Forward
 * can return there. Kept in memory: a full reload still starts at the top.
 */
const positions = new Map<string, number>();

/** Browsers' Navigation API gives every history entry its own key. */
interface NavigationLike {
  currentEntry: { key: string; index: number } | null;
}

function getNavigation(): NavigationLike | undefined {
  return (window as unknown as { navigation?: NavigationLike }).navigation;
}

export function currentUrl(): string {
  return window.location.pathname + window.location.search;
}

export function currentEntryKey(): string {
  return getNavigation()?.currentEntry?.key ?? currentUrl();
}

export function saveScrollPosition(entryKey: string, y: number): void {
  positions.set(entryKey, y);
}

export function getScrollPosition(entryKey: string): number {
  return positions.get(entryKey) ?? 0;
}

/**
 * True when the entry was on screen before, which means Back or Forward led to it: every new
 * visit gets a new key. Without the Navigation API this is unknown, so false.
 */
export function wasEntryShown(entryKey: string): boolean {
  return getNavigation() !== undefined && positions.has(entryKey);
}

/** True when the previous history entry is another page of this site. */
export function canGoBackInSite(): boolean {
  const index = getNavigation()?.currentEntry?.index;
  if (index !== undefined) return index > 0;
  return document.referrer !== '' && new URL(document.referrer).host === window.location.host;
}
