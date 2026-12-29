import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandMark } from '../components/Brand.jsx';

export default function OwnerAuth({ mode }) {
  const isSignup = mode === 'signup';
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: '',
    password: '',
    name: '',
    rewardText: '',
    stampsNeeded: '8',
    pin: '',
  });
  const [error, setError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const endpoint = isSignup ? '/api/auth/signup' : '/api/auth/login';
      const body = isSignup
        ? {
            email: form.email,
            password: form.password,
            name: form.name,
            rewardText: form.rewardText,
            stampsNeeded: Number(form.stampsNeeded),
            pin: form.pin,
          }
        : {
            email: form.email,
            password: form.password,
          };

      await apiRequest(endpoint, { method: 'POST', body });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not complete request.');
      setErrorKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page page-center">
      <div className="panel panel-narrow panel-animate">
        <div className="panel-top">
          <Link to="/" className="brand-link">
            <BrandMark />
            <span>TallyCup</span>
          </Link>
        </div>

        <h1>{isSignup ? 'Set up your cafe' : 'Owner log in'}</h1>
        <p className="muted">
          {isSignup
            ? 'Create your stamp card and printable counter QR code.'
            : 'Sign in to view your cafe dashboard and QR code.'}
        </p>

        {error && (
          <div key={errorKey} className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form">
          {isSignup && (
            <>
              <label className="field">
                <span>Cafe or restaurant name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="e.g. Bean & Leaf Cafe"
                  value={form.name}
                  onChange={update('name')}
                />
              </label>

              <label className="field">
                <span>Reward when card is full</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="e.g. Free regular coffee"
                  value={form.rewardText}
                  onChange={update('rewardText')}
                />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Stamps needed (3–20)</span>
                  <input
                    type="number"
                    required
                    min={3}
                    max={20}
                    step={1}
                    value={form.stampsNeeded}
                    onChange={update('stampsNeeded')}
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
                    placeholder="123456"
                    value={form.pin}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        pin: e.target.value.replace(/\D/g, '').slice(0, 6),
                      }))
                    }
                  />
                </label>
              </div>
              <p className="field-help">
                Share this 6-digit PIN only with staff who stamp cards at the counter.
              </p>
            </>
          )}

          <label className="field">
            <span>Owner email</span>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="owner@yourcafe.com"
              value={form.email}
              onChange={update('email')}
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              required
              minLength={isSignup ? 8 : 1}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
              value={form.password}
              onChange={update('password')}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? isSignup
                ? 'Creating cafe...'
                : 'Logging in...'
              : isSignup
                ? 'Create Cafe & Open Dashboard'
                : 'Log In'}
          </button>
        </form>

        <p className="switch-link">
          {isSignup ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <>
              New to TallyCup? <Link to="/signup">Create a cafe account</Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
