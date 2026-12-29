import { describe, expect, it } from 'vitest';
import { cleanErrorText, createApiError, ERROR_MESSAGES, getUserFriendlyErrorMessage as friendly } from './errors';

const api = (status: number, message?: unknown) => friendly({ status, message });

describe('getUserFriendlyErrorMessage', () => {
  it.each([
    [401, 'Missing, invalid, or reused refresh token', ERROR_MESSAGES.session],
    [401, 'Unauthorized', ERROR_MESSAGES.session],
    [401, 'User not found, unauthorized, or account is blocked', ERROR_MESSAGES.session],
    [401, 'Wrong or expired OTP', ERROR_MESSAGES.otp],
    [401, 'Wrong password', ERROR_MESSAGES.password],
    [401, 'Google verification failed, invalid code or id_token', ERROR_MESSAGES.google],
    [404, 'Cannot GET /api/v1/orders/1', ERROR_MESSAGES.notFound],
    [429, 'ThrottlerException: Too Many Requests', ERROR_MESSAGES.tooMany],
    [429, 'Please wait 30 seconds and try again.', 'Please wait 30 seconds and try again.'],
    [403, 'Forbidden resource', ERROR_MESSAGES.forbidden],
    [500, 'connect ECONNREFUSED 127.0.0.1:5432', ERROR_MESSAGES.server],
    [503, undefined, ERROR_MESSAGES.server],
  ])('maps %i %s', (status, message, expected) => {
    expect(api(status, message)).toBe(expected);
  });

  it.each([
    'Failed to fetch',
    'fetch failed',
    'Load failed',
    'NetworkError when attempting to fetch resource.',
    'The operation timed out.',
  ])('treats "%s" as a connection problem', (message) => {
    expect(friendly(new TypeError(message), 'Could not save')).toBe(ERROR_MESSAGES.network);
  });

  it.each([
    ['Insufficient stock for Pedigree Adult 500 g (Chicken)', 'Insufficient stock for Pedigree Adult 500 g (Chicken)'],
    ['Cash on Delivery is available for orders of ₹500 or more', 'Cash on Delivery is available for orders of ₹500 or more'],
    ['Order has already been marked as returned / refunded', 'Order has already been marked as returned / refunded'],
    ["Product 'iPhone Case' is out of stock or discontinued", "Product 'iPhone Case' is out of stock or discontinued"],
    ['BadRequestException: Order is already cancelled', 'Order is already cancelled'],
    ['items.0.quantity must be at least 1', 'Quantity must be at least 1'],
    ['address.pincode must be exactly 6 digits', 'PIN code must be exactly 6 digits'],
    ['otp must be exactly 6 digits', 'OTP must be exactly 6 digits'],
    ['accountNumber and ifscCode are required for BANK_ACCOUNT', 'Account number and IFSC code are required for bank account'],
    ['gender must be MALE, FEMALE, or PREFER_NOT_TO_SAY', 'Gender must be MALE, FEMALE, or prefer not to say'],
  ])('keeps the readable reason of a 400: %s', (message, expected) => {
    expect(api(400, message)).toBe(expected);
  });

  it.each([
    'POST /api/v1/orders failed',
    'Request failed with status code 400',
    '{"statusCode":400}',
    'Invalid `prisma.order.findUnique()` invocation',
    'productId must be a valid UUID v4',
    'property foo should not exist',
    'Idempotency-Key header is required and must be a valid UUID v4',
    'Payment gateway authentication failed. Please verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment.',
    'Password required for logout-all',
    'Razorpay client is not initialized.',
    'Bad Request',
    '',
  ])('hides the technical 400 "%s"', (message) => {
    expect(api(400, message)).toBe(ERROR_MESSAGES.invalid);
    expect(friendly({ status: 400, message }, 'Could not save.')).toBe('Could not save.');
  });

  it('uses the first readable reason of a list', () => {
    expect(api(400, ['productId must be a valid UUID v4', 'name is required'])).toBe('Name is required');
  });

  it('uses the fallback for bugs, empty errors and gateway codes', () => {
    for (const err of [new TypeError('x.map is not a function'), new SyntaxError('Unexpected token <'), undefined, null, {}, 'payment_failed']) {
      expect(friendly(err, 'Could not save.')).toBe('Could not save.');
    }
    expect(friendly(undefined)).toBe(ERROR_MESSAGES.server);
  });

  it('prefers what the page says failed over the general 400 message', () => {
    expect(friendly(createApiError(400, 'orderId must be a valid UUID v4'), 'Could not save.')).toBe('Could not save.');
  });

  it('keeps messages written in this app', () => {
    const message = 'Location request timed out. Please enter address manually.';
    expect(friendly(new Error(message))).toBe(message);
  });

  it('does not change its own messages', () => {
    for (const message of Object.values(ERROR_MESSAGES)) expect(friendly(new Error(message), 'other')).toBe(message);
    for (const [status, message] of [[401, 'Wrong or expired OTP'], [401, 'Wrong password'], [401, 'Google x'], [500, 'x'], [400, 'name is required']] as const) {
      const error = createApiError(status, message);
      expect(friendly(error, 'other')).toBe(error.message);
      expect(error).toMatchObject({ status, detail: message });
    }
  });
});

describe('cleanErrorText', () => {
  it('returns null when there is nothing to show', () => {
    expect(cleanErrorText('Ekart API error [500] on /shipments')).toBeNull();
    expect(cleanErrorText({ a: 1 })).toBeNull();
  });
});
