import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandBadge, LoadingScreen } from '../components/Brand.jsx';
import { ConfettiBurst, triggerHaptic } from '../components/Effects.jsx';

function saveToken(slug, token) {
  if (!slug || !token) return;
  try {
    window.localStorage.setItem(`tallycup_card_${slug}`, token);
  } catch {
    // Ignore storage errors
  }
}

export default function CustomerCard() {
  const { token } = useParams();

  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [justStampedIdx, setJustStampedIdx] = useState(null);
  const [resetAnimKey, setResetAnimKey] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const prevCardRef = useRef(null);

  const loadCard = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const data = await apiRequest(`/api/cards/${encodeURIComponent(token)}`);
        const nextCard = data.card;
        const prev = prevCardRef.current;

        if (prev) {
          if (nextCard.totalRewards > prev.totalRewards) {
            setResetAnimKey((k) => k + 1);
            setConfettiKey((k) => k + 1);
            setJustStampedIdx(null);
            setToast('Reward redeemed! Fresh card started.');
            triggerHaptic([30, 50, 30]);
          } else if (nextCard.stamps > prev.stamps) {
            const stampedIndex = Math.min(nextCard.stamps, nextCard.stampsNeeded) - 1;
            setJustStampedIdx(stampedIndex);
            setToast(nextCard.isFull ? 'Card full! Reward ready!' : 'New stamp added!');
            triggerHaptic(35);
            if (nextCard.isFull) {
              setConfettiKey((k) => k + 1);
            }
          }
        } else if (nextCard.isFull) {
          setConfettiKey((k) => k + 1);
        }

        prevCardRef.current = nextCard;
        setCard(nextCard);
        saveToken(nextCard.cafeSlug, nextCard.cardToken);
      } catch (err) {
        setError(err.message || 'Could not load your stamp card.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (justStampedIdx === null) return undefined;
    const timer = setTimeout(() => setJustStampedIdx(null), 900);
    return () => clearTimeout(timer);
  }, [justStampedIdx]);

  useEffect(() => {
    loadCard();
  }, [loadCard]);

  // Auto-refresh when the customer returns to this tab after staff stamps their card
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        loadCard({ silent: true });
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [loadCard]);

  if (loading) {
    return <LoadingScreen message="Loading your stamp card..." />;
  }

  if (error || !card) {
    return (
      <main className="page page-center">
        <div className="panel panel-narrow center-text">
          <BrandBadge />
          <h1>Card not found</h1>
          <p className="muted">{error || 'This stamp card link is invalid.'}</p>
          <Link to="/" className="btn btn-secondary btn-full">
            Go Home
          </Link>
        </div>
      </main>
    );
  }

  const circles = Array.from({ length: card.stampsNeeded }, (_, idx) => idx < card.stamps);

  return (
    <main className="page page-center">
      <div className="panel panel-narrow center-text panel-animate">
        <ConfettiBurst activeKey={confettiKey} />
        <BrandBadge />
        {toast && (
          <div className="stamp-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}
        <h1>{card.cafeName}</h1>
        <p className="card-owner">
          Hi, <strong>{card.name}</strong> <span className="muted-inline">({card.phoneMasked})</span>
        </p>

        <div className={`reward-banner ${card.isFull ? 'reward-banner-ready' : ''}`}>
          {card.isFull ? (
            <>
              <div className="reward-banner-title">Reward ready!</div>
              <div>
                Show your QR code to staff to claim: <strong>{card.rewardText}</strong>
              </div>
            </>
          ) : (
            <>
              <div className="reward-banner-title">
                {card.remaining} {card.remaining === 1 ? 'stamp' : 'stamps'} to go
              </div>
              <div>
                Reward: <strong>{card.rewardText}</strong>
              </div>
            </>
          )}
        </div>

        <div
          key={resetAnimKey}
          className={card.stampsNeeded <= 5 ? 'stamps-grid-compact' : 'stamps-grid'}
          aria-label={`${Math.min(card.stamps, card.stampsNeeded)} of ${card.stampsNeeded} stamps collected`}
        >
          {circles.map((filled, idx) => {
            const isNew = justStampedIdx === idx && filled;
            const cls = [
              'stamp-circle',
              filled ? 'stamp-filled' : '',
              isNew ? 'stamp-thump' : resetAnimKey > 0 ? 'stamp-reset' : 'stamp-enter',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={idx}
                className={cls}
                style={{ '--i': idx }}
                aria-hidden="true"
              >
                {filled ? '✓' : idx + 1}
              </div>
            );
          })}
        </div>

        <p className="stamp-progress">
          {Math.min(card.stamps, card.stampsNeeded)} / {card.stampsNeeded} stamps collected
        </p>

        <div className="card-qr-box">
          <img
            src={card.qrDataUrl}
            alt={`Stamp QR code for ${card.name}`}
            className="qr-image qr-enter"
          />
          <p className="poster-cta">Show this QR code to staff to earn a stamp</p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={() => loadCard({ silent: true })}
          disabled={refreshing}
        >
          {refreshing ? 'Refreshing...' : 'Refresh Card'}
        </button>

        {card.totalRewards > 0 && (
          <p className="hint">
            Rewards redeemed so far: <strong>{card.totalRewards}</strong>
          </p>
        )}

        <p className="hint">
          Save or bookmark this page — this phone remembers your card automatically.
        </p>
      </div>
    </main>
  );
}
