"use client";

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  ShoppingBag,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import KickCoinIcon from '@/components/kickcoins/KickCoinIcon';
import {
  KickCoinsHistoryItem,
  KickCoinsSummary,
  PublicScratchCard,
  formatCoinsLabel,
  kickcoinsService,
} from '@/services/kickcoinsService';

const ScratchCardModal = dynamic(
  () => import('@/components/kickcoins/ScratchCardModal'),
  { ssr: false },
);

type HistoryFilter = 'all' | 'earned' | 'used' | 'expired';

export default function KickCoinsAccountPage() {
  const [summary, setSummary] = useState<KickCoinsSummary | null>(null);
  const [history, setHistory] = useState<KickCoinsHistoryItem[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<PublicScratchCard | null>(null);

  const loadSummary = useCallback(async () => {
    setError(null);
    try {
      const res = await kickcoinsService.getSummary();
      setSummary(res);
    } catch {
      setError('Could not load your KickCoins right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (f: HistoryFilter) => {
    setHistoryLoading(true);
    try {
      const res = await kickcoinsService.getHistory({ filter: f, page: 1, limit: 30 });
      setHistory(res.items || []);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
    void loadHistory(filter);
  }, [loadSummary, loadHistory, filter]);

  useEffect(() => {
    const refresh = () => {
      void loadSummary();
      void loadHistory(filter);
    };
    window.addEventListener('kickcoins-updated', refresh);
    return () => window.removeEventListener('kickcoins-updated', refresh);
  }, [loadSummary, loadHistory, filter]);

  if (loading) {
    return (
      <div style={{ padding: '48px 20px', textAlign: 'center', color: '#64748B' }}>
        Loading your KickCoins...
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          margin: 16,
          padding: 20,
          borderRadius: 16,
          background: '#FEF2F2',
          border: '1px solid #FECACA',
          color: '#991B1B',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <AlertCircle size={20} />
        <div>
          <p style={{ margin: 0, fontWeight: 700 }}>{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadSummary();
            }}
            style={{
              marginTop: 8,
              padding: '8px 14px',
              borderRadius: 10,
              background: '#111C24',
              color: '#FFFFFF',
              border: 'none',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const usable = summary?.usableCoins ?? 0;
  const pendingTotal = (summary?.pendingCoins ?? 0) + (summary?.lockedCoins ?? 0);
  const cards = summary?.unscratchedCards ?? [];
  const switchedOff = summary && !summary.enabled;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <KickCoinIcon size={32} />
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontFamily: 'var(--font-fraunces), Georgia, serif', color: '#111C24' }}>
            KickCoins
          </h1>
        </div>
        <Link href="/kickcoins" style={{ fontSize: '0.85rem', fontWeight: 700, color: '#B45309', textDecoration: 'underline' }}>
          Rules &amp; FAQ
        </Link>
      </div>

      {switchedOff && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 14,
            background: '#FFF7ED',
            border: '1px solid #FED7AA',
            color: '#9A3412',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          KickCoins is currently paused. Your saved coins remain safe and existing orders will still settle normally.
        </div>
      )}

      {/* Top Balance Card */}
      <div
        style={{
          borderRadius: 20,
          padding: '22px 20px',
          background: 'linear-gradient(135deg, #111C24 0%, #1F3240 100%)',
          color: '#FCFAF6',
          boxShadow: '0 10px 28px rgba(17, 28, 36, 0.16)',
        }}
      >
        <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#FFD36E' }}>
          Usable Balance
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
          <KickCoinIcon size={34} glow />
          <div style={{ fontSize: '1.75rem', fontWeight: 800, fontFamily: 'var(--font-fraunces), Georgia, serif' }}>
            {formatCoinsLabel(usable)}
          </div>
        </div>
        {summary?.nextExpiry ? (
          <div style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', color: '#FFE8A3' }}>
            <Clock size={14} />
            <span>
              Next expiry: {summary.nextExpiry.coins} coins (Rs {summary.nextExpiry.rupees}) on{' '}
              {new Date(summary.nextExpiry.expiresAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
        ) : (
          <div style={{ marginTop: 10, fontSize: '0.84rem', color: 'rgba(252,250,246,0.72)' }}>
            10 KickCoins = Rs 1 at checkout
          </div>
        )}
      </div>

      {/* Pending / Coming after delivery */}
      {pendingTotal > 0 && (
        <div
          style={{
            borderRadius: 16,
            padding: '14px 16px',
            background: '#FFFBF5',
            border: '1px solid #F2DFC2',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: '#7C4A03',
            fontWeight: 600,
            fontSize: '0.9rem',
          }}
        >
          <Sparkles size={18} color="#F99205" />
          <span>
            {pendingTotal.toLocaleString('en-IN')} coins (Rs {pendingTotal / 10}), coming after delivery
          </span>
        </div>
      )}

      {/* Unscratched Cards */}
      {cards.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#111C24' }}>
            Scratch cards waiting ({cards.length})
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 12 }}>
            {cards.map((card) => (
              <div
                key={card.id}
                style={{
                  borderRadius: 16,
                  padding: 16,
                  background: 'linear-gradient(145deg, #FFF5DB 0%, #FFE2A3 100%)',
                  border: '1.5px solid #F6C36B',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <KickCoinIcon size={26} />
                  <span style={{ fontWeight: 800, color: '#111C24', fontSize: '0.95rem' }}>
                    KickCoins Scratch Card
                  </span>
                </div>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#7C4A03' }}>
                  {card.daysLeft === 1 ? '1 day left' : `${card.daysLeft} days left`} to scratch
                </span>
                <button
                  type="button"
                  onClick={() => setActiveCard(card)}
                  style={{
                    minHeight: 44,
                    borderRadius: 12,
                    border: 'none',
                    background: '#F99205',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                  }}
                >
                  Scratch now
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section
        style={{
          borderRadius: 18,
          padding: 16,
          background: '#FFFFFF',
          border: '1px solid #EFE7DA',
        }}
      >
        <h2 style={{ margin: '0 0 12px', fontSize: '0.95rem', fontWeight: 700, color: '#111C24' }}>
          How it works
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, textAlign: 'center' }}>
          {[
            { step: '1', title: 'Order', desc: 'Shop pet essentials' },
            { step: '2', title: 'Scratch', desc: 'Open your card' },
            { step: '3', title: 'Save', desc: 'Use coins at checkout' },
          ].map((item) => (
            <div
              key={item.step}
              style={{
                padding: '12px 8px',
                borderRadius: 14,
                background: '#FAF7F2',
                border: '1px solid #EFE7DA',
              }}
            >
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  background: '#F99205',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 6,
                }}
              >
                {item.step}
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#111C24' }}>{item.title}</div>
              <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: 2 }}>{item.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Empty State */}
      {usable === 0 && pendingTotal === 0 && cards.length === 0 && history.length === 0 && (
        <div
          style={{
            borderRadius: 18,
            padding: '28px 20px',
            background: '#FFFFFF',
            border: '1px solid #EFE7DA',
            textAlign: 'center',
          }}
        >
          <KickCoinIcon size={46} />
          <h3 style={{ margin: '10px 0 4px', color: '#111C24' }}>No KickCoins yet</h3>
          <p style={{ margin: '0 0 14px', color: '#64748B', fontSize: '0.9rem' }}>
            Place an order to receive a scratch card and start saving on your next purchase.
          </p>
          <Link
            href="/shop"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              minHeight: 44,
              padding: '10px 20px',
              borderRadius: 12,
              background: '#F99205',
              color: '#FFFFFF',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            <ShoppingBag size={17} /> Shop now
          </Link>
        </div>
      )}

      {/* History */}
      <section
        style={{
          borderRadius: 18,
          padding: 16,
          background: '#FFFFFF',
          border: '1px solid #EFE7DA',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#111C24' }}>
            History
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'earned', label: 'Earned' },
                { id: 'used', label: 'Used' },
                { id: 'expired', label: 'Expired' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                style={{
                  minHeight: 36,
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: filter === f.id ? '1px solid #F99205' : '1px solid #E2D8C7',
                  background: filter === f.id ? '#FFF5E0' : '#FFFFFF',
                  color: filter === f.id ? '#B45309' : '#475569',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {historyLoading ? (
          <p style={{ fontSize: '0.88rem', color: '#64748B', margin: 0 }}>Loading history...</p>
        ) : history.length === 0 ? (
          <p style={{ fontSize: '0.88rem', color: '#64748B', margin: 0 }}>No activity in this filter yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {history.map((item) => {
              const positive = item.coinsDelta > 0;
              const negative = item.coinsDelta < 0;
              return (
                <li
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '12px 0',
                    borderTop: '1px solid #F3ECE0',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        background: positive ? '#ECFDF5' : negative ? '#FEF2F2' : '#F1F5F9',
                        color: positive ? '#15803D' : negative ? '#B91C1C' : '#475569',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {positive ? (
                        <ArrowDownLeft size={16} />
                      ) : negative ? (
                        <ArrowUpRight size={16} />
                      ) : (
                        <Clock size={15} />
                      )}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#111C24' }}>
                        {item.note || item.type}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                        {new Date(item.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                        {item.orderNumber ? ` · #${item.orderNumber}` : ''}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: '0.86rem',
                      color: positive ? '#15803D' : negative ? '#B91C1C' : '#64748B',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.coinsDelta > 0 ? `+${item.coinsDelta}` : item.coinsDelta} coins
                    {item.coinsDelta !== 0 && (
                      <div style={{ fontSize: '0.74rem', fontWeight: 600, textAlign: 'right' }}>
                        (Rs {Math.abs(item.rupeesDelta)})
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ScratchCardModal
        isOpen={Boolean(activeCard)}
        card={activeCard}
        onClose={() => setActiveCard(null)}
        onScratched={() => {
          void loadSummary();
          void loadHistory(filter);
        }}
      />
    </div>
  );
}

