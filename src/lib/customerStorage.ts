/** What this browser remembers about a customer, apart from the login itself */
export const DELIVERY_PINCODE_KEY = 'kickat_delivery_pincode';
export const RECENTLY_VIEWED_KEY = 'kickat_recently_viewed_items';

/** Run on logout, so the next person using this browser does not see it. */
export function clearCustomerStorage(): void {
  try {
    localStorage.removeItem(DELIVERY_PINCODE_KEY);
    localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // Blocked storage has nothing to clear
  }
  window.dispatchEvent(new CustomEvent('recently-viewed-updated'));
}
