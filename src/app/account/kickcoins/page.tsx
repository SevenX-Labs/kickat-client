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
type RewardTab = 'all' | 'waiting' | 'revealed';

function getCardStatusBadge(card: PublicScratchCard): { label: string; bg: string; color: string } {
  if (card.status === 'UNSCRATCHED') return { label: 'Ready to scratch', bg: '#FEF3C7', color: '#B45309' };
  if (card.status === 'EXPIRED') return { label: 'Card expired', bg: '#F1F5F9', color: '#64748B' };
  if (card.status === 'REVOKED' || card.coinStatus === 'REVOKED') return { label: 'Removed', bg: '#FEF2F2', color: '#991B1B' };
  if (card.coinStatus === 'USABLE') return { label: 'Ready to use', bg: '#ECFDF5', color: '#15803D' };
  if (card.coinStatus === 'LOCKED') return { label: 'Locked (return window)', bg: '#EFF6FF', color: '#1D4ED8' };
  if (card.coinStatus === 'EXPIRED') return { label: 'Expired', bg: '#F1F5F9', color: '#64748B' };
  return { label: 'Pending delivery', bg: '#FFF7ED', color: '#C2410C' };
}

export default function KickCoinsAccountPage() {
  const [summary, setSummary] = useState<KickCoinsSummary | null>(null);
  const [allCards, setAllCards] = useState<PublicScratchCard[]>([]);
  const [rewardTab, setRewardTab] = useState<RewardTab>('all');
  const [history, setHistory] = useState<KickCoinsHistoryItem[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<PublicScratchCard | null>(null);

  const loadSummary = useCallback(async () => {
    setError(null);
    try {
      const [res, cardsRes] = await Promise.all([
        kickcoinsService.getSummary(),
        kickcoinsService.getCards().catch(() => [] as PublicScratchCard[]),
      ]);
      setSummary(res);
      setAllCards(cardsRes.length > 0 ? cardsRes : res.unscratchedCards || []);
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

      {/* Always-visible Rewards & Scratch Cards Section */}
      {(() => {
        const waitingCards = allCards.filter((c) => c.status === 'UNSCRATCHED');
        const revealedCards = allCards.filter((c) => c.status !== 'UNSCRATCHED');
        const sortedAll = [...waitingCards, ...revealedCards];
        const displayedCards =
          rewardTab === 'waiting'
            ? waitingCards
            : rewardTab === 'revealed'
              ? revealedCards
              : sortedAll;

        return (
          <section
            aria-label="Rewards and scratch cards"
            style={{
              borderRadius: 18,
              padding: 16,
              background: '#FFFFFF',
              border: '1px solid #EFE7DA',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="#F99205" />
                <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#111C24' }}>
                  Rewards &amp; Scratch Cards
                </h2>
                {waitingCards.length > 0 && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: '#FEF3C7',
                      color: '#B45309',
                    }}
                  >
                    {waitingCards.length} waiting
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(
                  [
                    { id: 'all', label: `All (${allCards.length})` },
                    { id: 'waiting', label: `Waiting (${waitingCards.length})` },
                    { id: 'revealed', label: `Revealed (${revealedCards.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRewardTab(t.id)}
                    style={{
                      minHeight: 34,
                      padding: '5px 11px',
                      borderRadius: 999,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: rewardTab === t.id ? '1px solid #F99205' : '1px solid #E2D8C7',
                      background: rewardTab === t.id ? '#FFF5E0' : '#FFFFFF',
                      color: rewardTab === t.id ? '#B45309' : '#475569',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {displayedCards.length === 0 ? (
              <div
                style={{
                  borderRadius: 16,
                  padding: '24px 16px',
                  background: '#FAF7F2',
                  border: '1px dashed #E5D4B8',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <KickCoinIcon size={40} />
                <div style={{ fontWeight: 700, color: '#111C24', fontSize: '0.94rem' }}>
                  {rewardTab === 'waiting'
                    ? 'No scratch cards waiting'
                    : rewardTab === 'revealed'
                      ? 'No revealed cards yet'
                      : 'Your scratch cards will appear here'}
                </div>
                <p style={{ margin: 0, fontSize: '0.84rem', color: '#64748B', maxWidth: 360 }}>
                  {switchedOff
                    ? 'KickCoins is currently paused. Existing cards and coins remain safely saved here.'
                    : 'Place an eligible order to receive a scratch card and start collecting KickCoins.'}
                </p>
                {!switchedOff && (
                  <Link
                    href="/shop"
                    style={{
                      marginTop: 4,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      minHeight: 40,
                      padding: '8px 18px',
                      borderRadius: 12,
                      background: '#F99205',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      textDecoration: 'none',
                    }}
                  >
                    <ShoppingBag size={16} /> Shop now
                  </Link>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 12 }}>
                {displayedCards.map((card) => {
                  const isWaiting = card.status === 'UNSCRATCHED';
                  const isTopCard = card.status === 'SCRATCHED' && (card.coinsAmount ?? 0) >= 1000;
                  const badge = getCardStatusBadge(card);

                  if (isWaiting) {
                    return (
                      <div
                        key={card.id}
                        style={{
                          borderRadius: 18,
                          padding: 16,
                          background: 'linear-gradient(145deg, #FFD46F 0%, #F99205 60%, #D97200 100%)',
                          border: '1.5px solid #E08304',
                          boxShadow: '0 8px 20px rgba(249, 146, 5, 0.22)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 10,
                          color: '#FFFFFF',
                          minHeight: 168,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <KickCoinIcon size={30} />
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, background: 'rgba(17,28,36,0.22)', padding: '3px 8px', borderRadius: 999 }}>
                            {card.daysLeft === 1 ? '1 day left' : `${card.daysLeft}d left`}
                          </span>
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.2 }}>
                            KickCoins Scratch Card
                          </div>
                          <div style={{ fontSize: '0.76rem', opacity: 0.92, marginTop: 3 }}>
                            Tap to scratch &amp; reveal
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveCard(card)}
                          style={{
                            minHeight: 40,
                            borderRadius: 11,
                            border: 'none',
                            background: '#111C24',
                            color: '#FFFFFF',
                            fontWeight: 700,
                            fontSize: '0.84rem',
                            cursor: 'pointer',
                          }}
                        >
                          Scratch now
                        </button>
                      </div>
                    );
                  }

                  const isMuted = card.status === 'EXPIRED' || card.status === 'REVOKED' || card.coinStatus === 'REVOKED';
                  return (
                    <div
                      key={card.id}
                      style={{
                        borderRadius: 18,
                        padding: 16,
                        background: isTopCard
                          ? 'linear-gradient(155deg, #FFFDF4 0%, #FFE6A3 100%)'
                          : isMuted
                            ? '#F8FAFC'
                            : '#FFFBF5',
                        border: isTopCard
                          ? '1.5px solid #D97706'
                          : isMuted
                            ? '1px solid #E2E8F0'
                            : '1px solid #EFE7DA',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                        minHeight: 168,
                        opacity: isMuted ? 0.78 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <KickCoinIcon size={28} glow={isTopCard} />
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: 999,
                            background: badge.bg,
                            color: badge.color,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div>
                        {card.coinsAmount !== null ? (
                          <div style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', fontWeight: 800, fontSize: '1.15rem', color: '#111C24' }}>
                            {card.coinsAmount.toLocaleString('en-IN')} KickCoins
                          </div>
                        ) : (
                          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#64748B' }}>
                            Unopened Card
                          </div>
                        )}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                        {card.scratchedAt
                          ? `Scratched ${new Date(card.scratchedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
                          : `Issued ${new Date(card.issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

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

      {/* Removed duplicate empty state — Rewards & Scratch Cards section above handles empty cards cleanly */}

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

