import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandBadge } from '../components/Brand.jsx';

export default function Home() {
  const [owner, setOwner] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest('/api/auth/me')
      .then((data) => {
        if (active) setOwner(data.cafe);
      })
      .catch(() => {
        if (active) setOwner(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page page-center">
      <div className="panel panel-narrow center-text panel-animate">
        <BrandBadge />
        <h1>Digital stamp cards, without paper or apps.</h1>
        <p className="muted">
          Set up your cafe reward in 1 minute and print one QR code for your counter.
        </p>

        <ol className="feature-list stagger-list">
          <li style={{ '--i': 0 }}>
            <span className="step-dot">1</span>
            <span>Customer scans your counter QR to join</span>
          </li>
          <li style={{ '--i': 1 }}>
            <span className="step-dot">2</span>
            <span>Staff scans their card and enters the PIN</span>
          </li>
          <li style={{ '--i': 2 }}>
            <span className="step-dot">3</span>
            <span>Full card redeems and resets to zero</span>
          </li>
        </ol>

        <div className="stack">
          {!checking && owner ? (
            <Link to="/dashboard" className="btn btn-primary">
              Go to {owner.name} Dashboard
            </Link>
          ) : (
            <>
              <Link to="/signup" className="btn btn-primary">
                Create Cafe Account
              </Link>
              <Link to="/login" className="btn btn-secondary">
                Owner Log In
              </Link>
            </>
          )}
        </div>

        <p className="hint">
          Customers join by scanning the QR code on your cafe counter.
        </p>
      </div>
    </main>
  );
}
