import { Category } from '@/types/category';

/**
 * Storefront names for catalog categories, keyed by slug.
 * Anything not listed (e.g. a category newly added in admin) shows its catalog name.
 */
const DISPLAY_NAMES: Record<string, string> = {
  dog: 'Dogs',
  'dog-comb-brush-gloves': 'Dog Combs & Brushes',
  'dog-shampoo': 'Dog Shampoos',
  'dry-bath': 'Dog Dry Bath',
  'dog-chew': 'Dog Chews',
  'dog-collar': 'Dog Collars',
  'dog-treat': 'Dog Treats',
  'dog-harness': 'Dog Harnesses',
  'dog-leash': 'Dog Leashes',
  'dog-toy': 'Dog Toys',

  cat: 'Cats',
  'comb-brush-gloves': 'Cat Combs & Brushes',
  'cat-shampoo': 'Cat Shampoos',
  'cat-dry-bath': 'Cat Dry Bath',
  'cat-treat': 'Cat Treats',
  'cat-food': 'Cat Food',
  'cat-collar': 'Cat Collars',
  'cat-harness': 'Cat Harnesses',
  'cat-toy': 'Cat Toys',

  birds: 'Birds',
  'bird-food': 'Bird Food',
  'bird-water-feeder': 'Water Feeders',
  'bird-seed-feeder': 'Seed Feeders',

  aquarium: 'Aquarium',
  'aquarium-substrate': 'Substrate',
  'aquarium-heater': 'Heaters',
  'aquarium-filter-cartridge': 'Filter Cartridges',
  'aquarium-bio-media-filter': 'Bio Filter Media',
  'aquarium-filter': 'Filters',
  'aquarium-powerhead-filter': 'Powerhead Filters',
  'aquarium-air-pump': 'Air Pumps',
  'aquarium-light': 'Aquarium Lights',
  'aquarium-tools': 'Aquarium Tools',
  'aquarium-liquid-medicine': 'Fish Medicine',
};

export function getCategoryDisplayName(category: Pick<Category, 'slug' | 'name'>): string {
  return DISPLAY_NAMES[category.slug] ?? category.name;
}

/** Main categories with bundled photos: used if the catalog or a remote photo fails to load. */
export const MAIN_CATEGORY_FALLBACKS = [
  { slug: 'dog', name: 'Dogs', image: '/category-images/dog.png' },
  { slug: 'cat', name: 'Cats', image: '/category-images/cat.png' },
  { slug: 'birds', name: 'Birds', image: '/category-images/bird.png' },
  { slug: 'aquarium', name: 'Aquarium', image: '/category-images/fish.png' },
];
