import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandBadge, LoadingScreen } from '../components/Brand.jsx';
import { ConfettiBurst, shouldCelebrateOnce, triggerHaptic } from '../components/Effects.jsx';
import StamperScene, {
  RollingNumber,
  getCafeInitials,
  getStampTilt,
} from '../components/StamperScene.jsx';
import DevToolbar from '../components/DevToolbar.jsx';
import { RedeemEnvelopeSwap } from '../components/EnvelopeIntro.jsx';

export default function StaffAction() {
  const { token } = useParams();

  const [card, setCard] = useState(null);
  const [staffSession, setStaffSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [staffName, setStaffName] = useState(() => {
    try {
      return window.localStorage.getItem('tallycup_staff_name') || '';
    } catch {
      return '';
    }
  });
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [justStampedIdx, setJustStampedIdx] = useState(null);
  const [resetAnimKey, setResetAnimKey] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [introWaveDone, setIntroWaveDone] = useState(false);
  const [stamperKey, setStamperKey] = useState(0);
  const [stamperTargetIdx, setStamperTargetIdx] = useState(null);
  const [showRedeemSwap, setShowRedeemSwap] = useState(false);
  const [redeemSwapKey, setRedeemSwapKey] = useState(0);
  const cardPanelRef = useRef(null);
  const circleRefs = useRef([]);

  useEffect(() => {
    if (justStampedIdx === null) return undefined;
    const timer = setTimeout(() => setJustStampedIdx(null), 550);
    return () => clearTimeout(timer);
  }, [justStampedIdx]);

  useEffect(() => {
    if (!card || introWaveDone) return undefined;
    const totalMs = Math.min(card.stampsNeeded, 10) * 40 + 480;
    const timer = setTimeout(() => setIntroWaveDone(true), totalMs);
    return () => clearTimeout(timer);
  }, [card, introWaveDone]);

  const loadCard = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await apiRequest(`/api/staff/cards/${encodeURIComponent(token)}`);
      setCard(data.card);
      setStaffSession(data.staffSession || null);
    } catch (err) {
      setLoadError(err.message || 'Stamp card not found.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadCard();
  }, [loadCard]);

  async function handleStaffLogout() {
    try {
      await apiRequest('/api/staff-auth/logout', { method: 'POST' });
    } catch {
      // Clear local state regardless
    }
    setStaffSession(null);
  }

  async function handleAction(action) {
    if (submitting) return;
    setSuccessMsg('');
    setActionError('');

    if (!staffSession && !/^\d{6}$/.test(pin)) {
      setActionError('Please enter the 6-digit staff PIN.');
      setErrorKey((k) => k + 1);
      triggerHaptic([35, 25, 35]);
      return;
    }

    setSubmitting(true);
    try {
      let body;
      if (staffSession) {
        body = {};
      } else {
        const trimmedStaff = staffName.trim();
        try {
          if (trimmedStaff) {
            window.localStorage.setItem('tallycup_staff_name', trimmedStaff);
          } else {
            window.localStorage.removeItem('tallycup_staff_name');
          }
        } catch {
          // Ignore storage errors
        }
        body = { pin, staffName: trimmedStaff };
      }

      const data = await apiRequest(
        `/api/staff/cards/${encodeURIComponent(token)}/${action}`,
        {
          method: 'POST',
          body,
        }
      );
      setCard(data.card);
      setSuccessMsg(data.message || 'Done!');
      setPin('');

      if (action === 'stamp') {
        const stampedIndex = Math.min(data.card.stamps, data.card.stampsNeeded) - 1;
        setStamperTargetIdx(stampedIndex);
        setStamperKey((k) => k + 1);
        setJustStampedIdx(stampedIndex);
        if (
          data.card.isFull &&
          shouldCelebrateOnce(`staff_${token}_full_${data.card.totalVisits}_${data.card.totalRewards}`)
        ) {
          setConfettiKey((k) => k + 1);
        }
      } else if (action === 'redeem') {
        setJustStampedIdx(null);
        triggerHaptic([25, 40, 25]);
        if (shouldCelebrateOnce(`staff_${token}_redeem_${data.card.totalRewards}`)) {
          setRedeemSwapKey((k) => k + 1);
          setShowRedeemSwap(true);
        } else {
          setResetAnimKey((k) => k + 1);
        }
      }
    } catch (err) {
      setActionError(err.message || 'Could not complete action.');
      setErrorKey((k) => k + 1);
      triggerHaptic([35, 25, 35]);
      if (err.data?.card) {
        setCard(err.data.card);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingScreen brand="TallyCup Staff" variant="card" message="Loading customer card..." />;
  }

  if (loadError || !card) {
    return (
      <main className="page page-center">
        <div className="panel panel-narrow center-text">
          <BrandBadge label="TallyCup Staff" />
          <h1>Card not found</h1>
          <p className="muted">{loadError || 'Invalid QR code.'}</p>
          <Link to="/" className="btn btn-secondary btn-full">
            Go Home
          </Link>
        </div>
      </main>
    );
  }

  const handleStamperComplete = useCallback(() => {
    setStamperKey(0);
    setStamperTargetIdx(null);
  }, []);

  const handleTestStamp = useCallback(() => {
    if (!card) return;
    const idx = Math.min(card.stamps, card.stampsNeeded - 1);
    setStamperTargetIdx(idx);
    setStamperKey((k) => k + 1);
  }, [card]);

  const handleTestReward = useCallback(() => {
    if (!card) return;
    setRedeemSwapKey((k) => k + 1);
    setShowRedeemSwap(true);
  }, [card]);

  const handleRedeemSwapComplete = useCallback(() => {
    setShowRedeemSwap(false);
    setResetAnimKey((k) => k + 1);
  }, []);

  const circles = Array.from({ length: card.stampsNeeded }, (_, idx) => idx < card.stamps);
  const cafeInitials = getCafeInitials(card.cafeName);

  return (
    <main className="page page-center">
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
      <StamperScene
        activeKey={stamperKey}
        targetEl={stamperTargetIdx !== null ? circleRefs.current[stamperTargetIdx] : null}
        cardEl={cardPanelRef.current}
        cafeName={card.cafeName}
        compact
        onComplete={handleStamperComplete}
      />
      <div ref={cardPanelRef} className="panel panel-narrow center-text panel-animate">
        <ConfettiBurst activeKey={confettiKey} />
        <BrandBadge label="TallyCup Staff" />
        <h1>{card.cafeName}</h1>
        <p className="card-owner">
          Customer: <strong>{card.name}</strong>{' '}
          <span className="muted-inline">({card.phoneMasked})</span>
        </p>

        <div className={`reward-banner ${card.isFull ? 'reward-banner-ready' : ''}`}>
          <div className="staff-count">
            <RollingNumber value={Math.min(card.stamps, card.stampsNeeded)} /> / {card.stampsNeeded} stamps
          </div>
          <div>
            {card.isFull ? (
              <>
                Ready to redeem: <strong>{card.rewardText}</strong>
              </>
            ) : (
              <>
                {card.remaining} more to earn <strong>{card.rewardText}</strong>
              </>
            )}
          </div>
        </div>

        <div
          key={resetAnimKey}
          className={card.stampsNeeded <= 5 ? 'stamps-grid-compact' : 'stamps-grid'}
          aria-hidden="true"
        >
          {circles.map((filled, idx) => {
            const isNew = justStampedIdx === idx && filled;
            const cls = [
              'stamp-circle',
              filled ? 'stamp-filled stamp-ink' : '',
              isNew
                ? 'stamp-thump'
                : resetAnimKey > 0
                  ? 'stamp-reset'
                  : !introWaveDone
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
              >
                {filled ? cafeInitials : idx + 1}
              </div>
            );
          })}
        </div>

        {successMsg && (
          <div className="alert alert-ok" role="status">
            {successMsg}
          </div>
        )}
        {actionError && (
          <div key={errorKey} className="alert alert-error" role="alert">
            {actionError}
          </div>
        )}

        {!card.isFull && card.minutesUntilNextStamp > 0 && (
          <div className="alert alert-warn" role="status">
            Already stamped recently. Next stamp allowed in{' '}
            <strong>
              {card.minutesUntilNextStamp}{' '}
              {card.minutesUntilNextStamp === 1 ? 'minute' : 'minutes'}
            </strong>
            .
          </div>
        )}

        <form
          className="form staff-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(card.isFull ? 'redeem' : 'stamp');
          }}
        >
          {staffSession ? (
            <div className="staff-session-bar">
              <span>
                Signed in as <strong>{staffSession.name}</strong>
              </span>
              <span className="staff-session-links">
                <Link to="/staff-home">My Stats</Link>
                <button
                  type="button"
                  className="link-btn"
                  onClick={handleStaffLogout}
                >
                  Log Out
                </button>
              </span>
            </div>
          ) : (
            <>
              <label className="field">
                <span>Staff name (optional)</span>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Rahul"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                />
              </label>

              <label className="field">
                <span>6-digit staff PIN</span>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  placeholder="••••••"
                  className="pin-input"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </label>
            </>
          )}

          {card.isFull ? (
            <button
              type="submit"
              className="btn btn-redeem btn-full"
              disabled={submitting}
            >
              {submitting ? 'Redeeming...' : `Redeem Reward & Reset to 0`}
            </button>
          ) : (
            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting || !card.canStamp}
            >
              {submitting
                ? 'Adding stamp...'
                : card.canStamp
                  ? 'Add 1 Stamp'
                  : 'Cooldown Active (1/hour)'}
            </button>
          )}
        </form>

        {!staffSession && card.cafeSlug && (
          <p className="switch-link">
            Have a staff account?{' '}
            <Link to={`/staff-login/${card.cafeSlug}?next=${encodeURIComponent(`/staff/${token}`)}`}>
              Log in instead
            </Link>
          </p>
        )}

        <p className="hint">
          Max 1 stamp per card per hour. Double taps are safely ignored.
        </p>
      </div>
      <DevToolbar onTestStamp={handleTestStamp} onTestReward={handleTestReward} />
    </main>
  );
}
