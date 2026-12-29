import React, { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import { isLowEndDevice } from './StamperScene.jsx';
import { triggerHaptic } from './Effects.jsx';

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

const COLORS = ['#a84a28', '#eab308', '#166534', '#f59e0b', '#fff5ea', '#c2410c'];

function fireCannons(lowEnd) {
  const count = lowEnd ? 24 : 52;
  const common = {
    colors: COLORS,
    disableForReducedMotion: true,
    ticks: lowEnd ? 110 : 170,
    gravity: 1.05,
    scalar: lowEnd ? 0.85 : 1,
    zIndex: 80,
  };
  confetti({
    ...common,
    particleCount: count,
    angle: 62,
    spread: 58,
    origin: { x: 0.04, y: 0.94 },
  });
  confetti({
    ...common,
    particleCount: count,
    angle: 118,
    spread: 58,
    origin: { x: 0.96, y: 0.94 },
  });
}

function fireBurst(originX, originY, lowEnd) {
  confetti({
    particleCount: lowEnd ? 22 : 46,
    startVelocity: lowEnd ? 26 : 34,
    spread: 360,
    ticks: lowEnd ? 90 : 140,
    gravity: 0.78,
    scalar: lowEnd ? 0.82 : 0.95,
    colors: ['#facc15', '#f59e0b', '#ffffff', '#22c55e', '#ea580c'],
    origin: { x: originX, y: originY },
    disableForReducedMotion: true,
    zIndex: 80,
  });
}

/**
 * Scene 3: Celebration when a stamp card reaches full.
 * 1. Circles light up one by one.
 * 2. Card jumps and spins once.
 * 3. Confetti cannons from both bottom corners + 2 firework bursts.
 * 4. "FREE REWARD UNLOCKED!" ribbon unrolls + bouncing gift box opens.
 * 5. Golden shine sweeps across the card, then reveals the QR code.
 */
export default function CelebrationScene({
  activeKey,
  cardEl,
  circleEls = [],
  rewardText,
  onShineStart,
  onComplete,
}) {
  const overlayRef = useRef(null);
  const ribbonRef = useRef(null);
  const ribbonTextRef = useRef(null);
  const giftRef = useRef(null);
  const giftLidRef = useRef(null);
  const giftGlowRef = useRef(null);
  const shineRef = useRef(null);
  const tlRef = useRef(null);
  const timersRef = useRef([]);
  const finishedRef = useRef(false);

  const callbacksRef = useRef({ onShineStart, onComplete });
  callbacksRef.current = { onShineStart, onComplete };

  const skip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    tlRef.current?.kill();
    try {
      confetti.reset();
    } catch {
      // Ignore
    }
    if (cardEl) {
      gsap.set(cardEl, { x: 0, y: 0, rotation: 0, scale: 1 });
    }
    callbacksRef.current.onShineStart?.();
    callbacksRef.current.onComplete?.();
  };

  useLayoutEffect(() => {
    if (!activeKey) return undefined;
    finishedRef.current = false;
    timersRef.current = [];

    const overlay = overlayRef.current;
    const ribbon = ribbonRef.current;
    const ribbonText = ribbonTextRef.current;
    const gift = giftRef.current;
    const giftLid = giftLidRef.current;
    const giftGlow = giftGlowRef.current;
    const shine = shineRef.current;

    if (!overlay || !ribbon || !gift || !giftLid) {
      callbacksRef.current.onShineStart?.();
      callbacksRef.current.onComplete?.();
      return undefined;
    }

    // Reduced motion: simple clean fade banner
    if (prefersReducedMotion()) {
      const ctx = gsap.context(() => {
        gsap.set(ribbon, { scaleX: 1, opacity: 0 });
        gsap.set(ribbonText, { opacity: 1 });
        gsap.set(gift, { opacity: 0 });
        tlRef.current = gsap.timeline({
          onComplete: () => {
            if (!finishedRef.current) {
              finishedRef.current = true;
              callbacksRef.current.onShineStart?.();
              callbacksRef.current.onComplete?.();
            }
          },
        });
        tlRef.current
          .to(ribbon, { opacity: 1, duration: 0.25 })
          .to(ribbon, { opacity: 0, duration: 0.3 }, '+=1.2');
      }, overlay);
      return () => ctx.revert();
    }

    const lowEnd = isLowEndDevice();
    const validCircles = circleEls.filter(Boolean);

    const ctx = gsap.context(() => {
      gsap.set(overlay, { opacity: 1 });
      gsap.set(ribbon, { scaleX: 0, opacity: 1, transformOrigin: '50% 50%' });
      gsap.set(ribbonText, { opacity: 0, y: 6 });
      gsap.set(gift, { opacity: 0, y: 24, scale: 0.5, transformOrigin: '50% 100%' });
      gsap.set(giftLid, { x: 0, y: 0, rotation: 0, transformOrigin: '10% 90%' });
      gsap.set(giftGlow, { opacity: 0, scale: 0.5 });
      if (shine) {
        gsap.set(shine, { opacity: 0, xPercent: -140 });
      }

      const tl = gsap.timeline({
        onComplete: () => {
          if (!finishedRef.current) {
            finishedRef.current = true;
            if (cardEl) {
              gsap.set(cardEl, { x: 0, y: 0, rotation: 0, scale: 1 });
            }
            callbacksRef.current.onComplete?.();
          }
        },
      });
      tlRef.current = tl;

      // 1. Stamp circles light up one by one
      if (validCircles.length > 0) {
        validCircles.forEach((c) => c.classList.add('stamp-lit'));
        tl.to(validCircles, {
          keyframes: [
            { scale: 1.22, duration: 0.12, ease: 'power2.out' },
            { scale: 1, duration: 0.16, ease: 'power2.in' },
          ],
          stagger: lowEnd ? 0.055 : 0.065,
        });
      }

      // 2. Card jumps and spins once
      if (cardEl) {
        tl.to(cardEl, {
          y: -26,
          scale: 1.03,
          rotation: 180,
          duration: 0.28,
          ease: 'power2.out',
        }).to(cardEl, {
          y: 0,
          scale: 1,
          rotation: 360,
          duration: 0.34,
          ease: 'back.out(1.4)',
          onComplete: () => gsap.set(cardEl, { rotation: 0 }),
        });
      }

      // 3. Confetti cannons from both bottom corners + 2 firework bursts
      tl.add(() => {
        triggerHaptic([35, 45, 35, 45, 50]);
        fireCannons(lowEnd);
        const t1 = setTimeout(() => {
          if (!finishedRef.current) fireBurst(0.28, 0.34, lowEnd);
        }, 380);
        const t2 = setTimeout(() => {
          if (!finishedRef.current) fireBurst(0.72, 0.28, lowEnd);
        }, 720);
        timersRef.current.push(t1, t2);
      }, '-=0.14');

      // 4. "FREE REWARD UNLOCKED!" ribbon unrolls + bouncing gift box opens
      tl.to(
        ribbon,
        {
          scaleX: 1,
          duration: 0.42,
          ease: 'back.out(1.35)',
        },
        '+=0.08'
      )
        .to(
          ribbonText,
          {
            opacity: 1,
            y: 0,
            duration: 0.24,
            ease: 'power2.out',
          },
          '-=0.12'
        )
        .to(
          gift,
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.44,
            ease: 'bounce.out',
          },
          '-=0.22'
        )
        // Quick playful hop before popping open
        .to(gift, {
          y: -12,
          scaleY: 1.08,
          scaleX: 0.94,
          duration: 0.14,
          ease: 'power2.out',
        })
        .to(gift, {
          y: 0,
          scaleY: 0.92,
          scaleX: 1.08,
          duration: 0.1,
          ease: 'power2.in',
        })
        .to(gift, {
          scaleY: 1,
          scaleX: 1,
          duration: 0.12,
          ease: 'power2.out',
        })
        // Gift lid pops open!
        .to(
          giftLid,
          {
            y: -26,
            x: -14,
            rotation: -38,
            duration: 0.34,
            ease: 'back.out(2)',
          },
          '<+0.02'
        )
        .to(
          giftGlow,
          {
            opacity: 0.95,
            scale: 1.35,
            duration: 0.38,
            ease: 'power2.out',
          },
          '<'
        );

      // 5. Hold briefly, then golden shine sweeps across the card & QR appears
      tl.add(() => {
        callbacksRef.current.onShineStart?.();
      }, '+=0.85');

      if (shine) {
        tl.to(shine, { opacity: 0.92, duration: 0.12 }, '<').to(
          shine,
          {
            xPercent: 260,
            duration: 0.68,
            ease: 'power2.inOut',
          },
          '<'
        );
      }

      tl.to(
        overlay,
        {
          opacity: 0,
          duration: 0.34,
          ease: 'power2.out',
        },
        '-=0.22'
      );
    }, overlay);

    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
      validCircles.forEach((c) => c.classList.remove('stamp-lit'));
      tlRef.current?.kill();
      if (cardEl) {
        gsap.set(cardEl, { x: 0, y: 0, rotation: 0, scale: 1 });
      }
      ctx.revert();
    };
  }, [activeKey]);

  useEffect(() => {
    if (!activeKey) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') skip();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeKey]);

  if (!activeKey) return null;

  return (
    <div
      ref={overlayRef}
      className="celebrate-overlay no-print"
      role="status"
      aria-live="polite"
      onClick={skip}
    >
      {/* Golden shine beam positioned over viewport center */}
      <div className="celebrate-shine-track" aria-hidden="true">
        <div ref={shineRef} className="celebrate-shine-beam" />
      </div>

      {/* Bouncing Gift Box (inline SVG) */}
      <div ref={giftRef} className="celebrate-gift" aria-hidden="true">
        <div ref={giftGlowRef} className="celebrate-gift-glow" />
        <svg viewBox="0 0 110 104" width="96" height="90">
          <defs>
            <linearGradient id="tcGiftBox" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d15b33" />
              <stop offset="100%" stopColor="#943215" />
            </linearGradient>
            <linearGradient id="tcGiftRibbon" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Box body */}
          <rect x="18" y="42" width="74" height="54" rx="8" fill="url(#tcGiftBox)" />
          <rect x="48" y="42" width="14" height="54" fill="url(#tcGiftRibbon)" />
          {/* Dark interior hint */}
          <rect x="20" y="42" width="70" height="7" rx="3" fill="#5b1b08" opacity="0.45" />
          {/* Animated lid + bow */}
          <g ref={giftLidRef}>
            <rect x="12" y="28" width="86" height="18" rx="6" fill="#be4e29" />
            <rect x="48" y="28" width="14" height="18" fill="url(#tcGiftRibbon)" />
            {/* Bow loops */}
            <path
              d="M 55 28 C 38 6, 22 14, 34 28 Z"
              fill="#facc15"
              stroke="#ca8a04"
              strokeWidth="1.5"
            />
            <path
              d="M 55 28 C 72 6, 88 14, 76 28 Z"
              fill="#facc15"
              stroke="#ca8a04"
              strokeWidth="1.5"
            />
            <circle cx="55" cy="27" r="6" fill="#fde047" stroke="#ca8a04" strokeWidth="1.5" />
          </g>
        </svg>
      </div>

      {/* Unrolling "FREE REWARD UNLOCKED!" ribbon */}
      <div ref={ribbonRef} className="celebrate-ribbon">
        <div ref={ribbonTextRef} className="celebrate-ribbon-inner">
          <div className="celebrate-ribbon-kicker">FREE REWARD UNLOCKED!</div>
          {rewardText && <div className="celebrate-ribbon-sub">{rewardText}</div>}
        </div>
      </div>

      <div className="celebrate-skip">Tap to continue</div>
    </div>
  );
}
