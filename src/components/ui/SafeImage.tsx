"use client";

import React, { useState, useEffect } from 'react';
import Image, { ImageProps } from 'next/image';

// Neutral KickAt placeholder — never swaps a missing/broken photo for a different product.
export const NEUTRAL_PRODUCT_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">' +
      '<rect width="400" height="400" fill="#F7F3EC"/>' +
      '<g fill="#C8BEB0" transform="translate(200 192)">' +
        '<ellipse cx="-42" cy="-34" rx="15" ry="20" transform="rotate(-18 -42 -34)"/>' +
        '<ellipse cx="-14" cy="-54" rx="14" ry="20" transform="rotate(-6 -14 -54)"/>' +
        '<ellipse cx="14" cy="-54" rx="14" ry="20" transform="rotate(6 14 -54)"/>' +
        '<ellipse cx="42" cy="-34" rx="15" ry="20" transform="rotate(18 42 -34)"/>' +
        '<path d="M-38 14c0-24 18-38 38-38s38 14 38 38c0 18-13 29-26 29-6 0-9-3-12-3s-6 3-12 3c-13 0-26-11-26-29z"/>' +
      '</g>' +
    '</svg>',
  );

const NEXT_OPTIMIZED_HOST_SUFFIXES = ['.supabase.co', '.kickat.in'];

function shouldBypassNextOptimizer(url: string): boolean {
  if (
    url.startsWith('data:') ||
    url.startsWith('blob:') ||
    (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('/'))
  ) {
    return true;
  }
  if (url.startsWith('/')) return false;
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return !NEXT_OPTIMIZED_HOST_SUFFIXES.some(
      (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
    );
  } catch {
    return true;
  }
}

// Shown until the picture loads
const LIGHT_PLACEHOLDER = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="%23F7F3EC"/></svg>';

export function getProductFallbackImage(
  _name?: string | null,
  _category?: string | null,
  _petSpecies?: string | null,
): string {
  return NEUTRAL_PRODUCT_PLACEHOLDER;
}

export interface SafeImageProps extends Omit<ImageProps, 'src'> {
  src?: string | null;
  fallbackSrc?: string;
  productName?: string | null;
  categoryName?: string | null;
  petSpecies?: string | null;
}

export function SafeImage({
  src,
  fallbackSrc,
  productName: _productName,
  categoryName: _categoryName,
  petSpecies: _petSpecies,
  alt = 'Product Image',
  unoptimized,
  ...props
}: SafeImageProps) {
  const placeholder = fallbackSrc || NEUTRAL_PRODUCT_PLACEHOLDER;

  const getValidInitialSrc = (url?: string | null) => {
    if (!url || typeof url !== 'string' || url.trim() === '') {
      return placeholder;
    }
    return url.trim();
  };

  const [currentSrc, setCurrentSrc] = useState<string>(() => getValidInitialSrc(src));
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    const valid = getValidInitialSrc(src);
    setCurrentSrc(valid);
    setFailed(false);
  }, [src, placeholder]);

  const handleError = () => {
    if (!failed) {
      setFailed(true);
      setCurrentSrc(placeholder);
    } else if (currentSrc !== NEUTRAL_PRODUCT_PLACEHOLDER) {
      setCurrentSrc(NEUTRAL_PRODUCT_PLACEHOLDER);
    }
  };

  const isUnoptimized = Boolean(unoptimized) || shouldBypassNextOptimizer(currentSrc);

  return (
    <Image
      placeholder={LIGHT_PLACEHOLDER}
      {...props}
      src={currentSrc}
      alt={alt}
      onError={handleError}
      unoptimized={isUnoptimized}
    />
  );
}

export default SafeImage;
