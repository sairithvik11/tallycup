import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandBadge, LoadingScreen } from '../components/Brand.jsx';
import { CountUp } from '../components/Effects.jsx';

export default function StaffHome() {
  const navigate = useNavigate();
  const [staff, setStaff] = useState(null);
  const [stats, setStats] = useState({ stampsMarked: 0, rewardsRedeemed: 0, totalMarked: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/staff-auth/my-stats')
      .then((data) => {
        if (!active) return;
        setStaff(data.staff);
        setStats(data.stats);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Please log in as staff to continue.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    try {
      await apiRequest('/api/staff-auth/logout', { method: 'POST' });
    } catch {
      // Redirect even if logout request fails
    }
    navigate(staff?.cafeSlug ? `/staff-login/${staff.cafeSlug}` : '/', { replace: true });
  }

  if (loading) {
    return <LoadingScreen brand="TallyCup Staff" message="Loading your staff page..." />;
  }

  if (error || !staff) {
    return (
      <main className="page page-center">
        <div className="panel panel-narrow center-text">
          <BrandBadge label="TallyCup Staff" />
          <h1>Not logged in</h1>
          <p className="muted">
            Open the staff login link shared by your cafe owner to sign in.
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
      <div className="panel panel-narrow center-text panel-animate">
        <BrandBadge label="TallyCup Staff" />
        <h1>Hi, {staff.name}</h1>
        <p className="muted">
          Signed in for <strong>{staff.cafeName}</strong> ({staff.username})
        </p>

        <section className="stats-grid" aria-label="Your activity counts">
          <div className="stat-card">
            <div className="stat-value"><CountUp value={stats.stampsMarked} /></div>
            <div className="stat-label">Stamps</div>
          </div>
          <div className="stat-card">
            <div className="stat-value"><CountUp value={stats.rewardsRedeemed} /></div>
            <div className="stat-label">Rewards</div>
          </div>
          <div className="stat-card">
            <div className="stat-value"><CountUp value={stats.totalMarked} /></div>
            <div className="stat-label">Total</div>
          </div>
        </section>

        <div className="reward-pill" style={{ marginTop: 20 }}>
          You are logged in! Just scan any customer&apos;s QR code with your normal phone
          camera to add a stamp or redeem a reward — no PIN needed.
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={handleLogout}
        >
          Log Out
        </button>
      </div>
    </main>
  );
}
