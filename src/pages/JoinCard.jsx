import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandBadge, LoadingScreen } from '../components/Brand.jsx';

function getSavedToken(slug) {
  try {
    return window.localStorage.getItem(`tallycup_card_${slug}`) || '';
  } catch {
    return '';
  }
}

function saveToken(slug, token) {
  try {
    window.localStorage.setItem(`tallycup_card_${slug}`, token);
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

export default function JoinCard() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [cafe, setCafe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [savedToken, setSavedToken] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [errorKey, setErrorKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setSavedToken(getSavedToken(slug));

    apiRequest(`/api/join/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (active) setCafe(data.cafe);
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
  }, [slug]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const data = await apiRequest(`/api/join/${encodeURIComponent(slug)}`, {
        method: 'POST',
        body: { name, phone },
      });
      saveToken(slug, data.card.cardToken);
      navigate(`/card/${data.card.cardToken}`, { replace: true });
    } catch (err) {
      setFormError(err.message || 'Could not create your stamp card.');
      setErrorKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingScreen message="Loading cafe stamp card..." />;
  }

  if (loadError) {
    return (
      <main className="page page-center">
        <div className="panel panel-narrow center-text">
          <BrandBadge />
          <h1>Cafe not found</h1>
          <p className="muted">{loadError}</p>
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
          <BrandBadge label="TallyCup Stamp Card" />
          <h1>{cafe.name}</h1>
          <p className="reward-pill">
            Collect <strong>{cafe.stampsNeeded} stamps</strong> →{' '}
            <strong>{cafe.rewardText}</strong>
          </p>
        </div>

        {savedToken && (
          <div className="saved-banner">
            <p className="saved-banner-text">You already have a saved card on this phone.</p>
            <Link to={`/card/${savedToken}`} className="btn btn-primary btn-full">
              Open My Saved Card
            </Link>
          </div>
        )}

        {formError && (
          <div key={errorKey} className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form">
          <label className="field">
            <span>Your name</span>
            <input
              type="text"
              required
              minLength={1}
              maxLength={80}
              autoComplete="name"
              placeholder="e.g. Priya"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="field">
            <span>10-digit phone number</span>
            <input
              type="tel"
              inputMode="numeric"
              required
              pattern="\d{10}"
              maxLength={10}
              autoComplete="tel-national"
              placeholder="9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating your card...' : 'Get My Stamp Card'}
          </button>
        </form>

        <p className="hint center-text">
          No app download needed. Your card opens right in your browser and stays saved on this
          phone.
        </p>
      </div>
    </main>
  );
}
