'use client';

import React, { useState, useCallback, useMemo, useRef, memo } from 'react';
import { wishlistService } from '@/services/wishlistService';
import { useAuth } from '@/context/AuthContext';
import Image from 'next/image';
import SafeImage from '@/components/ui/SafeImage';
import { ProductLink } from '@/components/common/ProductLink';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { Heart, Star, ShoppingCart, Trash2, Check, Truck, SlidersHorizontal, Crown } from 'lucide-react';
import { BackendProductVariant, resolveClientProductPricing } from '@/types/product';
import { FIRST_ROW, GRID_CARD_SIZES } from '@/lib/imageSizes';
import styles from './ProductCard.module.css';

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  vipPrice?: number | null;
  rating: number;
  reviewsCount?: number;
  image: string;
  mainCategory?: string;
  subCategory?: string;
  brand?: string;
  badge?: string;
  tags?: string[];
  description?: string;
  color?: string;
  colors?: string[];
  variantId?: string;
  selectedVariantId?: string;
  variantName?: string;
  defaultVariantId?: string;
  isWishlisted?: boolean;
  stock?: number;
  type?: 'SIMPLE' | 'VARIABLE';
  slug?: string;
  variants?: BackendProductVariant[];
}

interface ProductCardProps {
  product: Product;
  onRemoveFromWishlist?: (id: string, variantId?: string) => void;
  /** 'list' is the wide row with actions; 'grid' is a minimal image-first tile */
  layout?: 'list' | 'grid';
  /** Place in the list. The pictures of the first row load early */
  index?: number;
}

function ProductCardComponent({ product, onRemoveFromWishlist, layout = 'list', index }: ProductCardProps) {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const isVip = Boolean(user?.isVip);
  const { isWishlisted: checkIsWishlisted, toggleWishlist } = useWishlist();
  const [selectedSwatch, setSelectedSwatch] = useState(0);
  const [isAdded, setIsAdded] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  // Set only when the card stands for one exact variant (e.g. a wishlist entry)
  const specificVariantId = product.variantId || product.selectedVariantId;
  const isVariable = product.type === 'VARIABLE' || (Array.isArray(product.variants) && product.variants.length > 0);
  // Several variants: the customer chooses on the product detail page
  const needsVariantSelection = isVariable && !specificVariantId;
  const linkVariantId = specificVariantId || product.defaultVariantId;

  // The heart is on if any variant is wishlisted, and toggles that same variant
  const wishlistVariantId = specificVariantId
    || product.variants?.find((v) => checkIsWishlisted(product.id, v.id))?.id
    || product.defaultVariantId;
  const isWishlisted = checkIsWishlisted(product.id, wishlistVariantId);

  const rating = product.rating ?? 0;
  const reviewsCount = product.reviewsCount ?? 0;

  const pricing = resolveClientProductPricing(
    {
      price: product.price,
      originalPrice: product.originalPrice,
      vipPrice: product.vipPrice,
    },
    isVip,
  );

  const currentPrice = pricing.effectivePrice;
  const currentOriginalPrice = pricing.originalPrice;
  const isVipPriceApplied = pricing.isVipActive;
  const isPriceWaiting = isVip && product.vipPrice === undefined;

  const isOutOfStock = (product.stock ?? 1) <= 0;

  const activeImage = product.image || '/hero-products/dog_food.png';
  const imageLoading =
    index !== undefined && index < FIRST_ROW
      ? ({ loading: 'eager', fetchPriority: index < FIRST_ROW / 2 ? 'high' : 'auto' } as const)
      : {};

  // Only show color swatches if genuine color options exist on the product
  const availableColors = Array.isArray(product.colors) && product.colors.length > 0
    ? product.colors
    : product.color
    ? [product.color]
    : [];

  const discountPercent = useMemo(() => {
    return currentOriginalPrice && currentOriginalPrice > currentPrice 
      ? Math.round(((currentOriginalPrice - currentPrice) / currentOriginalPrice) * 100)
      : product.badge === 'Sale' ? 15 : null;
  }, [currentOriginalPrice, currentPrice, product.badge]);

  const handleWishlistClick = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onRemoveFromWishlist) {
      onRemoveFromWishlist(product.id, wishlistVariantId);
      return;
    }

    if (!isAuthenticated) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/shop';
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    await toggleWishlist(product, wishlistVariantId);
  }, [onRemoveFromWishlist, product, wishlistVariantId, isAuthenticated, router, toggleWishlist]);

    const { addToCart } = useCart();
  const isAddingRef = useRef(false);

  const productHref = linkVariantId
    ? `/product/${product.id}?variant=${linkVariantId}`
    : `/product/${product.id}`;

  const handleAddToCart = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    if (isAdded) {
      router.push('/cart');
      return;
    }

    if (needsVariantSelection) {
      router.push(productHref);
      return;
    }

    if (isAddingRef.current || isAdding) return;
    isAddingRef.current = true;
    setIsAdding(true);

    try {
      await addToCart(product.id, specificVariantId, 1, isPriceWaiting ? undefined : currentPrice);
      setIsAdded(true);

      const startElem = e.currentTarget as HTMLElement;
      const bottomNavCart = document.getElementById('bottom-nav-cart-btn');
      const topNavbarCart = document.getElementById('navbar-cart-btn');
      const cartBtn = (bottomNavCart && window.getComputedStyle(bottomNavCart).display !== 'none' && bottomNavCart.offsetWidth > 0)
        ? bottomNavCart
        : topNavbarCart;

      if (cartBtn) {
        const startRect = startElem.getBoundingClientRect();
        const endRect = cartBtn.getBoundingClientRect();

        const flyingImg = document.createElement('img');
        flyingImg.src = activeImage;
        flyingImg.alt = 'Flying product preview';

        const width = 56;
        const height = 56;
        const startX = startRect.left + startRect.width / 2 - width / 2;
        const startY = startRect.top + startRect.height / 2 - height / 2;
        const endX = endRect.left + endRect.width / 2 - 20;
        const endY = endRect.top + endRect.height / 2 - 20;

        Object.assign(flyingImg.style, {
          position: 'fixed',
          top: `${startY}px`,
          left: `${startX}px`,
          width: `${width}px`,
          height: `${height}px`,
          objectFit: 'cover',
          borderRadius: '14px',
          boxShadow: '0 10px 25px rgba(249, 146, 5, 0.45), 0 4px 12px rgba(0, 0, 0, 0.2)',
          border: '2px solid #ffffff',
          zIndex: '99999',
          pointerEvents: 'none',
          backgroundColor: '#ffffff',
        });

        document.body.appendChild(flyingImg);

        const deltaX = endX - startX;
        const deltaY = endY - startY;

        const animation = flyingImg.animate(
          [
            { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
            { offset: 0.45, transform: `translate3d(${deltaX * 0.45}px, ${deltaY * 0.45 - 140}px, 0) scale(0.72) rotate(-12deg)`, opacity: 0.95 },
            { transform: `translate3d(${deltaX}px, ${deltaY}px, 0) scale(0.12) rotate(-30deg)`, opacity: 0.1 },
          ],
          {
            duration: 1800,
            easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
            fill: 'forwards',
          }
        );

        animation.onfinish = () => {
          flyingImg.remove();
          window.dispatchEvent(new CustomEvent('cart-item-added'));
        };
      } else {
        window.dispatchEvent(new CustomEvent('cart-item-added'));
      }
    } catch (err) {
      console.warn("Add to cart error:", err);
    } finally {
      setIsAdding(false);
      isAddingRef.current = false;
    }
  }, [isAdded, isAdding, isOutOfStock, needsVariantSelection, productHref, product.id, specificVariantId, activeImage, router, addToCart, isPriceWaiting, currentPrice]);

  const handleCardClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('a') ||
      target.closest('button') ||
      target.closest('input') ||
      target.closest('select') ||
      target.closest(`.${styles.cardWishlistBtn}`) ||
      target.closest(`.${styles.cardRemoveBtn}`) ||
      target.closest(`.${styles.addToCartBtn}`) ||
      target.closest(`.${styles.desktopWishlistBtn}`) ||
      target.closest(`.${styles.swatchDot}`)
    ) {
      return;
    }
    router.push(productHref);
  };

  if (layout === 'grid') {
    return (
      <div className={styles.gridCard} onClick={handleCardClick}>
        <button
          type="button"
          className={styles.gridWishlistBtn}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          onClick={handleWishlistClick}
        >
          <Heart size={20} strokeWidth={0} fill={isWishlisted ? '#F99205' : '#C9C9C9'} />
        </button>

        <ProductLink href={productHref} className={styles.gridLink}>
          <div className={`${styles.gridImage} ${isOutOfStock ? styles.gridImageSoldOut : ''}`}>
            <SafeImage
              src={activeImage}
              productName={product.name}
              categoryName={product.mainCategory}
              alt={product.name}
              fill
              sizes={GRID_CARD_SIZES}
              {...imageLoading}
              style={{ objectFit: 'contain' }}
            />
          </div>

          <h3 className={styles.gridTitle}>{product.name}</h3>

          {reviewsCount > 0 && rating > 0 && (
            <div className={styles.gridRating}>
              <span className={styles.gridRatingPill}>
                {rating.toFixed(1)} <Star size={10} fill="#ffffff" strokeWidth={0} />
              </span>
              <span className={styles.gridReviews}>({reviewsCount.toLocaleString('en-IN')})</span>
            </div>
          )}

          <div className={styles.gridPriceRow} data-price-wait={isPriceWaiting || undefined}>
            <span className={styles.gridPrice} data-price="main">₹{currentPrice.toLocaleString('en-IN')}</span>
            {currentOriginalPrice && (
              <span className={styles.gridOriginalPrice} data-price="">₹{currentOriginalPrice.toLocaleString('en-IN')}</span>
            )}
            {discountPercent ? <span className={styles.gridDiscount} data-price="">{discountPercent}% off</span> : null}
            {isVipPriceApplied && <span className={styles.gridVip}>VIP price</span>}
          </div>

          {isOutOfStock && <span className={styles.gridSoldOut}>Out of stock</span>}
        </ProductLink>
      </div>
    );
  }

  return (
    <div className={styles.productCard} onClick={handleCardClick}>
      {/* Product Image Area */}
      <div className={styles.cardImageArea}>
        {product.badge && product.badge !== 'Best Seller' && product.badge !== 'Popular' && (
          <span className={styles.cardBadge}>
            {product.badge === 'New' || product.badge === 'New Arrival'
              ? 'NEW'
              : product.badge === 'Sale'
              ? 'SALE'
              : product.badge.toUpperCase()}
          </span>
        )}

        {/* Wishlist Button */}
        {onRemoveFromWishlist ? (
          <button 
            className={styles.cardRemoveBtn} 
            aria-label="Remove from wishlist"
            onClick={handleWishlistClick}
          >
            <Trash2 size={15} strokeWidth={2} color="#C34A42" />
          </button>
        ) : (
          <button 
            className={`${styles.cardWishlistBtn} ${isWishlisted ? styles.wishlistedActive : ''}`} 
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            onClick={handleWishlistClick}
            
          >
            <Heart
              size={15}
              className={isWishlisted ? styles.heartFilled : ''}
              strokeWidth={2}
            />
          </button>
        )}

        <ProductLink href={productHref} className={styles.cardImageLink}>
          <SafeImage
            src={activeImage}
            productName={product.name}
            categoryName={product.mainCategory}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
            {...imageLoading}
            className={styles.cardImage}
            style={{ objectFit: 'contain' }}
          />
        </ProductLink>
      </div>

      {/* Middle Details Column */}
      <div className={styles.cardInfo}>
        <ProductLink href={productHref} className={styles.cardTitleLink}>
          <h3 className={styles.cardTitle}>{product.name}</h3>
        </ProductLink>
        
        {/* Rating Row (only shown when there are genuine verified reviews) */}
        {reviewsCount > 0 && rating > 0 && (
          <div className={styles.cardRatingRow}>
            <div className={styles.starsGroup}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star 
                  key={star} 
                  size={13} 
                  fill={star <= Math.floor(rating) ? "#F99205" : star - rating < 1 ? "#F99205" : "#E5E7EB"} 
                  color={star <= Math.floor(rating) ? "#F99205" : star - rating < 1 ? "#F99205" : "#E5E7EB"} 
                  strokeWidth={0} 
                />
              ))}
            </div>
            <span className={styles.cardRatingScore}>{rating.toFixed(1)}</span>
            <span className={styles.cardReviewsCount}>({reviewsCount})</span>
          </div>
        )}

        {/* Price Row */}
        <div className={styles.priceContainer} data-price-wait={isPriceWaiting || undefined}>
          <div className={styles.priceRowUpper}>
            <span className={styles.cardPrice} data-price="main">₹{currentPrice.toLocaleString()}</span>
            {currentOriginalPrice && (
              <span className={styles.originalPrice} data-price="">₹{currentOriginalPrice.toLocaleString()}</span>
            )}
          </div>
          {isVipPriceApplied && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300"
              title="Exclusive VIP Member Price"
            >
              <Crown size={10} fill="#F59E0B" color="#B45309" />
              <span>VIP</span>
            </span>
          )}
          {discountPercent && (
            <span className={styles.discountTag} data-price="">{discountPercent}% OFF</span>
          )}
        </div>

        {/* Real Variant Color Swatches (only rendered if product actually has color variants) */}
        {availableColors.length > 0 && (
          <div className={styles.colorSwatches}>
            {availableColors.map((color, idx) => (
              <span
                key={idx}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSelectedSwatch(idx);
                }}
                className={`${styles.swatchDot} ${selectedSwatch === idx ? styles.swatchActive : ''}`}
                style={{ backgroundColor: color }}
                aria-label={`Select color option ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Desktop Vertical Divider */}
      <div className={styles.desktopDivider} />

      {/* Action Column */}
      <div className={styles.cardActionCol}>
        <div className={styles.rightActionsRow}>
          <button 
            className={styles.addToCartBtn}
            disabled={isAdding || isOutOfStock}
            aria-label={isOutOfStock ? "Out of stock" : needsVariantSelection ? "Select product options" : "Add to cart"}
            onClick={handleAddToCart}
          >
            {isOutOfStock ? (
              <span className={styles.btnText}>Out of Stock</span>
            ) : isAdded ? (
              <>
                <Check size={15} color="#ffffff" strokeWidth={2.5} />
                <span className={styles.btnText}>Go to Cart</span>
              </>
            ) : needsVariantSelection ? (
              <>
                <SlidersHorizontal size={15} color="#ffffff" strokeWidth={2.2} />
                <span className={styles.btnText}>Select Options</span>
              </>
            ) : (
              <>
                <ShoppingCart size={15} color="#ffffff" strokeWidth={2.2} />
                <span className={styles.btnText}>Add to Cart</span>
              </>
            )}
          </button>

          {/* Wishlist / Remove Button in Action Row */}
          {onRemoveFromWishlist ? (
            <button 
              className={`${styles.desktopWishlistBtn} ${styles.removeWishlistActive}`} 
              aria-label="Remove from wishlist"
              onClick={handleWishlistClick}
              title="Remove item from wishlist"
            >
              <Trash2
                size={16}
                strokeWidth={2}
                color="#DC2626"
              />
            </button>
          ) : (
            <button 
              className={`${styles.desktopWishlistBtn} ${isWishlisted ? styles.wishlistedActive : ''}`} 
              aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
              onClick={handleWishlistClick}
              
            >
              <Heart
                size={18}
                className={isWishlisted ? styles.heartFilled : ''}
                strokeWidth={2}
              />
            </button>
          )}
        </div>

        {/* Stock Status Indicator */}
        <div className={styles.stockDeliveryGroup}>
          <div className={styles.inStockBadge}>
            <span className={isOutOfStock ? styles.redPulseDot : styles.greenPulseDot} />
            <Truck size={13} className={styles.truckIcon} />
            <span>{isOutOfStock ? 'Out of Stock' : 'In Stock'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const ProductCard = memo(ProductCardComponent);
export default ProductCard;
