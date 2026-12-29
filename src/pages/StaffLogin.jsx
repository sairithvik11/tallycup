import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandBadge, LoadingScreen } from '../components/Brand.jsx';

export default function StaffLogin() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const nextPath = searchParams.get('next');
  const safeNext =
    nextPath && nextPath.startsWith('/staff/') ? nextPath : '/staff-home';

  const [cafe, setCafe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [errorKey, setErrorKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    Promise.all([
      apiRequest(`/api/staff-auth/cafe/${encodeURIComponent(slug)}`),
      apiRequest('/api/staff-auth/me').catch(() => null),
    ])
      .then(([cafeData, meData]) => {
        if (!active) return;
        setCafe(cafeData.cafe);
        if (meData?.staff && meData.staff.cafeSlug === cafeData.cafe.slug) {
          navigate(safeNext, { replace: true });
        }
      })
      .catch((err) => {
        if (active) setLoadError(err.message || 'Cafe not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, navigate, safeNext]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      await apiRequest('/api/staff-auth/login', {
        method: 'POST',
        body: { cafeSlug: slug, username, password },
      });
      navigate(safeNext, { replace: true });
    } catch (err) {
      setFormError(err.message || 'Could not log in.');
      setErrorKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingScreen brand="TallyCup Staff" message="Loading staff login..." />;
  }

  if (loadError || !cafe) {
    return (
      <main className="page page-center">
        <div className="panel panel-narrow center-text">
          <BrandBadge label="TallyCup Staff" />
          <h1>Staff login not found</h1>
          <p className="muted">
            {loadError || 'Ask your cafe owner for the correct staff login link.'}
          </p>
          <Link to="/" className="btn btn-secondary btn-full">
            Go Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page page-center">
      <div className="panel panel-narrow panel-animate">
        <div className="center-text">
          <BrandBadge label="TallyCup Staff" />
          <h1>Staff Log In</h1>
          <p className="muted">
            Sign in to stamp and redeem cards for <strong>{cafe.name}</strong>.
          </p>
        </div>

        {formError && (
          <div key={errorKey} className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form">
          <label className="field">
            <span>Username</span>
            <input
              type="text"
              required
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              placeholder="e.g. rahul"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().trim())}
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Your staff password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log In'}
          </button>
        </form>

        <p className="hint center-text">
          Ask your cafe owner if you need a staff username or password reset.
        </p>
      </div>
    </main>
  );
}
