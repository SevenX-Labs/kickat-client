import Link from 'next/link';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function ProductNotFound() {
  return (
    <div style={{ padding: '6rem 1rem', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
      <div style={{
        width: '64px',
        height: '64px',
        borderRadius: '50%',
        background: '#FEE2E2',
        color: '#DC2626',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 1.5rem',
      }}>
        <AlertCircle size={32} />
      </div>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1A1612', marginBottom: '0.75rem' }}>
        Product Not Found
      </h1>
      <p style={{ fontSize: '0.95rem', color: '#78746D', marginBottom: '2rem', lineHeight: 1.5 }}>
        The pet essential you are looking for might have been moved, sold out, or does not exist.
      </p>
      <Link href="/category">
        <Button
          variant="primary"
          // The button's own orange is only defined on the account pages
          style={{ backgroundColor: '#F99205' }}
          icon={<ArrowLeft size={16} />}
        >
          Explore Products
        </Button>
      </Link>
    </div>
  );
}
