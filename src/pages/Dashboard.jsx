import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { BrandBadge, LoadingScreen } from '../components/Brand.jsx';
import { CountUp } from '../components/Effects.jsx';

export default function Dashboard() {
  const navigate = useNavigate();

  const [cafe, setCafe] = useState(null);
  const [stats, setStats] = useState({ customers: 0, visits: 0, rewards: 0 });
  const [customers, setCustomers] = useState([]);
  const [showCustomers, setShowCustomers] = useState(false);
  const [staffActivity, setStaffActivity] = useState([]);
  const [staffAccounts, setStaffAccounts] = useState([]);
  const [staffLoginUrl, setStaffLoginUrl] = useState('');
  const [staffForm, setStaffForm] = useState({ name: '', username: '', password: '' });
  const [staffSaving, setStaffSaving] = useState(false);
  const [staffMsg, setStaffMsg] = useState('');
  const [staffError, setStaffError] = useState('');
  const [staffErrorKey, setStaffErrorKey] = useState(0);
  const [staffLinkCopy, setStaffLinkCopy] = useState('idle');
  const [printStatus, setPrintStatus] = useState('idle'); // idle | printing
  const [qr, setQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [settingsForm, setSettingsForm] = useState({
    name: '',
    rewardText: '',
    stampsNeeded: '8',
    pin: '',
  });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saveErrorKey, setSaveErrorKey] = useState(0);
  const [copyStatus, setCopyStatus] = useState('idle'); // idle | copied | failed

  async function loadDashboard() {
    setLoading(true);
    setLoadError('');
    try {
      const [dashData, qrData, custData, staffData, staffAccountsData] = await Promise.all([
        apiRequest('/api/cafe/dashboard'),
        apiRequest('/api/cafe/join-qr'),
        apiRequest('/api/cafe/customers'),
        apiRequest('/api/cafe/staff-activity'),
        apiRequest('/api/cafe/staff'),
      ]);
      setCafe(dashData.cafe);
      setStats(dashData.stats);
      setCustomers(custData.customers || []);
      setStaffActivity(staffData.staff || []);
      setStaffAccounts(staffAccountsData.staff || []);
      setStaffLoginUrl(staffAccountsData.staffLoginUrl || '');
      setQr(qrData);
      setSettingsForm({
        name: dashData.cafe.name,
        rewardText: dashData.cafe.rewardText,
        stampsNeeded: String(dashData.cafe.stampsNeeded),
        pin: '',
      });
    } catch (err) {
      if (err.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setLoadError(err.message || 'Could not load dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Redirect even if logout request fails
    }
    navigate('/login', { replace: true });
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setSaving(true);
    setSaveMessage('');
    setSaveError('');

    try {
      const data = await apiRequest('/api/cafe/settings', {
        method: 'PUT',
        body: {
          name: settingsForm.name,
          rewardText: settingsForm.rewardText,
          stampsNeeded: Number(settingsForm.stampsNeeded),
          pin: settingsForm.pin,
        },
      });
      setCafe(data.cafe);
      setSettingsForm((prev) => ({
        ...prev,
        name: data.cafe.name,
        rewardText: data.cafe.rewardText,
        stampsNeeded: String(data.cafe.stampsNeeded),
        pin: '',
      }));
      const qrData = await apiRequest('/api/cafe/join-qr');
      setQr(qrData);
      setSaveMessage(
        settingsForm.pin
          ? 'Settings and new staff PIN saved.'
          : 'Settings saved.'
      );
    } catch (err) {
      setSaveError(err.message || 'Could not save settings.');
      setSaveErrorKey((k) => k + 1);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    setStaffSaving(true);
    setStaffMsg('');
    setStaffError('');

    try {
      const data = await apiRequest('/api/cafe/staff', {
        method: 'POST',
        body: staffForm,
      });
      setStaffAccounts((prev) => [data.staff, ...prev]);
      setStaffForm({ name: '', username: '', password: '' });
      setStaffMsg(`Staff login created for ${data.staff.name} (${data.staff.username}).`);
    } catch (err) {
      setStaffError(err.message || 'Could not create staff login.');
      setStaffErrorKey((k) => k + 1);
    } finally {
      setStaffSaving(false);
    }
  }

  async function handleDeleteStaff(member) {
    setStaffMsg('');
    setStaffError('');
    try {
      await apiRequest(`/api/cafe/staff/${encodeURIComponent(member.id)}`, {
        method: 'DELETE',
      });
      setStaffAccounts((prev) => prev.filter((m) => m.id !== member.id));
      setStaffMsg(`Removed staff login for ${member.name}.`);
    } catch (err) {
      setStaffError(err.message || 'Could not remove staff account.');
      setStaffErrorKey((k) => k + 1);
    }
  }

  function handlePrintPoster() {
    setPrintStatus('printing');
    window.print();
    setTimeout(() => setPrintStatus('idle'), 900);
  }

  async function handleCopyStaffLink() {
    if (!staffLoginUrl) return;
    try {
      await navigator.clipboard.writeText(staffLoginUrl);
      setStaffLinkCopy('copied');
      setTimeout(() => setStaffLinkCopy('idle'), 2200);
    } catch {
      setStaffLinkCopy('failed');
      setTimeout(() => setStaffLinkCopy('idle'), 3000);
    }
  }

  async function handleCopyLink() {
    if (!qr?.joinUrl) return;
    try {
      await navigator.clipboard.writeText(qr.joinUrl);
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus('idle'), 2200);
    } catch {
      setCopyStatus('failed');
      setTimeout(() => setCopyStatus('idle'), 3000);
    }
  }

  if (loading) {
    return <LoadingScreen variant="dashboard" message="Loading your cafe dashboard..." />;
  }

  if (loadError) {
    return (
      <main className="page page-center">
        <div className="panel panel-narrow center-text">
          <BrandBadge />
          <div className="alert alert-error">{loadError}</div>
          <button type="button" className="btn btn-primary btn-full" onClick={loadDashboard}>
            Try Again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="dashboard-wrap">
        <header className="dash-header no-print">
          <div>
            <BrandBadge />
            <h1>{cafe.name}</h1>
            <p className="muted small-mb">
              {cafe.stampsNeeded} stamps = {cafe.rewardText}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-compact" onClick={handleLogout}>
            Log Out
          </button>
        </header>

        <section className="stats-grid no-print" aria-label="Cafe counts">
          <button
            type="button"
            className={`stat-card stat-card-btn ${showCustomers ? 'stat-card-active' : ''}`}
            onClick={() => setShowCustomers((prev) => !prev)}
            aria-expanded={showCustomers}
          >
            <div className="stat-value"><CountUp value={stats.customers} /></div>
            <div className="stat-label">Customers</div>
            <div className="stat-sublabel">{showCustomers ? 'Hide details' : 'View details'}</div>
          </button>
          <div className="stat-card">
            <div className="stat-value"><CountUp value={stats.visits} /></div>
            <div className="stat-label">Visits</div>
          </div>
          <div className="stat-card">
            <div className="stat-value"><CountUp value={stats.rewards} /></div>
            <div className="stat-label">Rewards</div>
          </div>
        </section>

        <div
          className={`collapsible no-print ${showCustomers ? 'collapsible-open' : ''}`}
          aria-hidden={!showCustomers}
        >
          <div className="collapsible-inner">
            <section className="panel" aria-label="Customer list">
              <h2>Customers ({customers.length})</h2>
              {customers.length === 0 ? (
                <p className="muted small-mb">No customers have joined yet.</p>
              ) : (
                <div className="list-table-wrap">
                  <table className="list-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Stamps</th>
                        <th>Visits</th>
                        <th>Rewards</th>
                        <th>Last Visit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <strong>{c.name}</strong>
                          </td>
                          <td>{c.phone}</td>
                          <td>
                            {Math.min(c.stamps, cafe.stampsNeeded)} / {cafe.stampsNeeded}
                          </td>
                          <td>{c.totalVisits}</td>
                          <td>{c.totalRewards}</td>
                          <td>
                            {c.lastStampedAt
                              ? new Date(c.lastStampedAt).toLocaleDateString()
                              : 'Not stamped yet'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>

        <section className="panel no-print" aria-label="Staff list">
          <h2>Staff Activity</h2>
          <p className="muted">How many stamps and rewards each staff member has marked.</p>
          {staffActivity.length === 0 ? (
            <p className="muted small-mb">No stamps or rewards marked yet.</p>
          ) : (
            <div className="list-table-wrap">
              <table className="list-table">
                <thead>
                  <tr>
                    <th>Staff Name</th>
                    <th>Stamps Marked</th>
                    <th>Rewards</th>
                    <th>Total</th>
                    <th>Last Marked</th>
                  </tr>
                </thead>
                <tbody>
                  {staffActivity.map((s) => (
                    <tr key={s.name || 'Staff'}>
                      <td>
                        <strong>{s.name || 'Staff'}</strong>
                      </td>
                      <td>{s.stampsMarked}</td>
                      <td>{s.rewardsRedeemed}</td>
                      <td>{s.totalMarked}</td>
                      <td>
                        {s.lastActionAt
                          ? new Date(s.lastActionAt).toLocaleDateString()
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {stats.customers === 0 && (
          <div className="empty-state no-print" role="status">
            No customers yet! Print or share the QR poster below so your first regular can join.
          </div>
        )}

        <section className="panel print-poster print-poster-live panel-animate" aria-label="Printable join QR code">
          <div className="qr-poster-inner">
            <BrandBadge label="TallyCup Stamp Card" />
            <h2 className="poster-cafe">{cafe.name}</h2>
            <p className="poster-reward">
              Collect <strong>{cafe.stampsNeeded} stamps</strong> to get{' '}
              <strong>{cafe.rewardText}</strong>
            </p>

            {qr?.qrDataUrl && (
              <img
                src={qr.qrDataUrl}
                alt={`Join QR code for ${cafe.name}`}
                className="qr-image qr-enter"
              />
            )}

            <p className="poster-cta">Scan with your phone camera to join — no app needed!</p>
            {qr?.joinUrl && <p className="join-url">{qr.joinUrl}</p>}

            <div className="button-row no-print">
              <button
                type="button"
                className={`btn btn-primary ${printStatus === 'printing' ? 'btn-pop' : ''}`}
                onClick={handlePrintPoster}
              >
                {printStatus === 'printing' ? 'Opening print...' : 'Print QR Poster'}
              </button>
              <button
                type="button"
                className={`btn btn-secondary ${copyStatus === 'copied' ? 'btn-pop' : ''}`}
                onClick={handleCopyLink}
              >
                {copyStatus === 'copied'
                  ? '✓ Link Copied!'
                  : copyStatus === 'failed'
                    ? 'Copy manually below'
                    : 'Copy Join Link'}
              </button>
            </div>
          </div>
        </section>

        <section className="panel no-print" aria-label="Staff logins">
          <h2>Staff Logins</h2>
          <p className="muted">
            Create personal logins so staff can stamp cards without entering the shared PIN,
            and every stamp is tracked under their name.
          </p>

          {staffLoginUrl && (
            <div className="staff-login-share">
              <div>
                <div className="field-label-small">Staff login link</div>
                <p className="join-url">{staffLoginUrl}</p>
              </div>
              <button
                type="button"
                className={`btn btn-secondary btn-compact ${staffLinkCopy === 'copied' ? 'btn-pop' : ''}`}
                onClick={handleCopyStaffLink}
              >
                {staffLinkCopy === 'copied'
                  ? '✓ Copied!'
                  : staffLinkCopy === 'failed'
                    ? 'Copy manually'
                    : 'Copy Link'}
              </button>
            </div>
          )}

          {staffMsg && (
            <div className="alert alert-ok" role="status">
              {staffMsg}
            </div>
          )}
          {staffError && (
            <div key={staffErrorKey} className="alert alert-error" role="alert">
              {staffError}
            </div>
          )}

          <form onSubmit={handleAddStaff} className="form" style={{ marginBottom: 20 }}>
            <div className="field-row">
              <label className="field">
                <span>Staff name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  placeholder="e.g. Rahul"
                  value={staffForm.name}
                  onChange={(e) =>
                    setStaffForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </label>

              <label className="field">
                <span>Username</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  autoCapitalize="none"
                  placeholder="e.g. rahul1"
                  value={staffForm.username}
                  onChange={(e) =>
                    setStaffForm((prev) => ({
                      ...prev,
                      username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                    }))
                  }
                />
              </label>
            </div>

            <label className="field">
              <span>Password (at least 6 characters)</span>
              <input
                type="password"
                required
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Set a password for this staff member"
                value={staffForm.password}
                onChange={(e) =>
                  setStaffForm((prev) => ({ ...prev, password: e.target.value }))
                }
              />
            </label>

            <button type="submit" className="btn btn-primary" disabled={staffSaving}>
              {staffSaving ? 'Creating staff login...' : 'Add Staff Login'}
            </button>
          </form>

          {staffAccounts.length === 0 ? (
            <p className="muted small-mb">No staff logins created yet.</p>
          ) : (
            <div className="list-table-wrap">
              <table className="list-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {staffAccounts.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.name}</strong>
                      </td>
                      <td>{m.username}</td>
                      <td>
                        <button
                          type="button"
                          className="link-btn link-btn-danger"
                          onClick={() => handleDeleteStaff(m)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel no-print" aria-label="Cafe settings">
          <h2>Cafe Settings</h2>
          <p className="muted">Update your reward details or change your 6-digit staff PIN.</p>

          {saveMessage && (
            <div className="alert alert-ok" role="status">
              {saveMessage}
            </div>
          )}
          {saveError && (
            <div key={saveErrorKey} className="alert alert-error" role="alert">
              {saveError}
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="form">
            <label className="field">
              <span>Cafe name</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={settingsForm.name}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </label>

            <label className="field">
              <span>Reward</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={settingsForm.rewardText}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, rewardText: e.target.value }))
                }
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
                  value={settingsForm.stampsNeeded}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      stampsNeeded: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="field">
                <span>New staff PIN (optional)</span>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="Leave blank to keep"
                  value={settingsForm.pin}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      pin: e.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                />
              </label>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
