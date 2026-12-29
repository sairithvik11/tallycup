import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import gsap from 'gsap';
import { apiRequest } from '../api.js';
import { BrandBadge, LoadingScreen } from '../components/Brand.jsx';
import { ConfettiBurst, shouldCelebrateOnce, triggerHaptic } from '../components/Effects.jsx';
import EnvelopeIntro, { RedeemEnvelopeSwap } from '../components/EnvelopeIntro.jsx';
import DevToolbar from '../components/DevToolbar.jsx';
import StamperScene, {
  RollingNumber,
  getCafeInitials,
  getStampTilt,
} from '../components/StamperScene.jsx';
import CelebrationScene from '../components/CelebrationScene.jsx';

const POLL_INTERVAL_MS = 5000;

function hasSeenEnvelope(token) {
  try {
    return window.localStorage.getItem(`tc_env_seen_${token}`) === '1';
  } catch {
    return false;
  }
}

function markEnvelopeSeen(token) {
  try {
    window.localStorage.setItem(`tc_env_seen_${token}`, '1');
  } catch {
    // Ignore storage errors
  }
}

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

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
  const inFlightRef = useRef(false);
  const cardPanelRef = useRef(null);
  const circleRefs = useRef([]);
  const [introWaveDone, setIntroWaveDone] = useState(false);
  const [waveKey, setWaveKey] = useState(0);

  // Scene 1: 3D Envelope Opening state
  const [showEnvelope, setShowEnvelope] = useState(true);
  const [envelopeMode, setEnvelopeMode] = useState(() =>
    hasSeenEnvelope(token) ? 'short' : 'full'
  );
  const [envelopeKey, setEnvelopeKey] = useState(0);
  const [cardReady, setCardReady] = useState(false);
  const [cardSettled, setCardSettled] = useState(false);

  // Scene 2: The Stamper state
  const [stamperKey, setStamperKey] = useState(0);
  const [stamperTargetIdx, setStamperTargetIdx] = useState(null);
  const [displayStamps, setDisplayStamps] = useState(0);
  const pendingImpactRef = useRef(null);

  // Scene 3: Celebration & Redeem Envelope Swap state
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [qrVisible, setQrVisible] = useState(true);
  const [showRedeemSwap, setShowRedeemSwap] = useState(false);
  const [redeemSwapKey, setRedeemSwapKey] = useState(0);

  const loadCard = useCallback(
    async ({ silent = false, showRefreshing = false } = {}) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;

      if (showRefreshing) {
        setRefreshing(true);
      } else if (!silent) {
        setLoading(true);
      }
      if (!silent) {
        setError('');
      }

      try {
        const data = await apiRequest(`/api/cards/${encodeURIComponent(token)}`);
        const nextCard = data.card;
        const prev = prevCardRef.current;

        // Only animate real state changes — never on first load or unchanged refetch
        if (prev) {
          if (nextCard.totalRewards > prev.totalRewards) {
            setJustStampedIdx(null);
            setDisplayStamps(nextCard.stamps);
            if (shouldCelebrateOnce(`${token}_redeem_${nextCard.totalRewards}`)) {
              setRedeemSwapKey((k) => k + 1);
              setShowRedeemSwap(true);
            } else {
              setResetAnimKey((k) => k + 1);
            }
            setToast('Reward redeemed! Fresh card started.');
            triggerHaptic([25, 40, 25]);
          } else if (nextCard.stamps > prev.stamps) {
            const stampedIndex = Math.min(nextCard.stamps, nextCard.stampsNeeded) - 1;
            const eventKey = `${token}_stamp_${nextCard.totalVisits}_${nextCard.stamps}`;
            if (shouldCelebrateOnce(eventKey)) {
              // Hold visible count until the stamper physically impacts the circle
              pendingImpactRef.current = {
                newStamps: nextCard.stamps,
                stampedIndex,
                isFull: nextCard.isFull,
                totalVisits: nextCard.totalVisits,
                totalRewards: nextCard.totalRewards,
              };
              setStamperTargetIdx(stampedIndex);
              setStamperKey((k) => k + 1);
            } else {
              setDisplayStamps(nextCard.stamps);
            }
          } else if (nextCard.stamps !== prev.stamps) {
            setDisplayStamps(nextCard.stamps);
          }
        } else {
          setDisplayStamps(nextCard.stamps);
        }

        prevCardRef.current = nextCard;
        setCard(nextCard);
        saveToken(nextCard.cafeSlug, nextCard.cardToken);
      } catch (err) {
        if (!silent) {
          setError(err.message || 'Could not load your stamp card.');
        }
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (justStampedIdx === null) return undefined;
    const timer = setTimeout(() => setJustStampedIdx(null), 550);
    return () => clearTimeout(timer);
  }, [justStampedIdx]);

  useEffect(() => {
    if (!card || !cardSettled || introWaveDone) return undefined;
    const totalMs = Math.min(card.stampsNeeded, 10) * 55 + 520;
    const timer = setTimeout(() => setIntroWaveDone(true), totalMs);
    return () => clearTimeout(timer);
  }, [card, cardSettled, introWaveDone]);

  // Grow & settle the real stamp card with a small bounce as the envelope drops away
  useLayoutEffect(() => {
    const el = cardPanelRef.current;
    if (!el || !card) return undefined;

    if (!cardReady) {
      gsap.set(el, { opacity: 0, scale: 0.84, y: 24 });
      return undefined;
    }

    if (prefersReducedMotion()) {
      gsap.fromTo(
        el,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.25,
          ease: 'power1.out',
          onComplete: () => setCardSettled(true),
        }
      );
      return undefined;
    }

    const tween = gsap.fromTo(
      el,
      { opacity: 0, scale: 0.84, y: 24 },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: 0.5,
        ease: 'back.out(1.7)',
        onComplete: () => setCardSettled(true),
      }
    );
    return () => tween.kill();
  }, [cardReady, card ? card.cardToken : '']);

  const handleEnvelopeReveal = useCallback(() => {
    setCardReady(true);
  }, []);

  const handleEnvelopeComplete = useCallback(() => {
    setShowEnvelope(false);
    setCardReady(true);
    setCardSettled(true);
    setIntroWaveDone(false);
    setWaveKey((k) => k + 1);
    markEnvelopeSeen(token);
  }, [token]);

  const handleReplayEnvelope = useCallback(() => {
    setCardReady(false);
    setCardSettled(false);
    setIntroWaveDone(false);
    setEnvelopeMode('full');
    setEnvelopeKey((k) => k + 1);
    setShowEnvelope(true);
  }, []);

  const handleStamperImpact = useCallback(() => {
    const p = pendingImpactRef.current;
    if (!p) return;
    pendingImpactRef.current = null;
    if (!p.isDevPreview) {
      setDisplayStamps(p.newStamps);
    } else {
      setDisplayStamps((curr) => Math.min(p.stampsNeeded, curr + 1));
    }
    setJustStampedIdx(p.stampedIndex);
    setToast(p.isFull ? 'Card full! Reward ready!' : 'New stamp added!');
    if (
      p.isFull &&
      !p.isDevPreview &&
      shouldCelebrateOnce(`${token}_full_${p.totalVisits}_${p.totalRewards}`)
    ) {
      setQrVisible(false);
      setTimeout(() => setCelebrateKey((k) => k + 1), 650);
    }
  }, [token]);

  const handleStamperComplete = useCallback(() => {
    setStamperKey(0);
    setStamperTargetIdx(null);
  }, []);

  const handleCelebrateShine = useCallback(() => {
    setQrVisible(true);
  }, []);

  const handleCelebrateComplete = useCallback(() => {
    setCelebrateKey(0);
    setQrVisible(true);
  }, []);

  const handleRedeemSwapComplete = useCallback(() => {
    setShowRedeemSwap(false);
    setResetAnimKey((k) => k + 1);
    setQrVisible(true);
  }, []);

  // Dev-only preview: animates the stamper onto the next circle without touching the API
  const handleTestStamp = useCallback(() => {
    if (!card || showEnvelope || celebrateKey || showRedeemSwap) return;
    const targetIdx =
      displayStamps < card.stampsNeeded ? displayStamps : card.stampsNeeded - 1;
    if (displayStamps >= card.stampsNeeded) {
      setDisplayStamps(Math.max(0, card.stampsNeeded - 1));
    }
    pendingImpactRef.current = {
      isDevPreview: true,
      stampedIndex: targetIdx,
      stampsNeeded: card.stampsNeeded,
      isFull: targetIdx + 1 >= card.stampsNeeded,
    };
    setStamperTargetIdx(targetIdx);
    setStamperKey((k) => k + 1);
  }, [card, showEnvelope, celebrateKey, showRedeemSwap, displayStamps]);

  // Dev-only preview: fills visually and plays full Scene 3 Celebration
  const handleTestReward = useCallback(() => {
    if (!card || showEnvelope || showRedeemSwap) return;
    setDisplayStamps(card.stampsNeeded);
    setQrVisible(false);
    setCelebrateKey((k) => k + 1);
  }, [card, showEnvelope, showRedeemSwap]);

  useEffect(() => {
    loadCard();
  }, [loadCard]);

  // Light visibility-aware polling so customer sees new stamps without reloading
  useEffect(() => {
    let intervalId = null;

    function stopPolling() {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    function startPolling() {
      stopPolling();
      if (document.visibilityState !== 'visible') return;
      intervalId = setInterval(() => {
        if (document.visibilityState === 'visible') {
          loadCard({ silent: true, showRefreshing: false });
        }
      }, POLL_INTERVAL_MS);
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        loadCard({ silent: true, showRefreshing: false });
        startPolling();
      } else {
        stopPolling();
      }
    }

    startPolling();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadCard]);

  if (loading) {
    return <LoadingScreen variant="card" message="Loading your stamp card..." />;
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

  const shownStamps = Math.min(displayStamps, card.stampsNeeded);
  const shownRemaining = Math.max(0, card.stampsNeeded - shownStamps);
  const shownIsFull = shownStamps >= card.stampsNeeded;
  const circles = Array.from({ length: card.stampsNeeded }, (_, idx) => idx < shownStamps);
  const cafeInitials = getCafeInitials(card.cafeName);

  return (
    <main className="page page-center">
      {showEnvelope && (
        <EnvelopeIntro
          key={envelopeKey}
          cafeName={card.cafeName}
          customerName={card.name}
          stamps={shownStamps}
          stampsNeeded={card.stampsNeeded}
          rewardText={card.rewardText}
          mode={envelopeMode}
          onCardReveal={handleEnvelopeReveal}
          onComplete={handleEnvelopeComplete}
        />
      )}
      {showRedeemSwap && (
        <RedeemEnvelopeSwap
          key={redeemSwapKey}
          cafeName={card.cafeName}
          customerName={card.name}
          stampsNeeded={card.stampsNeeded}
          rewardText={card.rewardText}
          onComplete={handleRedeemSwapComplete}
        />
      )}
      <CelebrationScene
        activeKey={celebrateKey}
        cardEl={cardPanelRef.current}
        circleEls={circleRefs.current}
        rewardText={card.rewardText}
        onShineStart={handleCelebrateShine}
        onComplete={handleCelebrateComplete}
      />
      <StamperScene
        activeKey={stamperKey}
        targetEl={stamperTargetIdx !== null ? circleRefs.current[stamperTargetIdx] : null}
        cardEl={cardPanelRef.current}
        cafeName={card.cafeName}
        onImpact={handleStamperImpact}
        onComplete={handleStamperComplete}
      />
      {toast && (
        <div className="stamp-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
      <div
        ref={cardPanelRef}
        className="panel panel-narrow center-text"
        style={{ opacity: cardReady ? undefined : 0 }}
      >
        <ConfettiBurst activeKey={confettiKey} />
        <BrandBadge />
        <h1>{card.cafeName}</h1>
        <p className="card-owner">
          Hi, <strong>{card.name}</strong> <span className="muted-inline">({card.phoneMasked})</span>
        </p>

        <div className={`reward-banner ${shownIsFull ? 'reward-banner-ready' : ''}`}>
          {shownIsFull ? (
            <>
              <div className="reward-banner-title">Reward ready!</div>
              <div>
                Show your QR code to staff to claim: <strong>{card.rewardText}</strong>
              </div>
            </>
          ) : (
            <>
              <div className="reward-banner-title">
                <RollingNumber value={shownRemaining} />{' '}
                {shownRemaining === 1 ? 'stamp' : 'stamps'} to go
              </div>
              <div>
                Reward: <strong>{card.rewardText}</strong>
              </div>
            </>
          )}
        </div>

        <div
          key={`${resetAnimKey}-${waveKey}`}
          className={card.stampsNeeded <= 5 ? 'stamps-grid-compact' : 'stamps-grid'}
          aria-label={`${shownStamps} of ${card.stampsNeeded} stamps collected`}
        >
          {circles.map((filled, idx) => {
            const isNew = justStampedIdx === idx && filled;
            const isNext = !shownIsFull && idx === shownStamps;
            const cls = [
              'stamp-circle',
              filled ? 'stamp-filled stamp-ink' : '',
              isNext ? 'stamp-next' : '',
              isNew
                ? 'stamp-thump'
                : resetAnimKey > 0
                  ? 'stamp-reset'
                  : cardSettled && !introWaveDone
                    ? 'stamp-enter'
                    : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={idx}
                ref={(el) => {
                  circleRefs.current[idx] = el;
                }}
                className={cls}
                style={{ '--i': idx, '--stamp-rot': `${getStampTilt(idx)}deg` }}
                aria-hidden="true"
              >
                {filled ? cafeInitials : idx + 1}
              </div>
            );
          })}
        </div>

        <p className="stamp-progress">
          <RollingNumber value={shownStamps} /> / {card.stampsNeeded} stamps collected
        </p>

        <div
          className="card-qr-box"
          style={{
            opacity: qrVisible ? 1 : 0,
            transform: qrVisible ? 'scale(1)' : 'scale(0.92)',
            transition: 'opacity 320ms ease, transform 320ms ease',
          }}
        >
          <img
            src={card.qrDataUrl}
            alt={`Stamp QR code for ${card.name}`}
            className={`qr-image ${cardSettled ? 'qr-enter' : ''}`}
          />
          <p className="poster-cta">Show this QR code to staff to earn a stamp</p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={() => loadCard({ silent: true, showRefreshing: true })}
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
      <DevToolbar
        onReplayEnvelope={handleReplayEnvelope}
        onTestStamp={handleTestStamp}
        onTestReward={handleTestReward}
      />
    </main>
  );
}
