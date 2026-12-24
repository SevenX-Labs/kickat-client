import { describe, expect, it } from 'vitest';
import { safeRedirect } from './safeRedirect';

describe('safeRedirect', () => {
  it('keeps same-site paths with query and hash', () => {
    expect(safeRedirect('/checkout?step=2#pay', '/')).toBe('/checkout?step=2#pay');
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    'javascript:alert(1)',
    'account',
    '',
    null,
  ])('falls back for %j', (target) => {
    expect(safeRedirect(target, '/account')).toBe('/account');
  });
});
