import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { triggerHaptic } from './Effects.jsx';

export function getCafeInitials(name = 'TC') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TC';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function isLowEndDevice() {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  return cores <= 4 || mem <= 4;
}

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

// Deterministic hand-stamped ink tilt so every circle looks slightly unique
export function getStampTilt(idx) {
  const angles = [-7, 5, -4, 8, -6, 3, -8, 6, -3, 7, -5, 4, -7, 6, -4, 5, -8, 3, -6, 7];
  return angles[idx % angles.length];
}

const SPLATTER_FULL = [
  { x: -34, y: -26, r: 4.5 },
  { x: -42, y: -4, r: 3 },
  { x: -28, y: 26, r: 4 },
  { x: 0, y: -38, r: 3.5 },
  { x: 30, y: -28, r: 4.5 },
  { x: 42, y: 6, r: 3.2 },
  { x: 26, y: 28, r: 4 },
  { x: -8, y: 36, r: 3 },
  { x: 14, y: -32, r: 2.8 },
  { x: -16, y: -34, r: 2.6 },
];

const SPLATTER_LIGHT = [
  { x: -32, y: -24, r: 4 },
  { x: 32, y: -24, r: 4 },
  { x: 34, y: 18, r: 3.5 },
  { x: -28, y: 24, r: 3.5 },
  { x: 0, y: -36, r: 3 },
];

/**
 * Rolling odometer counter for stamp progress ("1 -> 2").
 * Pure transform + opacity, zero layout shift.
 */
export function RollingNumber({ value }) {
  const [state, setState] = useState({ current: value, prev: null, key: 0 });
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      setState({ current: value, prev: null, key: 0 });
      return undefined;
    }
    setState((s) => {
      if (s.current === value) return s;
      return { current: value, prev: s.current, key: s.key + 1 };
    });
    return undefined;
  }, [value]);

  if (state.prev === null || prefersReducedMotion()) {
    return <span className="roll-num">{state.current}</span>;
  }

  return (
    <span className="roll-num-wrap" key={state.key}>
      <span className="roll-num-old">{state.prev}</span>
      <span className="roll-num-new">{state.current}</span>
    </span>
  );
}

/**
 * Scene 2: Realistic wooden-handled rubber stamper timeline.
 * Overlay is strictly pointer-events: none so staff are NEVER blocked.
 */
export default function StamperScene({
  activeKey,
  targetEl,
  cardEl,
  cafeName,
  compact = false,
  onImpact,
  onComplete,
}) {
  const dimRef = useRef(null);
  const stamperRef = useRef(null);
  const shadowRef = useRef(null);
  const ringRef = useRef(null);
  const splattersRef = useRef(null);
  const badgeRef = useRef(null);
  const tlRef = useRef(null);

  const initials = getCafeInitials(cafeName);
  const splatters = isLowEndDevice() || compact ? SPLATTER_LIGHT : SPLATTER_FULL;

  const callbacksRef = useRef({ onImpact, onComplete });
  callbacksRef.current = { onImpact, onComplete };

  useLayoutEffect(() => {
    if (!activeKey) return undefined;

    const dim = dimRef.current;
    const stamper = stamperRef.current;
    const shadow = shadowRef.current;
    const ring = ringRef.current;
    const splatWrap = splattersRef.current;
    const badge = badgeRef.current;

    if (!dim || !stamper || !targetEl) {
      callbacksRef.current.onImpact?.();
      callbacksRef.current.onComplete?.();
      return undefined;
    }

    // Reduced motion: instant impact + simple fade badge
    if (prefersReducedMotion()) {
      callbacksRef.current.onImpact?.();
      triggerHaptic(30);
      const t = setTimeout(() => callbacksRef.current.onComplete?.(), 500);
      return () => clearTimeout(t);
    }

    // Helper: compute exact circle center relative to viewport
    function getTargetCenter() {
      const r = targetEl.getBoundingClientRect();
      return {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        size: r.width,
      };
    }

    const initialPos = getTargetCenter();
    const scaleFactor = compact ? 0.72 : 1;

    // Reset starting states
    const ctx = gsap.context(() => {
      gsap.set(dim, { opacity: 0 });
      gsap.set([shadow, ring, badge], {
        x: initialPos.cx,
        y: initialPos.cy,
      });
      gsap.set(shadow, { opacity: 0, scale: 2.1 });
      gsap.set(ring, { opacity: 0, scale: 0.65 });
      gsap.set(badge, { opacity: 0, scale: 0.5, y: initialPos.cy - 10 });

      const splatNodes = splatWrap ? splatWrap.querySelectorAll('.ink-splat') : [];
      gsap.set(splatNodes, { x: initialPos.cx, y: initialPos.cy, opacity: 0, scale: 0.3 });

      // Stamper base sits at local (0, 0); transformOrigin at rubber base bottom
      gsap.set(stamper, {
        x: initialPos.cx + (compact ? 130 : 210),
        y: initialPos.cy - (compact ? 170 : 270),
        rotation: 26,
        scaleX: scaleFactor,
        scaleY: scaleFactor,
        opacity: 0,
        transformOrigin: '50% 100%',
      });

      const tl = gsap.timeline({
        onComplete: () => {
          if (cardEl) {
            gsap.to(cardEl, {
              rotateX: 0,
              x: 0,
              y: 0,
              duration: 0.28,
              ease: 'power2.out',
              clearProps: 'rotateX,transformPerspective',
            });
          }
          callbacksRef.current.onComplete?.();
        },
      });
      tlRef.current = tl;

      const dDim = compact ? 0.14 : 0.22;
      const dFly = compact ? 0.24 : 0.38;
      const dPause = compact ? 0.08 : 0.14;
      const dSlam = compact ? 0.09 : 0.12;
      const dLift = compact ? 0.2 : 0.3;

      // 1. Screen dims slightly & card tilts back like lying on a counter
      tl.to(dim, { opacity: compact ? 0.22 : 0.42, duration: dDim, ease: 'power2.out' }, 0);
      if (cardEl) {
        tl.to(
          cardEl,
          {
            rotateX: compact ? 6 : 11,
            transformPerspective: 950,
            transformOrigin: '50% 50%',
            duration: dDim + 0.1,
            ease: 'power2.out',
          },
          0
        );
      }

      // 2. Wooden stamper flies in from top-right; shadow tightens & sharpens
      tl.to(
        stamper,
        {
          opacity: 1,
          x: () => getTargetCenter().cx + (compact ? 8 : 14),
          y: () => getTargetCenter().cy - (compact ? 42 : 68),
          rotation: -4,
          duration: dFly,
          ease: 'power3.out',
        },
        0.04
      ).to(
        shadow,
        {
          x: () => getTargetCenter().cx,
          y: () => getTargetCenter().cy,
          opacity: 0.28,
          scale: 1.55,
          duration: dFly,
          ease: 'power2.out',
        },
        0.06
      );

      // 3. Lifts slightly, pauses briefly in anticipation, then SLAMS down
      tl.to(stamper, {
        y: () => getTargetCenter().cy - (compact ? 56 : 86),
        rotation: -6,
        duration: dPause,
        ease: 'power1.out',
      })
        .to(
          shadow,
          {
            scale: 1.75,
            opacity: 0.22,
            duration: dPause,
          },
          '<'
        )
        // Slam straight onto exact circle center!
        .to(stamper, {
          x: () => getTargetCenter().cx,
          y: () => getTargetCenter().cy,
          rotation: 0,
          duration: dSlam,
          ease: 'power4.in',
        })
        .to(
          shadow,
          {
            x: () => getTargetCenter().cx,
            y: () => getTargetCenter().cy,
            opacity: 0.58,
            scale: 0.92,
            duration: dSlam,
            ease: 'power4.in',
          },
          '<'
        );

      // 4. IMPACT: squash, card shake, ink splatter, expanding ring, vibrate!
      tl.add(() => {
        const pos = getTargetCenter();
        gsap.set(ring, { x: pos.cx, y: pos.cy });
        gsap.set(badge, { x: pos.cx, y: pos.cy - 22 });
        if (splatNodes.length) {
          gsap.set(splatNodes, { x: pos.cx, y: pos.cy });
        }
        callbacksRef.current.onImpact?.();
        triggerHaptic(compact ? 25 : 42);
      });

      // Stamper rubber squash
      tl.to(stamper, {
        scaleX: scaleFactor * 1.18,
        scaleY: scaleFactor * 0.78,
        duration: 0.07,
        ease: 'power2.out',
      });

      // Card shake
      if (cardEl) {
        tl.to(
          cardEl,
          {
            keyframes: [
              { x: -6, y: 3, duration: 0.04 },
              { x: 6, y: -2, duration: 0.04 },
              { x: -4, y: 2, duration: 0.04 },
              { x: 3, y: -1, duration: 0.035 },
              { x: 0, y: 0, duration: 0.04 },
            ],
            ease: 'none',
          },
          '<'
        );
      }

      // Ink ring ripple
      tl.fromTo(
        ring,
        { opacity: 0.9, scale: 0.7 },
        { opacity: 0, scale: compact ? 2.1 : 2.6, duration: 0.44, ease: 'power2.out' },
        '<'
      );

      // Ink splatter droplets
      splatters.forEach((sp, i) => {
        const node = splatNodes[i];
        if (!node) return;
        tl.to(
          node,
          {
            x: () => getTargetCenter().cx + sp.x * (compact ? 0.75 : 1),
            y: () => getTargetCenter().cy + sp.y * (compact ? 0.75 : 1),
            scale: 1,
            opacity: 0.85,
            duration: 0.22,
            ease: 'power3.out',
          },
          '<'
        ).to(
          node,
          {
            opacity: 0,
            scale: 0.4,
            duration: 0.24,
            ease: 'power1.in',
          },
          '<+0.18'
        );
      });

      // 5. Stamper rebounds & lifts away to reveal uneven ink stamp
      tl.to(
        stamper,
        {
          scaleX: scaleFactor,
          scaleY: scaleFactor,
          duration: 0.09,
          ease: 'power2.out',
        },
        '<+0.07'
      )
        .to(stamper, {
          x: () => getTargetCenter().cx + (compact ? 110 : 185),
          y: () => getTargetCenter().cy - (compact ? 160 : 250),
          rotation: 22,
          opacity: 0,
          duration: dLift,
          ease: 'power2.in',
        })
        .to(
          shadow,
          {
            opacity: 0,
            scale: 2.1,
            duration: dLift * 0.85,
          },
          '<'
        )
        .to(
          dim,
          {
            opacity: 0,
            duration: compact ? 0.2 : 0.32,
            ease: 'power2.out',
          },
          '<'
        )
        // 6. "+1 Stamp!" bounces up
        .fromTo(
          badge,
          { opacity: 0, scale: 0.5, y: () => getTargetCenter().cy - 12 },
          {
            opacity: 1,
            scale: 1,
            y: () => getTargetCenter().cy - (compact ? 42 : 58),
            duration: 0.32,
            ease: 'back.out(2.2)',
          },
          '<+0.02'
        )
        .to(
          badge,
          {
            opacity: 0,
            y: () => getTargetCenter().cy - (compact ? 64 : 84),
            duration: 0.28,
            ease: 'power2.in',
          },
          '+=0.35'
        );
    });

    return () => {
      tlRef.current?.kill();
      if (cardEl) {
        gsap.set(cardEl, { rotateX: 0, x: 0, y: 0, clearProps: 'rotateX,transformPerspective' });
      }
      ctx.revert();
    };
  }, [activeKey]);

  if (!activeKey) return null;

  return (
    <div className="stamper-overlay no-print" aria-hidden="true">
      {/* Screen dim */}
      <div ref={dimRef} className="stamper-dim" />

      {/* Tightening shadow on the target circle */}
      <div ref={shadowRef} className="stamper-shadow" />

      {/* Expanding ink ring ripple */}
      <div ref={ringRef} className="stamper-ring" />

      {/* Ink splatter droplets */}
      <div ref={splattersRef} className="stamper-splatters">
        {splatters.map((sp, i) => (
          <span
            key={i}
            className="ink-splat"
            style={{ width: `${sp.r * 2}px`, height: `${sp.r * 2}px` }}
          />
        ))}
      </div>

      {/* Wooden-handled rubber stamper (inline SVG, base sits at bottom center) */}
      <div ref={stamperRef} className="stamper-tool">
        <svg viewBox="0 0 110 156" width="110" height="156">
          <defs>
            <linearGradient id="tcWoodKnob" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6f3f21" />
              <stop offset="32%" stopColor="#ba7d4c" />
              <stop offset="68%" stopColor="#8c532c" />
              <stop offset="100%" stopColor="#4f2b14" />
            </linearGradient>
            <linearGradient id="tcWoodBase" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5e3319" />
              <stop offset="35%" stopColor="#b07343" />
              <stop offset="70%" stopColor="#804a26" />
              <stop offset="100%" stopColor="#472410" />
            </linearGradient>
            <linearGradient id="tcBrass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8a6523" />
              <stop offset="38%" stopColor="#f2d388" />
              <stop offset="72%" stopColor="#c4953b" />
              <stop offset="100%" stopColor="#6e4f17" />
            </linearGradient>
            <linearGradient id="tcRubber" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3c2a24" />
              <stop offset="75%" stopColor="#1f1512" />
              <stop offset="100%" stopColor="#8f3218" />
            </linearGradient>
          </defs>
          {/* Top rounded wooden knob */}
          <ellipse cx="55" cy="30" rx="25" ry="24" fill="url(#tcWoodKnob)" />
          <ellipse cx="47" cy="21" rx="8" ry="6" fill="#dfb081" opacity="0.45" />
          {/* Handle neck */}
          <path
            d="M 41 48 C 44 64, 43 78, 36 92 L 74 92 C 67 78, 66 64, 69 48 Z"
            fill="url(#tcWoodKnob)"
          />
          {/* Brass ferrule ring */}
          <rect x="33" y="90" width="44" height="10" rx="4" fill="url(#tcBrass)" />
          {/* Wooden stamp mount block */}
          <rect x="14" y="99" width="82" height="32" rx="8" fill="url(#tcWoodBase)" />
          <rect x="20" y="103" width="70" height="5" rx="2.5" fill="#dfa974" opacity="0.3" />
          {/* Dark rubber die pad (tipped with cafe ink) */}
          <rect x="17" y="130" width="76" height="17" rx="4" fill="url(#tcRubber)" />
          <rect x="20" y="144" width="70" height="7" rx="3" fill="#a84a28" />
          {/* Subtle embossed cafe mark hint */}
          <text
            x="55"
            y="120"
            textAnchor="middle"
            fill="#f7e7d4"
            fontSize="11"
            fontWeight="800"
            letterSpacing="1"
            opacity="0.85"
          >
            {initials}
          </text>
        </svg>
      </div>

      {/* "+1 Stamp!" bounce badge */}
      <div ref={badgeRef} className="stamper-plus-badge">
        +1 Stamp!
      </div>
    </div>
  );
}
