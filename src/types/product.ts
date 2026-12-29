export interface BackendCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
}

export interface BackendProductVariant {
  id: string;
  productId: string;
  name: string;
  sku?: string | null;
  price: number;
  discountPrice?: number | null;
  vipPrice?: number | null;
  originalPrice?: number | null;
  stock: number;
  shippingWeightKg?: number | null;
  shippingLengthCm?: number | null;
  shippingBreadthCm?: number | null;
  shippingHeightCm?: number | null;
  attributes?: Record<string, any> | null;
  imageUrl?: string | null;
  images?: string[];
  isDefault?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BackendProductMedia {
  id: string;
  productId: string;
  type: 'IMAGE' | 'VIDEO';
  url: string;
  thumbnailUrl?: string | null;
  order: number;
  createdAt?: string;
}

export interface BackendProduct {
  id: string;
  name: string;
  slug: string;
  descriptionTitle?: string | null;
  description?: string | null;
  materials?: string | null;
  price: number;
  discountPrice?: number | null;
  vipPrice?: number | null;
  stock: number;
  rating: number;
  reviewsCount: number;
  brand?: string | null;
  petSpecies?: 'DOG' | 'CAT' | 'BIRD' | 'FISH' | 'RABBIT' | 'OTHER' | null;
  dietaryPreference?: 'VEG' | 'NON_VEG' | null;
  categoryId: string;
  isPublished: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isTrending: boolean;
  /** Missing in lists such as the catalogue, which do not send it */
  isReturnable?: boolean;
  type: 'SIMPLE' | 'VARIABLE';
  sku?: string | null;
  shippingWeightKg?: number | null;
  shippingLengthCm?: number | null;
  shippingBreadthCm?: number | null;
  shippingHeightCm?: number | null;
  highlights?: string[] | Record<string, any> | null;
  ingredients?: any;
  feedingGuide?: any;
  careInstructions?: string[];
  sizeGuide?: any;
  attributes?: Record<string, any> | null;
  faqs?: Array<{ question: string; answer: string }> | string | null;
  imageUrl?: string | null;
  images?: string[];
  createdAt?: string;
  updatedAt?: string;
  category?: BackendCategory;
  variants?: BackendProductVariant[];
  /** Only from the catalogue, where `variants` has just the one for the card */
  variantCount?: number;
  media?: BackendProductMedia[];
}

export interface ProductsQuery {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  brand?: string;
  priceMin?: number;
  priceMax?: number;
  inStock?: boolean;
  petSpecies?: 'dog' | 'cat' | 'bird' | 'fish' | 'rabbit' | 'other' | string;
  diet?: 'veg' | 'non_veg' | string;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'popularity' | 'rating' | string;
  rating?: number;
}

export interface PaginatedProductsResponse {
  success: boolean;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  products: BackendProduct[];
}

export interface SingleProductResponse {
  success: boolean;
  product: BackendProduct;
}

export interface ProductVariantsResponse {
  success: boolean;
  productId: string;
  variants: BackendProductVariant[];
}

export interface ProductMediaResponse {
  success: boolean;
  productId: string;
  media: BackendProductMedia[];
}

export interface ProductImagesResponse {
  success: boolean;
  productId: string;
  mainImage: string;
  galleryImages: string[];
  mediaImages: BackendProductMedia[];
}

export interface ProductVideosResponse {
  success: boolean;
  productId: string;
  videos: BackendProductMedia[];
}

export interface RelatedProductsResponse {
  success: boolean;
  productId: string;
  relatedProducts: BackendProduct[];
}

function extractHighlights(p: BackendProduct): string[] {
  let tags: string[] = [];
  if (Array.isArray(p.highlights)) {
    tags = p.highlights.map((item: any) => {
      if (typeof item === 'string') return item.trim();
      if (typeof item === 'object' && item !== null) {
        return (item.title || item.text || item.value || item.name || Object.values(item)[0] || '');
      }
      return String(item || '');
    }).filter((s) => s && s !== '[object Object]');
  } else if (typeof p.highlights === 'object' && p.highlights !== null) {
    tags = Object.values(p.highlights).map((item: any) => {
      if (typeof item === 'string') return item.trim();
      if (typeof item === 'object' && item !== null) {
        return (item.title || item.text || item.value || item.name || Object.values(item)[0] || '');
      }
      return String(item || '');
    }).filter((s) => s && s !== '[object Object]');
  }
  return tags;
}

export interface ProductCardData {
  id: string;
  name: string;
  baseName: string;
  price: number;
  originalPrice?: number;
  /** Null: no VIP price. Missing: not known, because these are a guest's prices */
  vipPrice?: number | null;
  rating: number;
  reviewsCount: number;
  image: string;
  mainCategory: string;
  subCategory: string;
  brand: string;
  badge?: string;
  tags: string[];
  description: string;
  slug?: string;
  stock: number;
  type: 'SIMPLE' | 'VARIABLE';
  isTopRated: boolean;
  variantId?: string;
  selectedVariantId?: string;
  variantName?: string;
  /** Variant whose price/image represents the product when it has several variants */
  defaultVariantId?: string;
  variants?: BackendProductVariant[];
}

export function resolveClientProductPricing(
  item: {
    price: number;
    discountPrice?: number | null;
    originalPrice?: number | null;
    vipPrice?: number | null;
  },
  isVip: boolean,
) {
  const mrp = item.originalPrice && item.originalPrice > item.price
    ? item.originalPrice
    : item.price;
  const sellingPrice =
    item.discountPrice !== null &&
    item.discountPrice !== undefined &&
    item.discountPrice > 0
      ? item.discountPrice
      : item.price;

  if (isVip && item.vipPrice !== null && item.vipPrice !== undefined && item.vipPrice > 0) {
    return {
      effectivePrice: item.vipPrice,
      originalPrice: mrp > item.vipPrice ? mrp : sellingPrice > item.vipPrice ? sellingPrice : undefined,
      sellingPrice,
      isVipActive: true,
    };
  }

  return {
    effectivePrice: sellingPrice,
    originalPrice: mrp > sellingPrice ? mrp : undefined,
    sellingPrice,
    isVipActive: false,
  };
}

/**
 * Maps a product to a single listing card. Variants are never listed separately;
 * the customer picks one on the product detail page.
 */
export function mapBackendProductToCard(p: BackendProduct): ProductCardData {
  const variants = p.type === 'VARIABLE' && Array.isArray(p.variants)
    ? p.variants.filter((v) => v && v.id)
    : [];

  // The card shows the default variant's price and image, preferring one that can be bought
  const displayVariant =
    variants.find((v) => v.isDefault && v.stock > 0) ||
    variants.find((v) => v.stock > 0) ||
    variants.find((v) => v.isDefault) ||
    variants[0];
  // With a single variant there is nothing to choose, so the card can act on it directly
  const onlyVariantId = (p.variantCount ?? variants.length) === 1 ? variants[0]?.id : undefined;

  const priced = displayVariant || p;
  const hasDiscount = Boolean(priced.discountPrice && priced.discountPrice > 0);
  const reviewsCount = p.reviewsCount || 0;
  // Products start with a default rating of 4.5, which is not a customer's opinion
  const rating = reviewsCount === 0 ? 0 : p.rating ?? 0;

  return {
    id: p.id,
    variantId: onlyVariantId,
    selectedVariantId: onlyVariantId,
    defaultVariantId: displayVariant?.id,
    name: p.name,
    baseName: p.name,
    price: hasDiscount ? (priced.discountPrice as number) : priced.price,
    originalPrice: hasDiscount ? priced.price : undefined,
    vipPrice: priced.vipPrice,
    rating,
    reviewsCount,
    image:
      displayVariant?.imageUrl ||
      displayVariant?.images?.[0] ||
      p.imageUrl ||
      p.images?.[0] ||
      '/hero-products/dog_food.png',
    mainCategory: p.category?.name || p.category?.slug || 'Pet Care',
    subCategory: p.petSpecies ? `${p.petSpecies.toLowerCase()} essentials` : 'Essentials',
    brand: p.brand || 'KickAt',
    badge: p.isBestSeller ? 'Best Seller' : p.isTrending ? 'Trending' : undefined,
    tags: extractHighlights(p),
    description: p.description || p.descriptionTitle || '',
    slug: p.slug,
    stock: displayVariant ? displayVariant.stock : p.stock,
    type: p.type,
    isTopRated: rating >= 4.7,
    variants: p.variants,
  };
}

export function mapBackendProductListToCards(products: BackendProduct[]): ProductCardData[] {
  if (!Array.isArray(products)) return [];

  const seenProductIds = new Set<string>();
  return products
    .filter((p) => {
      if (!p || !p.id || seenProductIds.has(p.id)) return false;
      seenProductIds.add(p.id);
      return true;
    })
    .map(mapBackendProductToCard);
}

export function transformBackendProduct(bp: BackendProduct) {
  const effectivePrice = bp.discountPrice && bp.discountPrice > 0 ? bp.discountPrice : bp.price;
  const originalPrice = bp.discountPrice && bp.discountPrice > 0 ? bp.price : undefined;

  let allImages: string[] = [];
  if (bp.media && bp.media.length > 0) {
    allImages = bp.media.filter((m) => m.type === 'IMAGE').map((m) => m.url);
  }
  if (allImages.length === 0 && Array.isArray(bp.images) && bp.images.length > 0) {
    allImages = bp.images;
  }
  if (allImages.length === 0 && bp.imageUrl) {
    allImages = [bp.imageUrl];
  }
  if (allImages.length === 0) {
    allImages = ['/hero-products/dog_food.png'];
  }

  return {
    id: bp.id,
    name: bp.name,
    slug: bp.slug,
    type: (bp.type || 'SIMPLE') as 'SIMPLE' | 'VARIABLE',
    price: effectivePrice,
    originalPrice,
    discountPrice: bp.discountPrice,
    vipPrice: bp.vipPrice,
    stock: bp.stock,
    isReturnable: bp.isReturnable,
    badge: bp.isBestSeller ? 'Best Seller' : bp.isTrending ? 'Trending' : undefined,
    rating: (bp.reviewsCount && bp.reviewsCount > 0) ? (bp.rating ?? 0) : 0,
    reviewsCount: bp.reviewsCount || 0,
    image: bp.imageUrl || allImages[0],
    images: allImages,
    categorySlug: bp.category?.slug || undefined,
    category: bp.category || undefined,
    mainCategory: bp.category?.name || bp.category?.slug || 'Pet Care',
    subCategory: bp.petSpecies ? `${bp.petSpecies.toLowerCase()} essentials` : 'Essentials',
    brand: bp.brand || 'KickAt',
    petSpecies: bp.petSpecies || undefined,
    dietaryPreference: bp.dietaryPreference || undefined,
    materials: bp.materials || undefined,
    descriptionTitle: bp.descriptionTitle || undefined,
    description: bp.description || bp.descriptionTitle || '',
    attributes: bp.attributes || undefined,
    highlights: bp.highlights || undefined,
    shippingWeightKg: bp.shippingWeightKg,
    shippingLengthCm: bp.shippingLengthCm,
    shippingBreadthCm: bp.shippingBreadthCm,
    shippingHeightCm: bp.shippingHeightCm,
    ingredients: bp.ingredients || undefined,
    feedingGuide: bp.feedingGuide || undefined,
    careInstructions: bp.careInstructions || undefined,
    sizeGuide: bp.sizeGuide || undefined,
    faqs: Array.isArray(bp.faqs) ? bp.faqs : typeof bp.faqs === "string" ? JSON.parse(bp.faqs) : undefined,
    variants: (bp.variants || []).map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      price: v.discountPrice && v.discountPrice > 0 ? v.discountPrice : v.price,
      discountPrice: v.discountPrice,
      vipPrice: v.vipPrice,
      originalPrice: v.discountPrice && v.discountPrice > 0 ? v.price : undefined,
      stock: v.stock,
      attributes: v.attributes,
      shippingWeightKg: v.shippingWeightKg,
      shippingLengthCm: v.shippingLengthCm,
      shippingBreadthCm: v.shippingBreadthCm,
      shippingHeightCm: v.shippingHeightCm,
      imageUrl: v.imageUrl,
      images: v.images && v.images.length > 0 ? v.images : v.imageUrl ? [v.imageUrl] : [],
      isDefault: v.isDefault,
    })),
    media: bp.media || [],
  };
}
