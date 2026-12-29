import React, { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

function getCafeInitials(name = 'TC') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TC';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Scene 1: 3D Envelope Opening
 * Layers (back to front):
 *   z-index 0: Open top flap (moved behind card once past 90deg)
 *   z-index 1: Envelope back
 *   z-index 2: Stamp card (clipped strictly inside envelope bottom)
 *   z-index 3: Envelope front pocket (hides lower card while closed & sliding)
 *   z-index 4: Closed top flap (before crossing 90deg)
 *   z-index 5: Two-half wax seal with cafe logo/initials
 */
export default function EnvelopeIntro({
  cafeName,
  customerName,
  stamps,
  stampsNeeded,
  rewardText,
  mode = 'full', // 'full' | 'short'
  onCardReveal,
  onComplete,
}) {
  const backdropRef = useRef(null);
  const rigRef = useRef(null);
  const envBodyRef = useRef(null);
  const flapRef = useRef(null);
  const cardProxyRef = useRef(null);
  const sealLeftRef = useRef(null);
  const sealRightRef = useRef(null);
  const crackRef = useRef(null);
  const skipHintRef = useRef(null);
  const tlRef = useRef(null);
  const finishedRef = useRef(false);

  const initials = getCafeInitials(cafeName);
  const isShort = mode === 'short';

  const finishOnce = useRef(() => {});
  finishOnce.current = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    tlRef.current?.kill();
    onCardReveal?.();
    onComplete?.();
  };

  useLayoutEffect(() => {
    finishedRef.current = false;

    const backdrop = backdropRef.current;
    const rig = rigRef.current;
    const envBody = envBodyRef.current;
    const flap = flapRef.current;
    const cardProxy = cardProxyRef.current;
    const sealLeft = sealLeftRef.current;
    const sealRight = sealRightRef.current;
    const crack = crackRef.current;
    const skipHint = skipHintRef.current;

    if (!backdrop || !rig || !envBody || !flap || !cardProxy) {
      finishOnce.current();
      return undefined;
    }

    // Reduced motion: simple clean fade, skip 3D drop/flip
    if (prefersReducedMotion()) {
      const ctx = gsap.context(() => {
        tlRef.current = gsap.timeline({
          onComplete: () => finishOnce.current(),
        });
        tlRef.current
          .set(rig, { opacity: 0 })
          .to(backdrop, { opacity: 0, duration: 0.25, ease: 'power1.out' });
      }, backdrop);
      return () => ctx.revert();
    }

    const ctx = gsap.context(() => {
      // Starting positions
      gsap.set(backdrop, { opacity: 1 });
      gsap.set(flap, {
        transformOrigin: 'top center',
        transformStyle: 'preserve-3d',
        rotateX: 0,
        zIndex: 4,
      });
      gsap.set(cardProxy, {
        y: 225, // Hidden completely below the pocket & bottom edge before rising
        scale: 0.92,
        opacity: 1,
      });
      gsap.set(crack, { opacity: 0, scaleY: 0.1, transformOrigin: 'center center' });
      gsap.set([sealLeft, sealRight], { x: 0, y: 0, rotation: 0, opacity: 1 });
      gsap.set(skipHint, { opacity: 0.7 });

      const tl = gsap.timeline({
        onComplete: () => finishOnce.current(),
      });
      tlRef.current = tl;

      if (isShort) {
        // Short 1.0s repeat-visit version
        gsap.set(rig, { y: 0, rotation: 0, opacity: 1, scale: 0.96 });
        gsap.set([sealLeft, sealRight], { opacity: 0 });
        gsap.set(flap, { rotateX: 90, zIndex: 0 });

        tl.to(flap, {
          rotateX: 180,
          duration: 0.22,
          ease: 'power2.out',
        })
          .to(
            cardProxy,
            {
              y: -78,
              scale: 1,
              duration: 0.42,
              ease: 'power3.out',
            },
            '-=0.1'
          )
          .add(() => {
            onCardReveal?.();
          }, '+=0.02')
          .to(
            [envBody, flap],
            {
              y: 280,
              rotation: 4,
              opacity: 0,
              duration: 0.36,
              ease: 'power2.in',
            },
            '<'
          )
          .to(
            cardProxy,
            {
              y: -115,
              scale: 1.06,
              opacity: 0,
              duration: 0.32,
              ease: 'power2.out',
            },
            '<'
          )
          .to(
            backdrop,
            {
              opacity: 0,
              duration: 0.34,
              ease: 'power2.out',
            },
            '<'
          );
      } else {
        // FULL cinematic Scene 1 (~2.5s)
        // 1. Sealed envelope drops in and bounces (0.5s)
        gsap.set(rig, { y: -380, rotation: -6, opacity: 0, scale: 0.95 });
        tl.to(rig, {
          y: 0,
          rotation: 0,
          opacity: 1,
          scale: 1,
          duration: 0.5,
          ease: 'bounce.out',
        })
          // 2. Wax seal cracks and splits in two (0.3s)
          .to(crack, {
            opacity: 1,
            scaleY: 1,
            duration: 0.08,
            ease: 'power2.out',
          })
          .to(
            sealLeft,
            {
              x: -30,
              y: 14,
              rotation: -28,
              opacity: 0,
              duration: 0.22,
              ease: 'power2.in',
            },
            '>'
          )
          .to(
            sealRight,
            {
              x: 30,
              y: 14,
              rotation: 28,
              opacity: 0,
              duration: 0.22,
              ease: 'power2.in',
            },
            '<'
          )
          .to(
            crack,
            {
              opacity: 0,
              duration: 0.14,
            },
            '<'
          )
          // 3. Top flap swings open in 3D with rotateX; once past 90deg, moves behind card (0.5s)
          .to(flap, {
            rotateX: 90,
            duration: 0.25,
            ease: 'power2.in',
          })
          .set(flap, { zIndex: 0 })
          .to(flap, {
            rotateX: 180,
            duration: 0.25,
            ease: 'power2.out',
          })
          // 4. Card slides UP out of the pocket (0.7s)
          .to(cardProxy, {
            y: -88,
            scale: 1,
            duration: 0.7,
            ease: 'power3.out',
          })
          // 5. Envelope falls away while card grows & reveals real card (0.5s)
          .add(() => {
            onCardReveal?.();
          })
          .to(
            skipHint,
            {
              opacity: 0,
              duration: 0.18,
            },
            '<'
          )
          .to(
            [envBody, flap],
            {
              y: 360,
              rotation: 6,
              opacity: 0,
              duration: 0.5,
              ease: 'power2.in',
            },
            '<'
          )
          .to(
            cardProxy,
            {
              y: -125,
              scale: 1.12,
              opacity: 0,
              duration: 0.42,
              ease: 'power2.out',
            },
            '<'
          )
          .to(
            backdrop,
            {
              opacity: 0,
              duration: 0.48,
              ease: 'power2.out',
            },
            '<'
          );
      }
    }, backdrop);

    return () => ctx.revert();
  }, [isShort, mode]);

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        finishOnce.current();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const previewCount = Math.min(Math.max(stampsNeeded || 8, 3), 10);
  const filledPreview = Math.min(stamps || 0, previewCount);

  return (
    <div
      ref={backdropRef}
      className="env-backdrop no-print"
      role="dialog"
      aria-label={`Opening ${cafeName} stamp card`}
      onClick={() => finishOnce.current()}
    >
      <div ref={rigRef} className="env-rig">
        {/* Layer 0 / 4: 3D Top Flap (starts in front z:4, flips to behind z:0 at 90deg) */}
        <div ref={flapRef} className="env-flap-wrap">
          {/* Outer closed flap face */}
          <svg
            className="env-flap-face env-flap-front"
            viewBox="0 0 340 132"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="tcFlapGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#efe0ca" />
                <stop offset="100%" stopColor="#d4b895" />
              </linearGradient>
            </defs>
            <path
              d="M 8 0 H 332 Q 340 0 335 8 L 178 126 Q 170 132 162 126 L 5 8 Q 0 0 8 0 Z"
              fill="url(#tcFlapGrad)"
              stroke="#b89872"
              strokeWidth="1.5"
            />
          </svg>
          {/* Inner open flap face (visible once rotated past 90deg) */}
          <svg
            className="env-flap-face env-flap-inner"
            viewBox="0 0 340 132"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 8 0 H 332 Q 340 0 335 8 L 178 126 Q 170 132 162 126 L 5 8 Q 0 0 8 0 Z"
              fill="#c5a47d"
              stroke="#a88862"
              strokeWidth="1.5"
            />
            <path
              d="M 24 0 H 316 L 174 108 Q 170 112 166 108 Z"
              fill="#f3e7d6"
              opacity="0.55"
            />
          </svg>
        </div>

        {/* Layer 1 + 2 + 3: Envelope body wrapper (drops away in Step 5) */}
        <div ref={envBodyRef} className="env-body">
          {/* Layer 1: Envelope Back (z:1) */}
          <svg
            className="env-back-svg"
            viewBox="0 0 340 232"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="tcBackGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c9aa84" />
                <stop offset="100%" stopColor="#e2ccb0" />
              </linearGradient>
            </defs>
            <rect
              x="1"
              y="1"
              width="338"
              height="230"
              rx="18"
              fill="url(#tcBackGrad)"
              stroke="#b5946e"
              strokeWidth="1.5"
            />
          </svg>

          {/* Layer 2: Card clip slot (clips strictly at envelope bottom, open upward!) */}
          <div className="env-card-clip" aria-hidden="true">
            <div ref={cardProxyRef} className="env-card-proxy">
              <div className="env-card-brand">
                <span className="env-card-cup">
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8Z" />
                    <path d="M16 9h2a2.5 2.5 0 0 1 0 5h-2" />
                  </svg>
                </span>
                <span>TALLYCUP</span>
              </div>
              <div className="env-card-cafe">{cafeName}</div>
              <div className="env-card-hi">
                {customerName ? `Hi, ${customerName}` : 'Your Stamp Card'}
              </div>
              <div className="env-card-reward">
                {stamps >= stampsNeeded
                  ? `Reward ready: ${rewardText}`
                  : `${Math.max(0, stampsNeeded - stamps)} more → ${rewardText}`}
              </div>
              <div className="env-card-dots">
                {Array.from({ length: previewCount }, (_, i) => (
                  <span
                    key={i}
                    className={`env-card-dot ${i < filledPreview ? 'env-card-dot-on' : ''}`}
                  >
                    {i < filledPreview ? '✓' : i + 1}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Layer 3: Envelope Front Pocket (z:3 — opaque folds mask the lower card) */}
          <svg
            className="env-front-svg"
            viewBox="0 0 340 232"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="tcPocketL" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ecdcc6" />
                <stop offset="100%" stopColor="#d9be9b" />
              </linearGradient>
              <linearGradient id="tcPocketR" x1="1" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e8d6be" />
                <stop offset="100%" stopColor="#d2b48e" />
              </linearGradient>
              <linearGradient id="tcPocketB" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f3e7d5" />
                <stop offset="100%" stopColor="#dfc5a4" />
              </linearGradient>
            </defs>
            {/* Left fold */}
            <path
              d="M 1 18 Q 1 6 12 14 L 170 124 L 12 224 Q 1 230 1 214 Z"
              fill="url(#tcPocketL)"
              stroke="#c4a682"
              strokeWidth="1"
            />
            {/* Right fold */}
            <path
              d="M 339 18 Q 339 6 328 14 L 170 124 L 328 224 Q 339 230 339 214 Z"
              fill="url(#tcPocketR)"
              stroke="#c4a682"
              strokeWidth="1"
            />
            {/* Bottom fold (creates crisp solid pocket front) */}
            <path
              d="M 6 226 L 154 114 Q 170 102 186 114 L 334 226 Q 338 231 322 231 H 18 Q 2 231 6 226 Z"
              fill="url(#tcPocketB)"
              stroke="#bfa07a"
              strokeWidth="1.2"
            />
            {/* Subtle top pocket edge highlight */}
            <path
              d="M 16 218 L 154 115 Q 170 103 186 115 L 324 218"
              fill="none"
              stroke="#fff7eb"
              strokeWidth="1.5"
              opacity="0.7"
            />
          </svg>
        </div>

        {/* Layer 5: Two-half Wax Seal with cafe logo/initials (z:5) */}
        <div className="env-seal-wrap" aria-hidden="true">
          <svg
            ref={sealLeftRef}
            className="env-seal-half"
            viewBox="0 0 80 80"
          >
            <defs>
              <clipPath id="tcSealLeftClip">
                <polygon points="0,0 41,0 37,20 43,39 36,57 41,80 0,80" />
              </clipPath>
              <radialGradient id="tcWaxGrad" cx="35%" cy="32%" r="70%">
                <stop offset="0%" stopColor="#cf5b38" />
                <stop offset="55%" stopColor="#9c3518" />
                <stop offset="100%" stopColor="#691f0b" />
              </radialGradient>
            </defs>
            <g clipPath="url(#tcSealLeftClip)">
              <circle cx="40" cy="40" r="35" fill="url(#tcWaxGrad)" />
              <circle cx="40" cy="40" r="28" fill="none" stroke="#e89a7d" strokeWidth="1.8" opacity="0.65" />
              <text
                x="40"
                y="47"
                textAnchor="middle"
                fill="#fff5ea"
                fontSize="22"
                fontWeight="800"
                fontFamily="system-ui, sans-serif"
                letterSpacing="1"
              >
                {initials}
              </text>
            </g>
          </svg>

          <svg
            ref={sealRightRef}
            className="env-seal-half"
            viewBox="0 0 80 80"
          >
            <defs>
              <clipPath id="tcSealRightClip">
                <polygon points="80,0 41,0 37,20 43,39 36,57 41,80 80,80" />
              </clipPath>
            </defs>
            <g clipPath="url(#tcSealRightClip)">
              <circle cx="40" cy="40" r="35" fill="url(#tcWaxGrad)" />
              <circle cx="40" cy="40" r="28" fill="none" stroke="#e89a7d" strokeWidth="1.8" opacity="0.65" />
              <text
                x="40"
                y="47"
                textAnchor="middle"
                fill="#fff5ea"
                fontSize="22"
                fontWeight="800"
                fontFamily="system-ui, sans-serif"
                letterSpacing="1"
              >
                {initials}
              </text>
            </g>
          </svg>

          {/* Jagged crack flash line */}
          <svg
            ref={crackRef}
            className="env-seal-crack"
            viewBox="0 0 80 80"
          >
            <polyline
              points="41,6 37,20 43,39 36,57 41,74"
              fill="none"
              stroke="#fff4e6"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      <div ref={skipHintRef} className="env-skip-hint">
        Tap anywhere to skip
      </div>
    </div>
  );
}

/**
 * Scene 3 (Redeem Swap): Used full card slides back into the envelope,
 * flap snaps closed & reopens, and a fresh empty (0-stamp) card slides out!
 */
export function RedeemEnvelopeSwap({
  cafeName,
  customerName,
  stampsNeeded,
  rewardText,
  onComplete,
}) {
  const backdropRef = useRef(null);
  const rigRef = useRef(null);
  const envBodyRef = useRef(null);
  const flapRef = useRef(null);
  const usedCardRef = useRef(null);
  const freshCardRef = useRef(null);
  const labelRef = useRef(null);
  const tlRef = useRef(null);
  const finishedRef = useRef(false);

  const initials = getCafeInitials(cafeName);
  const previewCount = Math.min(Math.max(stampsNeeded || 8, 3), 10);

  const finishOnce = useRef(() => {});
  finishOnce.current = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    tlRef.current?.kill();
    onComplete?.();
  };

  useLayoutEffect(() => {
    finishedRef.current = false;
    const backdrop = backdropRef.current;
    const rig = rigRef.current;
    const envBody = envBodyRef.current;
    const flap = flapRef.current;
    const usedCard = usedCardRef.current;
    const freshCard = freshCardRef.current;
    const label = labelRef.current;

    if (!backdrop || !rig || !flap || !usedCard || !freshCard) {
      finishOnce.current();
      return undefined;
    }

    if (prefersReducedMotion()) {
      const ctx = gsap.context(() => {
        gsap.set(rig, { opacity: 0 });
        tlRef.current = gsap.timeline({ onComplete: () => finishOnce.current() });
        tlRef.current.to(backdrop, { opacity: 0, duration: 0.35 });
      }, backdrop);
      return () => ctx.revert();
    }

    const ctx = gsap.context(() => {
      gsap.set(backdrop, { opacity: 0 });
      gsap.set(rig, { y: 60, opacity: 1 });
      gsap.set(flap, { transformOrigin: 'top center', transformStyle: 'preserve-3d', rotateX: 180, zIndex: 0 });
      gsap.set(usedCard, { y: -92, opacity: 1, scale: 1 });
      gsap.set(freshCard, { y: 225, opacity: 1, scale: 0.94 });
      gsap.set(label, { opacity: 0, y: 10 });

      const tl = gsap.timeline({ onComplete: () => finishOnce.current() });
      tlRef.current = tl;

      tl.to(backdrop, { opacity: 1, duration: 0.22 })
        .to(rig, { y: 0, duration: 0.32, ease: 'power3.out' }, '<')
        .to(label, { opacity: 1, y: 0, duration: 0.22 }, '<+0.05')
        // 1. Used full card slides DOWN into the envelope pocket
        .to(usedCard, {
          y: 225,
          scale: 0.92,
          duration: 0.55,
          ease: 'power2.in',
        })
        // 2. Flap closes quickly and snaps back open (card swapped!)
        .to(flap, { rotateX: 90, duration: 0.16, ease: 'power2.in' })
        .set(flap, { zIndex: 4 })
        .to(flap, { rotateX: 0, duration: 0.16, ease: 'power2.out' })
        .to(flap, { rotateX: 90, duration: 0.16, ease: 'power2.in' }, '+=0.12')
        .set(flap, { zIndex: 0 })
        .to(flap, { rotateX: 180, duration: 0.18, ease: 'power2.out' })
        // 3. Fresh empty card slides UP out of the pocket!
        .to(freshCard, {
          y: -88,
          scale: 1,
          duration: 0.58,
          ease: 'back.out(1.2)',
        })
        .add(() => {
          if (label) label.textContent = 'Fresh card ready!';
        }, '<+0.12')
        // 4. Envelope drops away while fresh card fades cleanly to reveal live card
        .to([envBody, flap], {
          y: 320,
          opacity: 0,
          duration: 0.42,
          ease: 'power2.in',
        }, '+=0.28')
        .to(freshCard, { y: -120, scale: 1.08, opacity: 0, duration: 0.38 }, '<')
        .to(label, { opacity: 0, duration: 0.2 }, '<')
        .to(backdrop, { opacity: 0, duration: 0.4 }, '<');
    }, backdrop);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={backdropRef}
      className="env-backdrop no-print"
      role="dialog"
      aria-label="Reward redeemed — issuing fresh card"
      onClick={() => finishOnce.current()}
    >
      <div ref={rigRef} className="env-rig">
        <div ref={flapRef} className="env-flap-wrap">
          <svg className="env-flap-face env-flap-front" viewBox="0 0 340 132" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 8 0 H 332 Q 340 0 335 8 L 178 126 Q 170 132 162 126 L 5 8 Q 0 0 8 0 Z" fill="#dfc5a4" stroke="#b89872" strokeWidth="1.5" />
          </svg>
          <svg className="env-flap-face env-flap-inner" viewBox="0 0 340 132" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 8 0 H 332 Q 340 0 335 8 L 178 126 Q 170 132 162 126 L 5 8 Q 0 0 8 0 Z" fill="#c5a47d" stroke="#a88862" strokeWidth="1.5" />
          </svg>
        </div>

        <div ref={envBodyRef} className="env-body">
          <svg className="env-back-svg" viewBox="0 0 340 232" preserveAspectRatio="none" aria-hidden="true">
            <rect x="1" y="1" width="338" height="230" rx="18" fill="#d4b895" stroke="#b5946e" strokeWidth="1.5" />
          </svg>

          <div className="env-card-clip" aria-hidden="true">
            {/* Used FULL card sliding back in */}
            <div ref={usedCardRef} className="env-card-proxy env-card-stack">
              <div className="env-card-brand"><span>REDEEMED</span></div>
              <div className="env-card-cafe">{cafeName}</div>
              <div className="env-card-hi">{rewardText}</div>
              <div className="env-card-dots">
                {Array.from({ length: previewCount }, (_, i) => (
                  <span key={i} className="env-card-dot env-card-dot-on">{initials}</span>
                ))}
              </div>
            </div>

            {/* Fresh EMPTY card coming out */}
            <div ref={freshCardRef} className="env-card-proxy env-card-stack">
              <div className="env-card-brand"><span>TALLYCUP</span></div>
              <div className="env-card-cafe">{cafeName}</div>
              <div className="env-card-hi">{customerName ? `Fresh card for ${customerName}` : 'Fresh Stamp Card'}</div>
              <div className="env-card-dots">
                {Array.from({ length: previewCount }, (_, i) => (
                  <span key={i} className="env-card-dot">{i + 1}</span>
                ))}
              </div>
            </div>
          </div>

          <svg className="env-front-svg" viewBox="0 0 340 232" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 1 18 Q 1 6 12 14 L 170 124 L 12 224 Q 1 230 1 214 Z" fill="#e6d1b5" stroke="#c4a682" strokeWidth="1" />
            <path d="M 339 18 Q 339 6 328 14 L 170 124 L 328 224 Q 339 230 339 214 Z" fill="#e0c7a6" stroke="#c4a682" strokeWidth="1" />
            <path d="M 6 226 L 154 114 Q 170 102 186 114 L 334 226 Q 338 231 322 231 H 18 Q 2 231 6 226 Z" fill="#f0e1cb" stroke="#bfa07a" strokeWidth="1.2" />
          </svg>
        </div>
      </div>

      <div ref={labelRef} className="env-skip-hint">
        Reward redeemed! Swapping card...
      </div>
    </div>
  );
}
