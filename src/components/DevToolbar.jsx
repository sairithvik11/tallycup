import React from 'react';

export function isDevControlsEnabled() {
  if (typeof window === 'undefined') return false;
  if (import.meta.env.DEV) return true;
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (!isLocal) return false;
  try {
    return new URLSearchParams(window.location.search).get('dev') === '1';
  } catch {
    return false;
  }
}

export default function DevToolbar({
  onReplayEnvelope,
  onTestStamp,
  onTestReward,
  note,
}) {
  if (!isDevControlsEnabled()) return null;

  return (
    <div className="dev-toolbar no-print" aria-label="Developer animation controls">
      <div className="dev-toolbar-label">DEV</div>
      <div className="dev-toolbar-btns">
        <button type="button" className="dev-btn" onClick={onReplayEnvelope}>
          Replay envelope
        </button>
        <button
          type="button"
          className="dev-btn"
          onClick={onTestStamp}
          disabled={!onTestStamp}
          title={onTestStamp ? 'Play Scene 2 stamp animation' : 'Scene 2 coming next'}
        >
          Test stamp
        </button>
        <button
          type="button"
          className="dev-btn"
          onClick={onTestReward}
          disabled={!onTestReward}
          title={onTestReward ? 'Play Scene 3 reward animation' : 'Scene 3 coming next'}
        >
          Test reward
        </button>
      </div>
      {note && <div className="dev-toolbar-note">{note}</div>}
    </div>
  );
}
