import React, { useMemo, useState } from 'react';
import { Key, Lock, Shield } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge } from '../components/PageHeader';

function evaluatePasswordStrength(pw) {
  if (!pw) return { score: 0, label: 'Empty', rules: [] };
  const rules = [
    { label: 'At least 8 characters', ok: pw.length >= 8 },
    { label: 'Uppercase letter', ok: /[A-Z]/.test(pw) },
    { label: 'Lowercase letter', ok: /[a-z]/.test(pw) },
    { label: 'Number', ok: /\d/.test(pw) },
    { label: 'Special character', ok: /[^A-Za-z0-9]/.test(pw) }
  ];
  const score = rules.filter(r => r.ok).length;
  const label = score <= 2 ? 'Weak' : score <= 4 ? 'Good' : 'Strong';
  return { score, label, rules };
}

export default function SecuritySettingsPage({ user }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const strength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword,
        newPassword
      });
      setMessage(res.data?.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="ACCOUNT & SECURITY"
        title="Account Security"
        desc="Review your active session details and keep your account password secure."
      />

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-head">
            <h3>
              <Shield size={16} /> Active Session Profile
            </h3>
            <StatusBadge value={user.role} />
          </div>
          <div className="mini-stat-list">
            <div className="mini-stat"><span>Full name</span><b>{user.name}</b></div>
            <div className="mini-stat"><span>Email address</span><b>{user.email}</b></div>
            <div className="mini-stat"><span>Access role</span><b>{user.role}</b></div>
            <div className="mini-stat"><span>Authentication</span><b>JWT Bearer Token</b></div>
          </div>
          <p className="muted security-note">
            Passwords are hashed using bcrypt before storage. Always change default or seeded passwords after first login.
          </p>
        </div>

        <div className="panel form-panel">
          <h3>
            <Key size={16} /> Change Password
          </h3>
          <form className="form-grid" onSubmit={handleSubmit}>
            <label className="full">
              Current password
              <input
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                required
              />
            </label>
            <label>
              New password
              <input
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                minLength="8"
                maxLength="100"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                required
              />
            </label>
            <label>
              Confirm new password
              <input
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                minLength="8"
                maxLength="100"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
              />
            </label>

            {newPassword && (
              <div className="full password-meter">
                <div className="panel-head">
                  <span className="muted">Password strength: <b>{strength.label}</b></span>
                  <span className="pill">{strength.score}/5 checks</span>
                </div>
                <div className="progress-track">
                  <span style={{ width: `${(strength.score / 5) * 100}%` }} />
                </div>
                <ul className="strength-rules">
                  {strength.rules.map(rule => (
                    <li key={rule.label} className={rule.ok ? 'ok' : ''}>
                      {rule.ok ? '✓' : '○'} {rule.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="full inline-actions">
              <button type="submit" className="primary" disabled={busy}>
                <Lock size={15} /> {busy ? 'Updating…' : 'Update Password'}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setShowPasswords(v => !v)}
              >
                {showPasswords ? 'Hide passwords' : 'Show passwords'}
              </button>
            </div>
          </form>
          {message && <p className="success" role="status">{message}</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </>
  );
}
