import React from 'react';

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8Z" />
        <path d="M16 9h2a2.5 2.5 0 0 1 0 5h-2" />
        <circle cx="10.5" cy="13" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

export function BrandBadge({ label = 'TallyCup' }) {
  return (
    <div className="brand">
      <BrandMark />
      <span>{label}</span>
    </div>
  );
}

export function LoadingScreen({
  brand = 'TallyCup',
  message = 'Loading...',
  variant = 'default',
}) {
  if (variant === 'dashboard') {
    return (
      <main className="page" role="status" aria-live="polite" aria-label={message}>
        <div className="dashboard-wrap">
          <div className="dash-header">
            <div style={{ flex: 1 }}>
              <BrandBadge label={brand} />
              <div className="skeleton-bar skeleton-heading" />
              <div className="skeleton-bar skeleton-sub" />
            </div>
          </div>
          <div className="stats-grid" aria-hidden="true">
            <div className="stat-card"><div className="skeleton-bar skeleton-stat" /></div>
            <div className="stat-card"><div className="skeleton-bar skeleton-stat" /></div>
            <div className="stat-card"><div className="skeleton-bar skeleton-stat" /></div>
          </div>
          <div className="panel" aria-hidden="true">
            <div className="skeleton-stack">
              <div className="skeleton-bar skeleton-title" />
              <div className="skeleton-bar skeleton-qr" />
              <div className="skeleton-bar skeleton-line" />
            </div>
          </div>
          <p className="muted center-text small-mb">{message}</p>
        </div>
      </main>
    );
  }

  if (variant === 'card') {
    return (
      <main className="page page-center" role="status" aria-live="polite" aria-label={message}>
        <div className="panel panel-narrow center-text">
          <BrandBadge label={brand} />
          <div className="skeleton-stack" aria-hidden="true">
            <div className="skeleton-bar skeleton-title" />
            <div className="skeleton-bar skeleton-line" />
            <div className="skeleton-bar skeleton-card" />
            <div className="skeleton-circles">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="skeleton-bar skeleton-dot" />
              ))}
            </div>
            <div className="skeleton-bar skeleton-qr" />
          </div>
          <p className="muted small-mb">{message}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="page page-center" role="status" aria-live="polite" aria-label={message}>
      <div className="panel panel-narrow center-text">
        <BrandBadge label={brand} />
        <div className="skeleton-stack" aria-hidden="true">
          <div className="skeleton-bar skeleton-title" />
          <div className="skeleton-bar skeleton-line" />
          <div className="skeleton-bar skeleton-card" />
        </div>
        <p className="muted small-mb">{message}</p>
      </div>
    </main>
  );
}
