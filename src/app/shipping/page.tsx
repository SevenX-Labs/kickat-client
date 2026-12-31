"use client";

import Link from 'next/link';
import { ArrowLeft, Truck, RefreshCw, Clock, MapPin } from 'lucide-react';
import { usePublicSettings } from '@/hooks/usePublicSettings';

export default function ShippingPage() {
  const { delivery } = usePublicSettings();
  
  const isFreeDeliveryAll = delivery ? (!delivery.deliveryFeeEnabled || delivery.freeDeliveryThreshold === 0) : false;
  const days = delivery?.estimatedDays ?? 3;
  const threshold = delivery?.freeDeliveryThreshold ?? 0;
  const fee = delivery?.deliveryFee ?? 0;
  const returnWindowDays =
    typeof delivery?.returnWindowDays === 'number' && delivery.returnWindowDays > 0
      ? delivery.returnWindowDays
      : null;

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '3rem 1.5rem 6rem', minHeight: '70vh' }}>
      <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#F99205', fontWeight: 600, marginBottom: '2rem', textDecoration: 'none' }}>
        <ArrowLeft size={18} /> Back to Home
      </Link>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <Truck size={36} color="#F99205" />
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#111C24' }}>Shipping, Cancellations & Returns</h1>
      </div>
      <p style={{ color: '#6B7280', fontSize: '0.95rem', marginBottom: '2.5rem' }}>
        Everything you need to know about delivery timelines, tracking, cancellations, and returns.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', lineHeight: '1.7', color: '#374151' }}>
        {/* Delivery Options */}
        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Clock size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>Shipping Options & Timelines</h2>
          </div>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', color: '#4B5563', fontSize: '0.95rem', paddingLeft: '1.25rem' }}>
            <li>
              <strong>Standard Shipping ({days}-{days + 2} business days):</strong>{' '}
              {!delivery ? (
                'Fast and reliable shipping across India.'
              ) : isFreeDeliveryAll ? (
                'Free on all orders within India.'
              ) : (
                `Free on all orders over ₹${threshold}. Flat ₹${fee} for orders under ₹${threshold}.`
              )}
            </li>
            {delivery?.extraFeeEnabled && (delivery.extraFeeAmount ?? 0) > 0 && (
              <li>
                <strong>{delivery.extraFeeName || 'Handling / Processing Fee'}:</strong> ₹{delivery.extraFeeAmount} per order.
              </li>
            )}
            <li><strong>Order Processing:</strong> Orders placed before 2:00 PM IST are dispatched on the same business day.</li>
          </ul>
        </section>

        {/* Live Order Tracking */}
        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <MapPin size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>Order Tracking</h2>
          </div>
          <p style={{ color: '#4B5563', fontSize: '0.95rem', marginBottom: '1rem' }}>
            Once your package leaves our fulfillment warehouse, you will receive an SMS & Email containing your live tracking link. You can also view real-time tracking anytime from your KickAt account.
          </p>
          <Link href="/orders" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: '#F99205', color: '#fff', padding: '0.6rem 1.25rem', borderRadius: '8px', fontWeight: 600, textDecoration: 'none' }}>
            Track Your Order
          </Link>
        </section>

        {/* Order Cancellations */}
        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <RefreshCw size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>Order Cancellations (No Fee)</h2>
          </div>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', color: '#4B5563', fontSize: '0.95rem', paddingLeft: '1.25rem', margin: 0 }}>
            <li><strong>Before pickup (Placed, Processing, Packed):</strong> Cancel right from your Orders page with no cancellation fee. If a courier booking exists, we confirm cancellation with the courier before completing the cancellation and refunding online payments.</li>
            <li><strong>After pickup (Shipped):</strong> You can still start a cancellation without admin approval. We ask the courier to return the parcel, and your refund begins once it returns to our warehouse. If the courier still comes, please refuse it.</li>
            <li><strong>Out for Delivery:</strong> Online cancellation is closed, but you can refuse the parcel at the door. Online payments are refunded after the parcel returns to us.</li>
            <li><strong>Cash on Delivery (COD):</strong> No cancellation fee and no online refund is required.</li>
          </ul>
        </section>

        {/* Returns Policy (uses live returnWindowDays from store settings) */}
        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <RefreshCw size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>
              {returnWindowDays ? `${returnWindowDays}-Day Return Policy` : 'Return Policy'}
            </h2>
          </div>
          <p style={{ color: '#4B5563', fontSize: '0.95rem', marginBottom: '1rem' }}>
            {returnWindowDays
              ? `Eligible products (such as leashes, collars, harnesses, toys, grooming tools, and feeders) can be returned within ${returnWindowDays} day${returnWindowDays === 1 ? '' : 's'} of delivery. For hygiene and safety, pet food, treats, chews, shampoos, dry baths, and aquarium liquid medicines are non-returnable. If a cancelled shipped order is delivered anyway, you can request a return within this window.`
              : 'Eligible products (such as leashes, collars, harnesses, toys, grooming tools, and feeders) can be returned within the active return window shown on your order. For hygiene and safety, pet food, treats, chews, shampoos, dry baths, and aquarium liquid medicines are non-returnable. If a cancelled shipped order is delivered anyway, you can request a return within this window.'}
          </p>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Link href="/returns" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: '#111C24', color: '#fff', padding: '0.6rem 1.25rem', borderRadius: '8px', fontWeight: 600, textDecoration: 'none' }}>
              Initiate a Return
            </Link>
            <Link href="/faq" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: '#fff', color: '#111C24', border: '1px solid #D1D5DB', padding: '0.6rem 1.25rem', borderRadius: '8px', fontWeight: 600, textDecoration: 'none' }}>
              View Return FAQs
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
