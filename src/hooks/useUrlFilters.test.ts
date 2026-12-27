import { describe, expect, it } from 'vitest';
import { toPageNumber } from './useUrlFilters';

describe('toPageNumber', () => {
  it.each([['3', 3], ['1', 1], ['2.9', 2], ['0', 1], ['-4', 1], ['abc', 1], ['', 1]])('reads %j as page %i', (value, page) => {
    expect(toPageNumber(value)).toBe(page);
  });
});
