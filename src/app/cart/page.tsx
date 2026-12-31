"use client";

import { useEffect, useState } from 'react';
import KickCoinsBox from '@/components/kickcoins/KickCoinsBox';
import { KickCoinsQuote, kickcoinsService } from '@/services/kickcoinsService';
import Image from 'next/image';
import SafeImage from '@/components/ui/SafeImage';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, CreditCard, ShieldCheck, ShoppingBag,
  Trash2, RefreshCw, AlertCircle, Sparkles, Heart,
  ArrowRight, Crown
} from 'lucide-react';
import styles from './Cart.module.css';
import { RelatedProducts } from '@/components/shop/ProductDetail/RelatedProducts';
import { TrustStrip } from '@/components/common/TrustStrip/TrustStrip';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';

export default function CartPage() {
  const { isAuthenticated, user } = useAuth();
  const isVip = Boolean(user?.isVip);
  const router = useRouter();
  const {
    items,
    summary,
    cartCount,
    isLoading,
    isUpdating,
    error,
    updateQuantity,
    removeItem,
    refreshCart,
  } = useCart();

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    document.title = `Your Shopping Cart (${cartCount}) | KickAt`;
  }, [cartCount]);

  const subtotal = summary?.subtotal ?? items.reduce((acc, item) => acc + item.totalPrice, 0);
  const productDiscount = summary?.productDiscount ?? 0;
  
  const { delivery, tax } = usePublicSettings();
  const freeShippingThreshold = summary?.freeDeliveryThreshold ?? (delivery?.freeDeliveryThreshold ?? 0);
  const isFreeDeliveryEnabled = delivery ? delivery.deliveryFeeEnabled : true;
  const isFreeShipping = !isFreeDeliveryEnabled || freeShippingThreshold === 0 || (summary?.isFreeDelivery ?? (subtotal >= freeShippingThreshold));
  const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const shippingProgress = isFreeShipping ? 100 : (freeShippingThreshold > 0 ? Math.min(100, (subtotal / freeShippingThreshold) * 100) : 100);

  // Delivery fee calculation from server authoritative summary or live delivery settings
  const deliveryFee = isFreeShipping ? 0 : (summary?.deliveryFee ?? (delivery?.deliveryFee ?? 0));
  
  // Tax from server summary or live tax settings (Admin configurable)
  const isTaxEnabled = tax ? tax.gstEnabled : true;
  const isTaxInclusive = tax ? tax.taxInclusive : false;
  const gstPercentage = summary?.gstPercentage ?? tax?.gstPercentage ?? 0;
  const gstRate = gstPercentage / 100;
  const taxAmount = summary?.gstAmount ?? summary?.taxAmount ?? summary?.tax ?? (isTaxEnabled ? (subtotal * gstRate) : 0);
  
  // Extra / Handling fee directly from server
  const platformFee = summary?.extraFeeAmount ?? (delivery?.extraFeeEnabled ? (delivery?.extraFeeAmount ?? 0) : 0);
  const extraFeeName = summary?.extraFeeName || delivery?.extraFeeName || 'Platform Fee';
  
  const taxForTotal = isTaxInclusive ? 0 : taxAmount;
  const grandTotal = summary?.grandTotal ?? summary?.totalAmount ?? summary?.total ?? (subtotal + taxForTotal + deliveryFee + platformFee);
  const [kickCoinsQuote, setKickCoinsQuote] = useState<KickCoinsQuote | null>(null);
  const [useKickCoins, setUseKickCoins] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setUseKickCoins(sessionStorage.getItem('kickcoins_apply') === '1');
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || subtotal <= 0) {
      setKickCoinsQuote(null);
      return;
    }
    let active = true;
    void kickcoinsService
      .getQuote({ orderAmount: subtotal, grandTotalBeforeCoins: grandTotal })
      .then((q) => {
        if (active) setKickCoinsQuote(q);
      })
      .catch(() => {
        if (active) setKickCoinsQuote(null);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, subtotal, grandTotal]);

  const appliedCoinDiscount = useKickCoins && kickCoinsQuote?.eligible ? kickCoinsQuote.discountRupees : 0;
  const displayGrandTotal = Math.max(1, Number((grandTotal - appliedCoinDiscount).toFixed(2)));

  const handleCheckout = () => {
    if (!isAuthenticated) {
      router.push('/login?redirect=/checkout');
    } else {
      router.push('/checkout');
    }
  };

  return (
    <main className={styles.container}>
      <div className={styles.pageHeader}>
        <div className={styles.headerTop}>
          <button onClick={() => router.push('/shop')} className={styles.backBtn} aria-label="Continue Shopping">
            <ArrowLeft size={15} strokeWidth={2.2} className={styles.backIcon} />
            <span>Continue Shopping</span>
          </button>
        </div>

        <div className={styles.headerTitleRow}>
          <div className={styles.titleArea}>
            <p className={styles.eyebrow}>Shopping Bag</p>
            <div className={styles.titleWithBadge}>
              <h1 className={styles.title}>Your Cart</h1>
              {cartCount > 0 && (
                <span className={styles.itemCountPill}>
                  {cartCount} {cartCount === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>
          </div>
          {cartCount > 0 && (
            <p className={styles.subtitle}>
              {cartCount} {cartCount === 1 ? 'item' : 'items'} ready for checkout
            </p>
          )}
        </div>
      </div>

      {/* Error State Banner */}
      {error && (
        <div className={styles.errorBanner}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <button onClick={refreshCart} className={styles.retryBtn}>
            <RefreshCw size={14} style={{ display: 'inline', marginRight: '4px' }} /> Retry
          </button>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {isLoading ? (
        <div className={styles.skeletonContainer}>
          <div className={styles.itemsColumn}>
            <div className={styles.skeletonItem} />
            <div className={styles.skeletonItem} />
            <div className={styles.skeletonItem} />
          </div>
          <div className={styles.skeletonSummary} />
        </div>
      ) : items.length === 0 ? (
        /* Premium Empty Cart State */
        <div className={styles.emptyStateCard}>
          <div className={styles.emptyIllustrationArea}>
            <div className={styles.emptyGlowAura} />
            <div className={styles.emptyIconCircle}>
              <ShoppingBag size={40} strokeWidth={1.8} className={styles.emptyBagIcon} />
              <div className={styles.emptyPawFloatingBadge}>
                <span>🐾</span>
              </div>
            </div>
          </div>

          <div className={styles.emptyTextContent}>
            <div className={styles.emptyBadgePill}>
              <Sparkles size={13} color="#F28C0F" />
              <span>Your bowl is waiting</span>
            </div>
            <h2 className={styles.emptyTitle}>Your Cart is Empty</h2>
            <p className={styles.emptyDescription}>
              Looks like you haven&apos;t added any pet treats or essentials yet. Explore our veterinarian-approved nutrition, toys, and grooming gear crafted for happier pets.
            </p>
          </div>

          <div className={styles.emptyActionButtons}>
            <button
              type="button"
              onClick={() => router.push('/categories')}
              className={styles.emptyPrimaryBtn}
            >
              <Sparkles size={16} />
              <span>Explore Pet Essentials</span>
              <ArrowRight size={16} />
            </button>
            <Link href="/wishlist" className={styles.emptySecondaryBtn}>
              <Heart size={16} />
              <span>Saved Wishlist</span>
            </Link>
          </div>
        </div>
      ) : (
        /* Cart Items & Order Summary Layout */
        <div className={styles.cartLayout}>
          {/* Left Column: Cart Items List */}
          <div className={styles.itemsColumn}>
            {items.map((item) => {
              const imageSrc = item.variant?.imageUrl || item.variant?.images?.[0] || item.product?.imageUrl || item.product?.images?.[0];
              const variantName = item.variant?.name || item.variantId;
              const unitPrice = item.unitPrice || item.product?.price || 0;
              const itemTotal = item.totalPrice || (unitPrice * item.quantity);
              const rawVipPrice = item.variant ? item.variant.vipPrice : item.product?.vipPrice;
              const hasVipPrice = isVip && rawVipPrice != null && rawVipPrice > 0 && unitPrice === rawVipPrice;

              return (
                <div key={item.id} className={styles.cartItem}>
                  <div className={styles.itemImageWrapper}>
                    <SafeImage
                      src={imageSrc}
                      productName={item.product?.name}
                      categoryName={item.product?.category?.name || item.product?.category?.slug}
                      alt={item.product?.name || 'Product Image'}
                      fill
                      sizes="100px"
                      className={styles.itemImage}
                      style={{ objectFit: 'contain' }}
                    />
                  </div>

                  <div className={styles.itemDetails}>
                    <div className={styles.itemHeader}>
                      <button
                        onClick={() => router.push(item.variantId ? `/product/${item.productId}?variant=${item.variantId}` : `/product/${item.productId}`)}
                        className={styles.itemName}
                      >
                        {item.product?.name || 'Pet Product'}
                      </button>
                      <span className={styles.itemPrice}>₹{itemTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>

                    <div className={styles.itemMeta}>
                      {variantName && <span>{variantName}</span>}
                      <span>₹{unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} each</span>
                      {hasVipPrice && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300"
                          title="VIP Member Price applied"
                        >
                          <Crown size={10} fill="#F59E0B" color="#B45309" />
                          <span>VIP Price</span>
                        </span>
                      )}
                    </div>

                    <div className={styles.itemActions}>
                      <div className={styles.quantityControl}>
                        <button
                          className={styles.qtyBtn}
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          disabled={isUpdating}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className={styles.qtyValue}>{item.quantity}</span>
                        <button
                          className={styles.qtyBtn}
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          disabled={isUpdating}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <button
                        className={styles.removeBtn}
                        onClick={() => removeItem(item.id)}
                        disabled={isUpdating}
                      >
                        <Trash2 size={16} strokeWidth={1.7} />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Order Summary */}
          <div className={styles.summaryColumn}>
            <div className={styles.summaryHeader}>
              <h2 className={styles.summaryTitle}>Order Summary</h2>
              <span>{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
            </div>

            {/* Free Shipping Progress Tracker */}
            <div className={styles.shippingTracker}>
              {isFreeShipping ? (
                <p className={styles.trackerText}>
                  You&apos;ve unlocked <span className={styles.trackerHighlight}>Free Shipping</span>!
                </p>
              ) : (
                <p className={styles.trackerText}>
                  Add <span className={styles.trackerHighlight}>₹{amountToFreeShipping.toLocaleString()}</span> more for Free Shipping
                </p>
              )}
              <div className={styles.trackerBar}>
                <div className={styles.trackerFill} style={{ width: `${shippingProgress}%` }} />
              </div>
            </div>

            <div className={styles.summaryRow}>
              <span>Subtotal</span>
              <span>₹{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            {productDiscount > 0 && (
              <div className={`${styles.summaryRow} ${styles.discountRow}`}>
                <span>Product Savings</span>
                <span>-₹{productDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            )}

            {isTaxEnabled && (taxAmount > 0 || gstPercentage > 0) && (
              <div className={styles.summaryRow}>
                <span>
                  {isTaxInclusive ? 'Inclusive GST' : 'Estimated Tax'}
                  {gstPercentage > 0 ? ` (${gstPercentage}% GST)` : ''}
                </span>
                <span>
                  {isTaxInclusive
                    ? `Included (₹${taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
                    : `₹${taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  }
                </span>
              </div>
            )}

            <div className={styles.summaryRow}>
              <span>Delivery Fee</span>
              <span style={{ color: deliveryFee === 0 ? '#16A34A' : '#111827', fontWeight: deliveryFee === 0 ? 700 : 500 }}>
                {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </span>
            </div>

            {platformFee > 0 && (
              <div className={styles.summaryRow}>
                <span>{extraFeeName}</span>
                <span>₹{platformFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            )}

            {appliedCoinDiscount > 0 && (
              <div className={styles.summaryRow} style={{ color: '#15803D', fontWeight: 700 }}>
                <span>KickCoins discount</span>
                <span>-Rs {appliedCoinDiscount.toLocaleString('en-IN', { minimumFractionDigits: appliedCoinDiscount % 1 ? 2 : 0, maximumFractionDigits: 2 })}</span>
              </div>
            )}

            <KickCoinsBox
              quote={kickCoinsQuote}
              checked={useKickCoins}
              onChange={(next) => {
                setUseKickCoins(next);
                if (typeof window !== 'undefined') {
                  sessionStorage.setItem('kickcoins_apply', next ? '1' : '0');
                }
              }}
            />

            <div className={styles.totalRow}>
              <span>Total Amount</span>
              <span>₹{(grandTotal > 0 ? displayGrandTotal : 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            <button onClick={handleCheckout} className={styles.checkoutBtn} disabled={isUpdating}>
              <CreditCard size={18} strokeWidth={1.8} />
              Proceed to Checkout
            </button>

            <div className={styles.secureNote}>
              <ShieldCheck size={16} strokeWidth={1.8} />
              100% Encrypted &amp; Secure Checkout
            </div>
          </div>
        </div>
      )}

      {/* You May Also Like / Trust Strip */}
      <div className={styles.relatedSection}>
        <RelatedProducts />
      </div>
      <TrustStrip />
    </main>
  );
}
