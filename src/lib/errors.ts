/**
 * The only place that decides which error text customers may see. Raw errors (endpoints, status
 * codes, token and database details) belong in console.error, never on the page.
 */

export const ERROR_MESSAGES = {
  session: 'Your session has expired. Please sign in again.',
  network: 'Unable to connect right now. Please check your internet and try again.',
  notFound: "We couldn't find what you were looking for.",
  server: 'Something went wrong on our end. Please try again in a moment.',
  invalid: 'Please check the details you entered and try again.',
  forbidden: "You don't have permission to do that.",
  tooMany: 'Too many attempts. Please wait a moment and try again.',
  otp: 'Incorrect or expired OTP. Please check the code or request a new one.',
  google: "We couldn't sign you in with Google. Please try again.",
  password: 'That password is incorrect. Please try again.',
} as const;

/** `message` is safe to show. `detail` is what the server said: only for the console. */
export interface ApiError extends Error {
  status?: number;
  detail?: string;
}

const NETWORK =
  /failed to fetch|fetch failed|network ?error|network request failed|^load failed$|^timeout\b|\btimeout of \d|^(the )?(request|operation|connection|signal)\b[^.]*timed out|\bERR_(NETWORK|INTERNET|CONNECTION)|\bE(CONN\w+|TIMEDOUT|NOTFOUND|AI_AGAIN)\b/i;

const AUTH =
  /\bjwt\b|\b(access|refresh|reset|auth|authentication|bearer)[ _-]?tokens?\b|\b(invalid|expired|missing) token\b|\btoken (is |has |was )?(expired|invalid|missing|already)|\bunauthori[sz]ed\b|\bnot authenticated\b|\bsession (has )?expired\b/i;

/** Text written for developers. A message that matches any of these is never shown. */
const TECHNICAL: RegExp[] = [
  // Addresses
  /https?:\/\//i,
  /(^|[\s'"`(:])\/[a-z][\w-]*/i,
  /\bapi\/|\bv\d\/|\blogout-all\b|\blocalhost\b/i,
  /\b(GET|POST|PUT|PATCH|DELETE)\s+\//,
  // Status codes
  /\b(http|status|status ?code|error|code)\W{0,3}[1-5]\d\d\b/i,
  /^[45]\d\d(\W*$|\s*[:-]|\s+[A-Z])/,
  /[[(][45]\d\d[\])]/,
  // JSON, HTML, code and stack traces
  /[{}<>`]|\[object |"\w+"\s*:/,
  /\bat \S+ \(|\.[jt]sx?:\d+/,
  /\b(undefined|null|NaN|JSON|SQL|prisma|database|uuid|idempotency|webhook|payload|cors|csrf|sdk|oauth|exception|invocation)\b/i,
  /cannot read|unexpected (token|end)|is not (a function|defined|iterable|an object)|unique constraint/i,
  // Names of settings, enums and variables, such as RAZORPAY_KEY_ID or payment_failed
  /\b\w+_(KEY|SECRET|ID|ERROR|TOKEN|URL)\b/,
  /\b[a-z]+(_[a-z]+)+\b/,
  /\bnot (configured|initialized)\b|\benvironment\b|\bsignature\b/i,
  // Validator output that says nothing useful to a customer
  /\bshould not exist\b|\bmust be (an? )?(string|boolean|object|array|enum|instance)\b|\bfollowing values\b/i,
  /^(bad request|conflict|forbidden|not found|gone|internal server error|bad gateway|service unavailable|gateway timeout|unprocessable entity|an error occurred|error|ok)( exception| resource)?\.?$/i,
];

const FIELD_LABELS: Record<string, string> = {
  phone: 'Phone number',
  email: 'Email address',
  otp: 'OTP',
  pincode: 'PIN code',
  name: 'Name',
  dob: 'Date of birth',
  upiId: 'UPI ID',
  ifscCode: 'IFSC code',
  houseFlat: 'Flat / house number',
  buildingStreet: 'Street address',
  reasonOther: 'Reason',
  addressId: 'Address',
  orderId: 'Order',
  productId: 'Product',
  variantId: 'Product option',
  petSpecies: 'Pet type',
};

const has = (key: string) => Object.prototype.hasOwnProperty.call(FIELD_LABELS, key);

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "accountNumber" becomes "Account number" */
const fieldLabel = (field: string) =>
  has(field) ? FIELD_LABELS[field] : capitalize(field.replace(/([A-Z])/g, ' $1').toLowerCase());

/** The readable part of a message, or null if there is none. */
export function cleanErrorText(raw: unknown): string | null {
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const text = cleanErrorText(item);
      if (text) return text;
    }
    return null;
  }
  if (typeof raw !== 'string') return null;

  const text = raw
    .trim()
    // "BadRequestException: ", "Error: ", "Validation failed: "
    .replace(/^((uncaught )?\w*(exception|error)|bad request|validation (failed|error))\s*:\s*/i, '')
    // "items.0.quantity must be" and "address.pincode is"
    .replace(/^(?:[a-z]\w*(?:\.|\[\d+\]\.?)(?:\d+\.)?)+(?=[a-z]\w* )/i, '');

  if (!text || text.length > 250 || TECHNICAL.some((pattern) => pattern.test(text))) return null;

  const readable = text
    // The field that a validator puts first
    .replace(/^([a-z][a-zA-Z]*)(?= (must|is|are|and|should|cannot|has|exceeds)\b)/, fieldLabel)
    .replace(/\b[a-z]+[A-Z]\w*\b/g, (word) => (has(word) ? FIELD_LABELS[word] : word))
    .replace(/\b(ifscCode|accountNumber)\b/g, fieldLabel)
    // PREFER_NOT_TO_SAY
    .replace(/\b[A-Z]+(_[A-Z]+)+\b/g, (word) => word.replace(/_/g, ' ').toLowerCase());

  return capitalize(readable);
}

function rawMessage(err: unknown): unknown {
  if (typeof err === 'string' || Array.isArray(err)) return err;
  if (typeof err !== 'object' || err === null) return undefined;
  return (err as { message?: unknown }).message;
}

/** Wrong OTPs and passwords are also answered with 401, but nobody's session has expired. */
function signInMessage(text: string): string {
  if (/\botp\b|\bcode expired\b/i.test(text)) return ERROR_MESSAGES.otp;
  if (/\bgoogle\b/i.test(text)) return ERROR_MESSAGES.google;
  if (/\b(wrong|incorrect|invalid)\b.*\b(password|credentials)\b|password is incorrect/i.test(text)) {
    return ERROR_MESSAGES.password;
  }
  return ERROR_MESSAGES.session;
}

/**
 * What to tell the customer about an error of any kind.
 * `fallback` says what failed. It is used when the error itself has nothing readable to say.
 * Safe to call again on a message that it returned.
 */
export function getUserFriendlyErrorMessage(err: unknown, fallback?: string): string {
  const raw = rawMessage(err);
  const text = Array.isArray(raw) ? raw.join(' ') : typeof raw === 'string' ? raw.trim() : '';
  const { status, name } = (typeof err === 'object' && err !== null ? err : {}) as {
    status?: unknown;
    name?: string;
  };

  if (typeof status === 'number' && status >= 400) {
    if (status === 401) return signInMessage(text);
    if (status === 404) return ERROR_MESSAGES.notFound;
    if (status === 408) return ERROR_MESSAGES.network;
    if (status >= 500) return ERROR_MESSAGES.server;
    if (status === 429) {
      return /too many requests|throttler/i.test(text)
        ? ERROR_MESSAGES.tooMany
        : (cleanErrorText(raw) ?? ERROR_MESSAGES.tooMany);
    }
    if (status === 403) return cleanErrorText(raw) ?? ERROR_MESSAGES.forbidden;
    if (AUTH.test(text)) return ERROR_MESSAGES.session;
    // From createApiError, which had nothing better: the caller knows what failed
    if (text === ERROR_MESSAGES.invalid) return fallback ?? text;
    return cleanErrorText(raw) ?? fallback ?? ERROR_MESSAGES.invalid;
  }

  if (name === 'TimeoutError' || name === 'AbortError' || NETWORK.test(text)) return ERROR_MESSAGES.network;
  if (AUTH.test(text)) return ERROR_MESSAGES.session;
  // A bug in our own code, not something the customer did
  const isBug =
    err instanceof TypeError ||
    err instanceof SyntaxError ||
    err instanceof ReferenceError ||
    err instanceof RangeError;
  return (isBug ? null : cleanErrorText(raw)) ?? fallback ?? ERROR_MESSAGES.server;
}

/** The error for a failed API response. */
export function createApiError(status: number, serverMessage?: unknown): ApiError {
  const message = getUserFriendlyErrorMessage({ status, message: serverMessage });
  const detail = Array.isArray(serverMessage) ? serverMessage.join(', ') : serverMessage;
  return Object.assign(new Error(message), {
    status,
    ...(typeof detail === 'string' && { detail }),
  });
}

export const getErrorStatus = (err: unknown): number | undefined =>
  (err as { status?: number } | null | undefined)?.status;
