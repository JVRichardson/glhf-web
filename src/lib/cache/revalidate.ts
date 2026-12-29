import { revalidateTag } from 'next/cache';

/**
 * Invalidates Next.js Cache Components entries using the Next.js 16 two-argument
 * stale-while-revalidate signature.
 */
export function revalidateCatalogueTags(tags: string[]): void {
  const uniqueTags = new Set(tags);
  for (const tag of uniqueTags) {
    revalidateTag(tag, 'max');
  }
}
