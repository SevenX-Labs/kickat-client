import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { after, type NextRequest } from 'next/server';

/**
 * Called by the API after an admin save or a stock change. Marks the affected pages as old and
 * then opens them once, so they are made again right away. Visitors get the last good page
 * until the new one is ready, also when the API cannot be reached.
 */

const MAX_TAGS = 1_000;
const MAX_TAG_LENGTH = 256;
/** The rest is made again at its next visit */
const MAX_PAGES_TO_OPEN = 100;
const OPEN_AT_ONCE = 2;

export const maxDuration = 60;

function isAllowed(request: NextRequest): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return false;
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(request.headers.get('authorization') ?? ''), hash(`Bearer ${secret}`));
}

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export async function POST(request: NextRequest) {
  if (!isAllowed(request)) return Response.json({ success: false }, { status: 401 });

  const body = await request.json().catch(() => null);
  const tags = body?.tags;
  const paths = body?.paths ?? [];
  if (!isStringList(tags) || !isStringList(paths) || tags.length > MAX_TAGS) {
    return Response.json({ success: false, message: 'Send lists of tags and paths' }, { status: 400 });
  }

  for (const tag of tags) {
    if (tag.length <= MAX_TAG_LENGTH) revalidateTag(tag, 'max');
  }

  const { origin } = request.nextUrl;
  // Only pages of this website
  const pages = paths.filter((path) => /^\/(?!\/)/.test(path)).slice(0, MAX_PAGES_TO_OPEN);
  after(async () => {
    const open = async () => {
      for (let path = pages.shift(); path !== undefined; path = pages.shift()) {
        await fetch(new URL(path, origin), { cache: 'no-store' })
          .then((res) => res.arrayBuffer())
          .catch(() => {});
      }
    };
    await Promise.all(Array.from({ length: OPEN_AT_ONCE }, open));
  });

  return Response.json({ success: true, tags: tags.length, pages: pages.length });
}
