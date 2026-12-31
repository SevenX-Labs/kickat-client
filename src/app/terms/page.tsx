import Link from 'next/link';
import { ArrowLeft, Scale, FileCheck, ShoppingBag, ShieldAlert } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service | KickAt',
  description: 'Review the terms and conditions governing the use of KickAt pet e-commerce platform.',
};

export default function TermsPage() {
  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '3rem 1.5rem 6rem', minHeight: '70vh' }}>
      <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#F99205', fontWeight: 600, marginBottom: '2rem', textDecoration: 'none' }}>
        <ArrowLeft size={18} /> Back to Home
      </Link>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <Scale size={36} color="#F99205" />
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#111C24' }}>Terms of Service</h1>
      </div>
      <p style={{ color: '#6B7280', fontSize: '0.95rem', marginBottom: '2.5rem' }}>
        Last updated: September 2026
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', lineHeight: '1.7', color: '#374151' }}>
        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <FileCheck size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>1. Agreement to Terms</h2>
          </div>
          <p style={{ color: '#4B5563', fontSize: '0.95rem' }}>
            By accessing or purchasing from KickAt, you agree to be bound by these Terms of Service. If you do not agree with any part of these terms, please refrain from using our services.
          </p>
        </section>

        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <ShoppingBag size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>2. Product Listings & Pricing</h2>
          </div>
          <p style={{ color: '#4B5563', fontSize: '0.95rem' }}>
            All product specifications, pricing, and availability are subject to change without notice. We make every effort to display accurate images and details of our pet products. Prices are listed in INR (₹) inclusive of applicable taxes.
          </p>
        </section>

        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <ShieldAlert size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>3. User Conduct & Accounts</h2>
          </div>
          <p style={{ color: '#4B5563', fontSize: '0.95rem' }}>
            You are responsible for maintaining the confidentiality of your account password and restricting access to your device. KickAt reserves the right to cancel orders or terminate accounts if unauthorized activity is suspected.
          </p>
        </section>

        <section style={{ background: '#F9FAFB', padding: '1.5rem', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <FileCheck size={20} color="#111C24" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111C24' }}>4. Cancellations, Returns & Refunds</h2>
          </div>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', color: '#4B5563', fontSize: '0.95rem', paddingLeft: '1.25rem', margin: 0 }}>
            <li>
              <strong>Before pickup (Pending, Placed, Processing, Packed):</strong> Orders can be cancelled with no cancellation fee. If a courier booking already exists, we confirm cancellation with the courier first before completing the cancellation and refunding online payments.
            </li>
            <li>
              <strong>After pickup (Shipped):</strong> Cancellation starts a return request with the courier without requiring approval. Online payment refunds begin once the parcel returns to our warehouse. If the courier still arrives, please refuse the delivery.
            </li>
            <li>
              <strong>Out for Delivery:</strong> Online cancellation is no longer available. You may refuse the parcel at your doorstep; online payments are refunded after the parcel returns to us.
            </li>
            <li>
              <strong>Delivered orders:</strong> Eligible returnable products may be returned within the active return window configured on our store. For hygiene and safety, pet food, treats, chews, shampoos, dry baths, and aquarium liquid medicines are non-returnable.
            </li>
            <li>
              <strong>Cash on Delivery (COD):</strong> No cancellation fee applies and no online refund is needed for cancelled COD orders. Refunds for eligible delivered COD returns are processed via bank/UPI after warehouse quality check.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
