import Link from 'next/link';
import { Footer } from '@/components/common/Footer';
import KickCoinIcon from '@/components/kickcoins/KickCoinIcon';

export const metadata = {
  title: 'KickCoins Terms & FAQ | KickAt',
  description: 'Simple guide to earning, scratching, expiry, and using KickCoins on KickAt orders.',
};

export default function KickCoinsInfoPage() {
  const ranges = [
    { order: 'Rs 1 to below Rs 200', coins: '10 to 40 KickCoins (Rs 1 to Rs 4)' },
    { order: 'Rs 200 to below Rs 500', coins: '10 to 80 KickCoins (Rs 1 to Rs 8)' },
    { order: 'Rs 500 to below Rs 1,000', coins: '10 to 150 KickCoins (Rs 1 to Rs 15)' },
    { order: 'Rs 1,000 to below Rs 1,500', coins: '10 to 500 KickCoins (Rs 1 to Rs 50)' },
    { order: 'Rs 1,500 or more', coins: '10 to 1,000 KickCoins (Rs 1 to Rs 100)' },
  ];

  return (
    <div style={{ background: '#FAF7F2', minHeight: '100vh' }}>
      <main style={{ maxWidth: 820, margin: '0 auto', padding: '40px 20px 64px' }}>
        <Link href="/account/kickcoins" style={{ fontSize: '0.88rem', fontWeight: 700, color: '#B45309', textDecoration: 'none' }}>
          ← Back to KickCoins
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14, marginBottom: 8 }}>
          <KickCoinIcon size={38} />
          <h1 style={{ margin: 0, fontFamily: 'var(--font-fraunces), Georgia, serif', color: '#111C24', fontSize: '1.9rem' }}>
            KickCoins Terms &amp; FAQ
          </h1>
        </div>
        <p style={{ margin: '0 0 24px', color: '#475569', fontSize: '0.96rem', lineHeight: 1.6 }}>
          10 KickCoins equal Rs 1 off eligible KickAt orders. Amounts vary by card, and most cards give smaller amounts. KickCoins cannot be converted to cash or transferred to another account.
        </p>

        <section style={{ background: '#FFFFFF', border: '1px solid #EFE7DA', borderRadius: 18, padding: 20, marginBottom: 16 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '1.1rem', color: '#111C24' }}>Scratch card ranges</h2>
          <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: '#475569' }}>
            Logged-in customers receive one scratch card per qualifying order (orders placed after KickCoins launches). Amounts are picked once on our server in multiples of 10.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ background: '#FFFBF5', textAlign: 'left', color: '#7C4A03' }}>
                  <th style={{ padding: '10px 12px', borderBottom: '1px solid #EFE7DA' }}>Order amount (before coins, no delivery)</th>
                  <th style={{ padding: '10px 12px', borderBottom: '1px solid #EFE7DA' }}>Possible KickCoins</th>
                </tr>
              </thead>
              <tbody>
                {ranges.map((r) => (
                  <tr key={r.order}>
                    <td style={{ padding: '10px 12px', borderBottom: '1px solid #F3ECE0', color: '#111C24', fontWeight: 600 }}>{r.order}</td>
                    <td style={{ padding: '10px 12px', borderBottom: '1px solid #F3ECE0', color: '#B45309', fontWeight: 700 }}>{r.coins}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ margin: '12px 0 0', fontSize: '0.84rem', color: '#64748B' }}>
            Most cards give amounts in the lower part of the range. A customer can receive 1,000 KickCoins at most 2 times in any 6 months (after that, capped at 500 KickCoins).
          </p>
        </section>

        <section style={{ background: '#FFFFFF', border: '1px solid #EFE7DA', borderRadius: 18, padding: 20, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#111C24' }}>Timing &amp; expiry</h2>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            <strong>When cards arrive:</strong> Cash on Delivery orders get a card right after placement. Online orders get a card after payment is confirmed. Unscratched cards expire after 7 days.
          </p>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            <strong>When coins become usable:</strong> Scratched coins stay pending until delivery, stay locked through the active return window (currently 2 days on KickAt), and then stay usable for 30 days. Coins on orders with an open return stay locked until settled.
          </p>
        </section>

        <section style={{ background: '#FFFFFF', border: '1px solid #EFE7DA', borderRadius: 18, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#111C24' }}>Using coins, cancellations &amp; returns</h2>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            <strong>Using coins:</strong> No minimum balance. Up to 10% of the product amount (after offers and VIP price, without delivery charges), up to 1,000 KickCoins (Rs 100) per order. Final payable must be at least Rs 1. Oldest-expiring coins are used first. Coins cannot be combined with a coupon.
          </p>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.55 }}>
            <strong>Cancellations &amp; returns:</strong> If an order is cancelled, refused, returned to origin, or fully returned, the card or coins from that order are removed, and any coins you used on that order are returned to your wallet (keeping their old expiry, with at least 7 days left). On partial returns, coins earned adjust to the remaining order range&apos;s maximum and the proportional share of used coins is returned.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}

