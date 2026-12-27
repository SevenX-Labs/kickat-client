"use client";

import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/** Only for a page that has no saved copy yet and cannot be made, for example while the API is down */
export default function PageError({ unstable_retry }: { unstable_retry: () => void }) {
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
        This Page Could Not Load
      </h1>
      <p style={{ fontSize: '0.95rem', color: '#78746D', marginBottom: '2rem', lineHeight: 1.5 }}>
        Something went wrong on our side. Please try again in a moment.
      </p>
      <Button
        variant="primary"
        // The button's own orange is only defined on the account pages
        style={{ backgroundColor: '#F99205' }}
        icon={<RotateCcw size={16} />}
        onClick={() => unstable_retry()}
      >
        Try Again
      </Button>
    </div>
  );
}
