"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { profileService } from "@/services/profileService";
import { productService, DeliveryEstimateResponse } from "@/services/productService";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useRouter } from "next/navigation";
import { Star, ShoppingBag, Zap, Ruler, Minus, Plus, Check, X, Dog, Droplets, Waves, Sun, Loader2, Truck, Crown } from "lucide-react";
import { DELIVERY_PINCODE_KEY } from "@/lib/customerStorage";
import { AddressSelectionDrawer } from "./AddressSelectionDrawer";
import { resolveClientProductPricing } from "@/types/product";
import styles from "./ProductDetail.module.css";
import { Product, ProductVariant } from "./ProductDetail";
import { getUserFriendlyErrorMessage } from "@/lib/errors";

interface ProductInfoProps {
  selectedVariant?: ProductVariant | null;
  onSelectVariant?: (variant: ProductVariant) => void;
  product: Product;
  /** Shown only until the real page is ready, which then looks up the delivery address */
}

interface DefaultAddressInfo {
  city: string;
  state: string;
  pincode: string;
}

export function ProductInfo({ product, selectedVariant, onSelectVariant }: ProductInfoProps) {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const isVip = Boolean(user?.isVip);
  const { addToCart, updateQuantity, items } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [hasAdded, setHasAdded] = useState(false);
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const [isSizeGuideModalOpen, setIsSizeGuideModalOpen] = useState(false);

  // Customer Delivery Estimate State
  const [defaultAddress, setDefaultAddress] = useState<DefaultAddressInfo | null>(null);
  const [activePincode, setActivePincode] = useState<string | null>(null);
  const [activeCityState, setActiveCityState] = useState<string | null>(null);
  const [isUsingDefaultAddress, setIsUsingDefaultAddress] = useState(false);
  const [pincodeInput, setPincodeInput] = useState("");
  const [isChangingPincode, setIsChangingPincode] = useState(false);
  const [isAddressDrawerOpen, setIsAddressDrawerOpen] = useState(false);
  const [isCheckingDelivery, setIsCheckingDelivery] = useState(false);
  const [deliveryEstimate, setDeliveryEstimate] = useState<DeliveryEstimateResponse | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);

  // Ref to hold the latest fetch function so effects don't re-run when variant changes
  const fetchDeliveryEstimateRef = useRef<((pin: string, vid?: string, weight?: number) => Promise<void>) | null>(null);

  const fetchDeliveryEstimate = useCallback(async (pincodeToCheck: string, variantId?: string, weight?: number) => {
    const cleanPin = (pincodeToCheck || "").trim();
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      setDeliveryError("Enter a valid 6-digit pincode.");
      setDeliveryEstimate(null);
      return;
    }

    setDeliveryError(null);
    setDeliveryEstimate(null);
    setIsCheckingDelivery(true);

    try {
      const res = await productService.getDeliveryEstimate({
        pincode: cleanPin,
        productId: product.id,
        variantId: variantId,
        weight: weight || undefined,
      });

      if (res && res.available && res.formattedDate) {
        setDeliveryEstimate(res);
        setActivePincode(cleanPin);
        setIsChangingPincode(false);
        try {
          localStorage.setItem(DELIVERY_PINCODE_KEY, cleanPin);
        } catch {
          // storage fallback
        }
      } else {
        setDeliveryEstimate(null);
        setDeliveryError(getUserFriendlyErrorMessage(res?.message, "Delivery is currently unavailable for this pincode."));
      }
    } catch {
      setDeliveryEstimate(null);
      setDeliveryError("Couldn't check delivery right now. Please try again.");
    } finally {
      setIsCheckingDelivery(false);
    }
  }, [product.id]);

  // Keep the ref in sync so effects use the latest without re-triggering
  fetchDeliveryEstimateRef.current = fetchDeliveryEstimate;

  // 1. Initialize address & delivery estimate (Default Address > Remembered Pincode > Input Form)
  // Only runs once on mount (or when auth state changes). Uses ref to avoid re-running on variant change.
  const hasInitializedRef = useRef(false);
  useEffect(() => {
    // Prevent duplicate init on strict-mode double-mount or fast re-renders
    if (hasInitializedRef.current) return;
    let isMounted = true;

    const initializeAddressAndDelivery = async () => {
      if (isAuthenticated) {
        try {
          const res: any = await profileService.getProfile();
          if (!isMounted) return;
          const addrs = res?.user?.addresses || res?.addresses || [];
          if (Array.isArray(addrs) && addrs.length > 0) {
            const def = addrs.find((a: any) => a.isDefault) || addrs[0];
            if (def && def.pincode && /^[1-9][0-9]{5}$/.test(def.pincode.trim())) {
              const cleanPin = def.pincode.trim();
              const cityState = [def.city, def.state].filter(Boolean).join(", ");
              setDefaultAddress({
                city: def.city,
                state: def.state,
                pincode: cleanPin,
              });
              setActivePincode(cleanPin);
              setActiveCityState(cityState || null);
              setIsUsingDefaultAddress(true);
              setPincodeInput(cleanPin);
              fetchDeliveryEstimateRef.current?.(cleanPin, selectedVariant?.id, selectedVariant?.shippingWeightKg || undefined);
              hasInitializedRef.current = true;
              return;
            }
          }
        } catch (err) {
          console.warn("Failed to fetch user default address:", err);
        }
      }

      // If not authenticated or no default address found, check remembered pincode in localStorage
      try {
        const saved = localStorage.getItem(DELIVERY_PINCODE_KEY);
        if (saved && /^[1-9][0-9]{5}$/.test(saved.trim())) {
          const cleanPin = saved.trim();
          setActivePincode(cleanPin);
          setActiveCityState(null);
          setIsUsingDefaultAddress(false);
          setPincodeInput(cleanPin);
          fetchDeliveryEstimateRef.current?.(cleanPin, selectedVariant?.id, selectedVariant?.shippingWeightKg || undefined);
          hasInitializedRef.current = true;
          return;
        }
      } catch {
        // storage fallback
      }
    };

    initializeAddressAndDelivery();

    return () => {
      isMounted = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // 2. Re-check estimate whenever variant changes (uses ref to avoid circular deps)
  const prevVariantIdRef = useRef<string | undefined>(selectedVariant?.id);
  useEffect(() => {
    if (prevVariantIdRef.current !== selectedVariant?.id) {
      prevVariantIdRef.current = selectedVariant?.id;
      if (activePincode) {
        setDeliveryEstimate(null);
        fetchDeliveryEstimateRef.current?.(activePincode, selectedVariant?.id, selectedVariant?.shippingWeightKg || undefined);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVariant?.id, activePincode]);

  const handleCheckPincodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pincodeInput.trim();
    if (defaultAddress && cleanPin === defaultAddress.pincode) {
      setIsUsingDefaultAddress(true);
      setActiveCityState([defaultAddress.city, defaultAddress.state].filter(Boolean).join(", "));
    } else {
      setIsUsingDefaultAddress(false);
      setActiveCityState(null);
    }
    fetchDeliveryEstimate(cleanPin, selectedVariant?.id, selectedVariant?.shippingWeightKg || undefined);
  };

  // Dynamic pricing & stock based on selected variant or base product
  const pricing = selectedVariant
    ? resolveClientProductPricing(
        {
          price: selectedVariant.price,
          discountPrice: selectedVariant.discountPrice,
          originalPrice: selectedVariant.originalPrice,
          vipPrice: selectedVariant.vipPrice,
        },
        isVip,
      )
    : resolveClientProductPricing(
        {
          price: product.price,
          originalPrice: product.originalPrice,
          vipPrice: product.vipPrice,
        },
        isVip,
      );

  const effectivePrice = pricing.effectivePrice;
  const effectiveOriginalPrice = pricing.originalPrice;
  const isVipPriceApplied = pricing.isVipActive;
  const isPriceWaiting = isVip && (selectedVariant ?? product).vipPrice === undefined;

  const currentStock = selectedVariant && selectedVariant.stock !== undefined
    ? selectedVariant.stock
    : (product.stock ?? 100);

  const isOutOfStock = currentStock <= 0;

  const discountPercent = effectiveOriginalPrice && effectiveOriginalPrice > effectivePrice
    ? Math.round(((effectiveOriginalPrice - effectivePrice) / effectiveOriginalPrice) * 100)
    : null;

  const title = product.name;
  const rating = product.rating ?? 0;
  const reviewsCount = product.reviewsCount || 0;
  const description = product.description || product.descriptionTitle || "Premium quality pet essential curated for health, safety, and everyday comfort.";

  const variants = product.variants || [];
  const hasVariants = (product.type === "VARIABLE" || variants.length > 0) && variants.length > 0;

  const animateFlyToCart = (startElem: HTMLElement) => {
    const bottomNavCart = document.getElementById("bottom-nav-cart-btn");
    const topNavbarCart = document.getElementById("navbar-cart-btn");
    const cartBtn = (bottomNavCart && window.getComputedStyle(bottomNavCart).display !== "none" && bottomNavCart.offsetWidth > 0)
      ? bottomNavCart
      : topNavbarCart;
    const imageSrc = (selectedVariant?.imageUrl || selectedVariant?.images?.[0]) || product.image || "/hero-products/dog_food.png";

    if (!cartBtn) {
      window.dispatchEvent(new CustomEvent("cart-item-added"));
      return;
    }

    const startRect = startElem.getBoundingClientRect();
    const endRect = cartBtn.getBoundingClientRect();

    const flyingImg = document.createElement("img");
    flyingImg.src = imageSrc;
    flyingImg.alt = "Flying Product Preview";
    flyingImg.onerror = () => { flyingImg.src = "/hero-products/dog_food.png"; };

    const width = 64;
    const height = 64;
    const startX = startRect.left + startRect.width / 2 - width / 2;
    const startY = startRect.top + startRect.height / 2 - height / 2;
    const endX = endRect.left + endRect.width / 2 - 20;
    const endY = endRect.top + endRect.height / 2 - 20;

    Object.assign(flyingImg.style, {
      position: "fixed",
      top: `${startY}px`,
      left: `${startX}px`,
      width: `${width}px`,
      height: `${height}px`,
      objectFit: "cover",
      borderRadius: "16px",
      boxShadow: "0 12px 30px rgba(249, 146, 5, 0.45), 0 4px 12px rgba(0, 0, 0, 0.2)",
      border: "2.5px solid #ffffff",
      zIndex: "99999",
      pointerEvents: "none",
      backgroundColor: "#ffffff",
    });

    document.body.appendChild(flyingImg);

    const deltaX = endX - startX;
    const deltaY = endY - startY;

    const animation = flyingImg.animate(
      [
        {
          transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)",
          opacity: 1,
        },
        {
          offset: 0.45,
          transform: `translate3d(${deltaX * 0.45}px, ${deltaY * 0.45 - 140}px, 0) scale(0.72) rotate(-12deg)`,
          opacity: 0.95,
        },
        {
          transform: `translate3d(${deltaX}px, ${deltaY}px, 0) scale(0.12) rotate(-30deg)`,
          opacity: 0.1,
        },
      ],
      {
        duration: 1800,
        easing: "cubic-bezier(0.2, 0.9, 0.3, 1)",
        fill: "forwards",
      }
    );

    animation.onfinish = () => {
      flyingImg.remove();
      window.dispatchEvent(new CustomEvent("cart-item-added"));
    };
  };

  const isAddingRef = useRef(false);
  const handleAddToCart = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasAdded) {
      router.push("/cart");
      return;
    }
    if (hasVariants && !selectedVariant) {
      alert("Please select an option before adding to cart.");
      return;
    }
    if (isAddingRef.current || isAdding || isBuyingNow || isOutOfStock) return;
    isAddingRef.current = true;
    const buttonElem = e.currentTarget;
    setIsAdding(true);
    try {
      await addToCart(product.id, selectedVariant?.id, quantity, isPriceWaiting ? undefined : effectivePrice);
      animateFlyToCart(buttonElem);
      setHasAdded(true);
    } catch (err: any) {
      console.error("Error adding to cart:", err);
      alert(getUserFriendlyErrorMessage(err, "Could not add item to cart. Please try again."));
    } finally {
      setIsAdding(false);
      isAddingRef.current = false;
    }
  };

  const handleBuyNow = async () => {
    if (hasVariants && !selectedVariant) {
      alert("Please select an option before proceeding to checkout.");
      return;
    }
    if (isBuyingNow || isAdding || isOutOfStock) return;

    const targetUrl = `/checkout/place-order?buyNow=1&productId=${product.id}${selectedVariant?.id ? `&variantId=${selectedVariant.id}` : ""}&qty=${quantity}`;

    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(targetUrl)}`);
      return;
    }
    setIsBuyingNow(true);
    try {
      router.push(targetUrl);
    } catch (err: any) {
      console.error("Error with Buy Now:", err);
      alert(getUserFriendlyErrorMessage(err, "Could not proceed to checkout. Please try again."));
    } finally {
      setIsBuyingNow(false);
    }
  };

  return (
    <div className={styles.infoWrapper}>
      {/* Product Title */}
      <h1 className={styles.productTitle}>{title}</h1>

      {/* Subtext (Category) + Reviews + Best Seller Badge combined in ONE clean line */}
      <div className={styles.productHeaderMetaRow}>
        <p className={styles.productSubtitle}>
          {product.brand ? `${product.brand} · ` : ""}{product.mainCategory || "KickAt Essential"}
        </p>

        <span className={styles.metaDivider}>|</span>

        {/* Rating & Social Proof */}
        <div className={styles.ratingRow}>
          {reviewsCount > 0 && rating > 0 ? (
            <>
              <div className={styles.starsGroup}>
                {[...Array(5)].map((_, i) => (
                  <Star 
                    key={i} 
                    size={13} 
                    fill={i < Math.floor(rating) ? "#F99205" : "none"} 
                    color={i < Math.floor(rating) ? "#F99205" : "#C2B8AA"} 
                    strokeWidth={i < Math.floor(rating) ? 0 : 1.5} 
                  />
                ))}
                <span className={styles.ratingScore}>{rating.toFixed(1)}</span>
              </div>
              <span className={styles.ratingDivider}>·</span>
              <span className={styles.reviewsCountText}>
                {reviewsCount} {reviewsCount === 1 ? "Review" : "Reviews"}
              </span>
            </>
          ) : (
            <div className={styles.noReviewsGroup}>
              <span className={styles.reviewsCountText}>No reviews yet</span>
            </div>
          )}
        </div>

        {product.badge && (
          <span className={styles.verifiedBadge}>
            <Check size={11} strokeWidth={3} />
            <span>{product.badge}</span>
          </span>
        )}
      </div>

      {/* Price & Stock Status Row */}
      <div className={styles.priceContainer}>
        <div className={styles.priceRowMain} data-price-wait={isPriceWaiting || undefined}>
          <span className={styles.currentPrice} data-price="main">₹{effectivePrice.toLocaleString()}</span>
          {effectiveOriginalPrice && effectiveOriginalPrice > effectivePrice && (
            <span className={styles.originalPrice} data-price="">₹{effectiveOriginalPrice.toLocaleString()}</span>
          )}
          {isVipPriceApplied && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 border border-amber-300">
              <Crown size={12} fill="#F59E0B" color="#B45309" />
              <span>VIP Price</span>
            </span>
          )}
          {discountPercent && (
            <span className={styles.discountBadge} data-price="">{discountPercent}% OFF</span>
          )}

          {/* In Stock / Availability Pill aligned in price row */}
          <div className={styles.stockStatusInline}>
            {isOutOfStock ? (
              <>
                <span className={styles.redDot} />
                <span className={styles.stockOutOfStockText}>Out of Stock</span>
              </>
            ) : currentStock <= 5 ? (
              <>
                <span className={styles.greenDot} />
                <span className={styles.stockInStockText}>In Stock</span>
                <span className={styles.lowStockBadge}>Only {currentStock} left</span>
              </>
            ) : (
              <>
                <span className={styles.greenDot} />
                <span className={styles.stockInStockText}>In Stock</span>
              </>
            )}
          </div>
        </div>
        <span className={styles.taxNote}>Inclusive of all taxes</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 12px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700,
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              color: '#FFFFFF',
              boxShadow: '0 2px 6px rgba(217, 119, 6, 0.25)',
              letterSpacing: '0.01em',
            }}
          >
            ✓ KickAt Assured
          </span>
          {/* No badge while it is not known, rather than a wrong promise */}
          {product.isReturnable === undefined ? null : product.isReturnable ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 12px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                color: '#FFFFFF',
                boxShadow: '0 2px 6px rgba(5, 150, 105, 0.25)',
                letterSpacing: '0.01em',
              }}
            >
              ↺ Returnable
            </span>
          ) : (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 12px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
                color: '#FFFFFF',
                boxShadow: '0 2px 6px rgba(220, 38, 38, 0.25)',
                letterSpacing: '0.01em',
              }}
            >
              ✕ Non-Returnable
            </span>
          )}
        </div>
      </div>

      {/* Amazon-style Variety / Option Selector for VARIABLE Products */}
      {hasVariants && (
        <div className={styles.selectorBlock}>
          <div className={styles.selectorHeader}>
            <span className={styles.selectorTitle}>Select Variety / Size</span>
          </div>

          <div className={styles.varietyCardsGrid} data-price-wait={isPriceWaiting || undefined}>
            {variants.map((variant) => {
              const isSelected = selectedVariant?.id === variant.id;
              const isVarOutOfStock = variant.stock <= 0;
              const varPricing = resolveClientProductPricing(
                {
                  price: variant.price,
                  discountPrice: variant.discountPrice,
                  originalPrice: variant.originalPrice,
                  vipPrice: variant.vipPrice,
                },
                isVip,
              );
              const varPrice = varPricing.effectivePrice;
              const varOrigPrice = varPricing.originalPrice;
              const varDiscount = varOrigPrice && varOrigPrice > varPrice
                ? Math.round(((varOrigPrice - varPrice) / varOrigPrice) * 100)
                : null;
              
              let displayLabel = variant.name;
              if (variant.attributes && typeof variant.attributes === "object") {
                const vals = Object.values(variant.attributes).filter(Boolean);
                if (vals.length > 0) {
                  displayLabel = String(vals[0]);
                }
              }

              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={isVarOutOfStock}
                  className={`${styles.varietyOptionCard} ${isSelected ? styles.varietyOptionCardActive : ""} ${isVarOutOfStock ? styles.varietyOptionCardDisabled : ""}`}
                  onClick={() => onSelectVariant?.(variant)}
                  aria-pressed={isSelected}
                  title={isVarOutOfStock ? `${displayLabel} (Out of stock)` : isPriceWaiting ? displayLabel : `${displayLabel} - ₹${varPrice}`}
                >
                  <div className={styles.varietyCardHeaderRow}>
                    <span className={styles.varietyCardName}>{displayLabel}</span>
                    {isSelected && (
                      <span className={styles.varietyCardCheckWrap}>
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div className={styles.varietyCardDetailsRow}>
                    <span className={styles.varietyCardPrice} data-price="main">₹{varPrice.toLocaleString()}</span>
                    {varOrigPrice && varOrigPrice > varPrice && (
                      <span className={styles.varietyCardOrigPrice} data-price="">₹{varOrigPrice.toLocaleString()}</span>
                    )}
                    {varDiscount ? (
                      <span className={styles.varietyCardDiscount} data-price="">{varDiscount}% OFF</span>
                    ) : isVarOutOfStock ? (
                      <span className={styles.varietyStockText}>Out of stock</span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}



      {/* Compact Customer Delivery Estimate Section */}
      <div className={styles.deliveryEstimateSection}>
        {activePincode && !isChangingPincode ? (
          <>
            <div className={styles.deliveryHeaderRow}>
              <span className={styles.deliveryIconWrap}><Truck size={16} color="#F99205" /></span>
              <span className={styles.deliveryHeading}>Delivery</span>
            </div>
            <div className={styles.deliverToRow}>
              <div className={styles.deliverToLocationWrap}>
                {isUsingDefaultAddress && activeCityState ? (
                  <>
                    <span className={styles.deliverToLabel}>
                      Deliver to <strong>{activeCityState}</strong>
                    </span>
                    <span className={styles.deliverToPincode}>{activePincode}</span>
                  </>
                ) : (
                  <span className={styles.deliverToLabel}>
                    Deliver to pincode <strong>{activePincode}</strong>
                  </span>
                )}
              </div>
              <button
                type="button"
                className={styles.deliveryChangeBtn}
                onClick={() => setIsAddressDrawerOpen(true)}
              >
                Change
              </button>
            </div>
            {isCheckingDelivery ? (
              <div className={styles.deliveryLoadingBadge}>
                <Loader2 size={13} className="animate-spin" style={{ color: "#F15722" }} />
                <span>Checking delivery date...</span>
              </div>
            ) : deliveryError ? (
              <div className={styles.deliveryErrorText}>{deliveryError}</div>
            ) : deliveryEstimate && deliveryEstimate.formattedDate ? (
              <div className={styles.deliverySuccessText}>
                <span className={styles.deliveryCheckIcon}>✓</span>
                <span>Delivery by <strong>{deliveryEstimate.formattedDate}</strong></span>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div className={styles.deliveryHeaderRow}>
              <span className={styles.deliveryIconWrap}><Truck size={16} color="#F99205" /></span>
              <span className={styles.deliveryHeading}>Check delivery availability</span>
            </div>
            <form onSubmit={handleCheckPincodeSubmit} className={styles.deliveryInputRow}>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={pincodeInput}
                onChange={(e) => {
                  setPincodeInput(e.target.value.replace(/\D/g, ""));
                  setDeliveryError(null);
                }}
                placeholder="Enter pincode"
                className={styles.deliveryPincodeInput}
                disabled={isCheckingDelivery}
                aria-label="Enter pincode"
                autoFocus={isChangingPincode}
              />
              <button
                type="submit"
                className={styles.deliveryCheckBtn}
                disabled={isCheckingDelivery || pincodeInput.trim().length !== 6}
              >
                {isCheckingDelivery ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  "Check"
                )}
              </button>
              {isChangingPincode && activePincode && (
                <button
                  type="button"
                  className={styles.deliveryCancelChangeBtn}
                  onClick={() => {
                    setIsChangingPincode(false);
                    setDeliveryError(null);
                  }}
                >
                  Cancel
                </button>
              )}
            </form>
            {isCheckingDelivery ? (
              <div className={styles.deliveryLoadingBadge}>
                <Loader2 size={13} className="animate-spin" style={{ color: "#F15722" }} />
                <span>Checking delivery availability...</span>
              </div>
            ) : deliveryError ? (
              <div className={styles.deliveryErrorText}>{deliveryError}</div>
            ) : (
              <p className={styles.deliveryHelperText}>
                Enter your pincode to see estimated delivery.
              </p>
            )}
          </>
        )}
      </div>

      {/* Primary CTAs Row (Quantity Stepper + Add to Cart + Buy Now) */}
      <div className={styles.primaryCtasRow}>
        <div className={styles.quantityStepper}>
          <button
            type="button"
            className={styles.stepperBtn}
            onClick={() => setQuantity(Math.max(1, quantity - 1))}
            disabled={quantity <= 1 || isOutOfStock}
            aria-label="Decrease quantity"
          >
            <Minus size={15} />
          </button>
          <span className={styles.stepperValue}>{quantity}</span>
          <button
            type="button"
            className={styles.stepperBtn}
            onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
            disabled={quantity >= currentStock || isOutOfStock}
            aria-label="Increase quantity"
          >
            <Plus size={15} />
          </button>
        </div>

        <button
          type="button"
          className={`${styles.addToCartMainBtn} ${hasAdded ? styles.addedState : ""}`}
          onClick={handleAddToCart}
          disabled={isAdding || isBuyingNow || isOutOfStock || (hasVariants && !selectedVariant)}
        >
          {isAdding ? (
            <span className={styles.btnContentWrap}>
              <Loader2 size={16} className="animate-spin" style={{ flexShrink: 0 }} />
              <span>Adding...</span>
            </span>
          ) : hasAdded ? (
            <span className={styles.btnContentWrap}>
              <Check size={16} strokeWidth={2.5} style={{ flexShrink: 0 }} />
              <span>Go to Cart</span>
            </span>
          ) : isOutOfStock ? (
            <span className={styles.btnContentWrap}>Out of Stock</span>
          ) : hasVariants && !selectedVariant ? (
            <span className={styles.btnContentWrap}>Select Option</span>
          ) : (
            <span className={styles.btnContentWrap}>
              <ShoppingBag size={16} strokeWidth={2.2} style={{ flexShrink: 0 }} />
              <span>Add to Cart</span>
            </span>
          )}
        </button>

        <button
          type="button"
          className={styles.buyNowMainBtn}
          onClick={handleBuyNow}
          disabled={isBuyingNow || isAdding || isOutOfStock || (hasVariants && !selectedVariant)}
          style={{ opacity: (isOutOfStock || (hasVariants && !selectedVariant)) ? 0.5 : 1 }}
        >
          {isBuyingNow ? (
            <span className={styles.btnContentWrap}>
              <Loader2 size={16} className="animate-spin" style={{ flexShrink: 0 }} />
              <span>Processing...</span>
            </span>
          ) : (
            <span className={styles.btnContentWrap}>
              <Zap size={16} fill="#ffffff" color="#ffffff" strokeWidth={1} style={{ flexShrink: 0 }} />
              <span>Buy Now</span>
            </span>
          )}
        </button>
      </div>

      {/* Size Guide Dialogue Box Modal */}
      {isSizeGuideModalOpen && (
        <div className={styles.sizeModalBackdrop} onClick={() => setIsSizeGuideModalOpen(false)}>
          <div className={styles.sizeModalCard} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.sizeModalCloseBtn}
              onClick={() => setIsSizeGuideModalOpen(false)}
              aria-label="Close size guide"
            >
              <X size={18} />
            </button>

            <div className={styles.sizeModalHeader}>
              <h3 className={styles.sizeModalTitle}>Size Guide &amp; Recommendations</h3>
              <p className={styles.sizeModalSubtitle}>Find the perfect fit for your pet by weight and breed.</p>
            </div>

            <div className={styles.sizeCardsRow}>
              <div className={styles.sizeCardTile}>
                <span className={styles.sizeCardLetter}>S</span>
                <span className={styles.sizeCardWeight}>Up to 5 kg</span>
                <div className={styles.sizeCardDogIconWrap}>
                  <Dog size={24} className={styles.dogIconDefault} />
                </div>
              </div>
              <div className={styles.sizeCardTile}>
                <span className={styles.sizeCardLetter}>M</span>
                <span className={styles.sizeCardWeight}>5 – 15 kg</span>
                <div className={styles.sizeCardDogIconWrap}>
                  <Dog size={24} className={styles.dogIconDefault} />
                </div>
              </div>
              <div className={styles.sizeCardTile}>
                <span className={styles.sizeCardLetter}>L</span>
                <span className={styles.sizeCardWeight}>15 – 30 kg</span>
                <div className={styles.sizeCardDogIconWrap}>
                  <Dog size={24} className={styles.dogIconDefault} />
                </div>
              </div>
            </div>

            <div className={styles.careSection}>
              <h4 className={styles.careTitle}>Care Instructions</h4>
              <div className={styles.careItemsRow}>
                <div className={styles.careItem}>
                  <Droplets size={16} className={styles.careIcon} />
                  <span>Wash with mild soap</span>
                </div>
                <div className={styles.careItem}>
                  <Waves size={16} className={styles.careIcon} />
                  <span>Rinse thoroughly</span>
                </div>
                <div className={styles.careItem}>
                  <Sun size={16} className={styles.careIcon} />
                  <span>Air dry completely</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Right-Side Address Selection & Addition Drawer */}
      <AddressSelectionDrawer
        isOpen={isAddressDrawerOpen}
        onClose={() => setIsAddressDrawerOpen(false)}
        selectedPincode={activePincode}
        isCheckingDelivery={isCheckingDelivery}
        onSelectAddress={(addr) => {
          setActivePincode(addr.pincode);
          const cityState = [addr.city, addr.state].filter(Boolean).join(", ");
          setActiveCityState(cityState || null);
          setIsUsingDefaultAddress(Boolean(addr.isDefault));
          setIsChangingPincode(false);
          fetchDeliveryEstimate(addr.pincode, selectedVariant?.id);
        }}
        onCheckPincode={(pincode) => {
          setActivePincode(pincode);
          setActiveCityState(null);
          setIsUsingDefaultAddress(false);
          setIsChangingPincode(false);
          fetchDeliveryEstimate(pincode, selectedVariant?.id);
        }}
      />
    </div>
  );
}
