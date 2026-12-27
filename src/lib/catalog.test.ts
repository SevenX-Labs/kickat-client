import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mapBackendProductToCard } from '@/types/product';
import { publicKeys } from './queryKeys';

const STORAGE_KEY = 'kickat_catalog';
const HOUR = 60 * 60 * 1000;
const entry = { id: 'p1', name: 'Collar', price: 500, categoryId: 'c1' };

let stored: Map<string, string>;
let connection: { saveData?: boolean; effectiveType?: string };
const answer = vi.fn();
// Fresh each time, as the module reads the saved copy only once
const load = async () => (vi.resetModules(), import('./catalog'));
const saveCopy = (changes = {}) =>
  stored.set(STORAGE_KEY, JSON.stringify({ format: 1, savedAt: Date.now(), version: 'v1', products: [entry], ...changes }));

beforeEach(() => {
  stored = new Map();
  connection = {};
  vi.stubGlobal('window', {});
  vi.stubGlobal('navigator', { connection });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
  answer.mockReset().mockResolvedValue({ ok: true, json: async () => ({ version: 'v2', products: [{ ...entry, price: 450 }] }) });
  vi.stubGlobal('fetch', answer);
});
afterEach(() => vi.unstubAllGlobals());

describe('saved catalogue', () => {
  it('is used at once on the next visit, and then refreshed', async () => {
    saveCopy({ savedAt: Date.now() - 23 * HOUR });
    const { getCatalog, loadCatalog } = await load();
    const client = new QueryClient();
    expect(getCatalog(client)?.[0].price).toBe(500);
    await loadCatalog(client);
    expect(getCatalog(client)?.[0].price).toBe(450);
    expect(JSON.parse(stored.get(STORAGE_KEY)!)).toMatchObject({ format: 1, version: 'v2' });
  });

  it.each([
    ['older than 24 hours', () => saveCopy({ savedAt: Date.now() - 25 * HOUR })],
    ['from an older website version', () => saveCopy({ format: 0 })],
    ['damaged', () => stored.set(STORAGE_KEY, '{oops')],
  ])('is not used if it is %s', async (_, arrange) => {
    arrange();
    const { getCatalog } = await load();
    expect(getCatalog(new QueryClient())).toBeUndefined();
  });

  it('works without storage', async () => {
    const blocked = () => { throw new Error('blocked'); };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
    const { getCatalog, loadCatalog } = await load();
    const client = new QueryClient();
    await loadCatalog(client);
    expect(getCatalog(client)).toHaveLength(1);
  });

  it('never keeps VIP prices', async () => {
    answer.mockResolvedValue({ ok: true, json: async () => ({ version: 'v', products: [{ ...entry, vipPrice: 1, variant: { id: 'v1', vipPrice: 2 } }] }) });
    const { loadCatalog } = await load();
    const client = new QueryClient();
    await loadCatalog(client);
    expect(stored.get(STORAGE_KEY) + JSON.stringify(client.getQueryData(publicKeys.catalog))).not.toContain('vipPrice');
    expect(answer.mock.calls[0][1]).toMatchObject({ credentials: 'omit' });
  });
});

describe('loadCatalog', () => {
  it.each([{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }])('does not load with %j', async (slow) => {
    Object.assign(connection, slow);
    const { loadCatalog } = await load();
    await loadCatalog(new QueryClient());
    expect(answer).not.toHaveBeenCalled();
  });

  it('keeps the old list if the API is down', async () => {
    saveCopy({ savedAt: Date.now() - HOUR });
    answer.mockRejectedValue(new Error('down'));
    const { getCatalog, loadCatalog } = await load();
    const client = new QueryClient();
    await loadCatalog(client);
    expect(getCatalog(client)).toHaveLength(1);
  });
});

describe('toBackendProducts', () => {
  it('does not offer the one known variant as the only choice', async () => {
    const { toBackendProducts } = await load();
    const variant = { id: 'v2', price: 600, discountPrice: 450, stock: 3, imageUrl: 'b.jpg' };
    const [many] = toBackendProducts([{ ...entry, type: 'VARIABLE', variantCount: 2, variant }], []).map(mapBackendProductToCard);
    expect(many).toMatchObject({ price: 450, originalPrice: 600, image: 'b.jpg', stock: 3, defaultVariantId: 'v2' });
    expect(many.variantId).toBeUndefined();
    const [one] = toBackendProducts([{ ...entry, type: 'VARIABLE', variantCount: 1, variant }], []).map(mapBackendProductToCard);
    expect(one.variantId).toBe('v2');
    // Missing, not null: a VIP then gets a placeholder and not the normal price
    expect(many.vipPrice).toBeUndefined();
  });
});
