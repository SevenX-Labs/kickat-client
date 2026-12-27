import { getImageProps } from 'next/image';

/** The `sizes` of pictures that are also loaded in advance; both must ask for the same file */
export const GRID_CARD_SIZES = '(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 25vw';
export const GALLERY_SIZES = '(max-width: 768px) 100vw, 550px';

/** Cards that can be in the first row on a laptop. They load early, all others when scrolled to. */
export const FIRST_ROW = 4;

/** Loads a picture in the size that this device will ask for. */
export function preloadImage(src: string, sizes: string): void {
  const { props } = getImageProps({ src, sizes, alt: '', fill: true });
  const image = new Image();
  image.sizes = props.sizes ?? '';
  image.srcset = props.srcSet ?? '';
  if (!props.srcSet) image.src = props.src;
}
