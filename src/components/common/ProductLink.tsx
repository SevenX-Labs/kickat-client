"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';

type ProductLinkProps = Omit<ComponentProps<typeof Link>, 'href' | 'prefetch'> & { href: string };

/** A link to a product page that starts loading it as soon as the customer points at it. */
export function ProductLink({ href, ...props }: ProductLinkProps) {
  const router = useRouter();
  const warmUp = () => router.prefetch(href);

  return <Link {...props} href={href} onMouseEnter={warmUp} onTouchStart={warmUp} onFocus={warmUp} />;
}
