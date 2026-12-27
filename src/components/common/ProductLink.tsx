"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';

type ProductLinkProps = Omit<ComponentProps<typeof Link>, 'href' | 'prefetch'> & { href: string };

/**
 * A link to a product page that starts loading it as soon as the customer points at it. Loading
 * every visible product in advance, as Link does by default, would cost far too much data.
 */
export function ProductLink({ href, ...props }: ProductLinkProps) {
  const router = useRouter();
  const warmUp = () => router.prefetch(href);

  return <Link {...props} href={href} prefetch={false} onMouseEnter={warmUp} onTouchStart={warmUp} onFocus={warmUp} />;
}
