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

export function LoadingScreen({ brand = 'TallyCup', message = 'Loading...' }) {
  return (
    <main className="page page-center">
      <div className="panel panel-narrow center-text panel-animate" role="status" aria-live="polite">
        <BrandBadge label={brand} />
        <div className="skeleton-stack" aria-hidden="true">
          <div className="skeleton-bar skeleton-title" />
          <div className="skeleton-bar skeleton-line" />
          <div className="skeleton-bar skeleton-card" />
        </div>
        <div className="spinner" aria-hidden="true" />
        <p className="muted small-mb">{message}</p>
      </div>
    </main>
  );
}
