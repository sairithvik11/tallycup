import React, { useEffect, useState } from 'react';

const CONFETTI_PIECES = [
  { tx: -92, ty: -88, rot: -210, color: '#a84a28', delay: 0, w: 9, h: 5 },
  { tx: -68, ty: -116, rot: 180, color: '#eab308', delay: 30, w: 8, h: 8 },
  { tx: -42, ty: -128, rot: -160, color: '#166534', delay: 15, w: 10, h: 5 },
  { tx: -18, ty: -138, rot: 220, color: '#f97316', delay: 45, w: 7, h: 7 },
  { tx: 14, ty: -134, rot: -195, color: '#eab308', delay: 10, w: 9, h: 5 },
  { tx: 40, ty: -124, rot: 240, color: '#a84a28', delay: 35, w: 8, h: 8 },
  { tx: 66, ty: -112, rot: -230, color: '#166534', delay: 20, w: 10, h: 5 },
  { tx: 94, ty: -86, rot: 195, color: '#f97316', delay: 50, w: 7, h: 7 },
  { tx: -108, ty: -58, rot: -145, color: '#22c55e', delay: 40, w: 8, h: 5 },
  { tx: 106, ty: -60, rot: 170, color: '#eab308', delay: 25, w: 8, h: 5 },
  { tx: -54, ty: -72, rot: 135, color: '#f59e0b', delay: 55, w: 6, h: 6 },
  { tx: 52, ty: -70, rot: -135, color: '#22c55e', delay: 5, w: 6, h: 6 },
];

export function ConfettiBurst({ activeKey }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!activeKey) return undefined;
    setShow(true);
    const timer = setTimeout(() => setShow(false), 950);
    return () => clearTimeout(timer);
  }, [activeKey]);

  if (!show) return null;

  return (
    <div className="confetti-layer no-print" aria-hidden="true" key={activeKey}>
      {CONFETTI_PIECES.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            backgroundColor: p.color,
            width: `${p.w}px`,
            height: `${p.h}px`,
            '--tx': `${p.tx}px`,
            '--ty': `${p.ty}px`,
            '--rot': `${p.rot}deg`,
            '--delay': `${p.delay}ms`,
          }}
        />
      ))}
    </div>
  );
}

export function shouldCelebrateOnce(eventKey) {
  if (!eventKey) return false;
  try {
    const key = `tc_celebrate_${eventKey}`;
    if (window.sessionStorage.getItem(key) === '1') {
      return false;
    }
    window.sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return true;
  }
}

export function CountUp({ value, duration = 450 }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(target);
      return undefined;
    }

    if (target === 0) {
      setDisplay(0);
      return undefined;
    }

    let frameId;
    const start = performance.now();

    function step(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * target));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    }

    setDisplay(0);
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return <>{display}</>;
}

export function triggerHaptic(pattern = 25) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration APIs
  }
}
