import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCircle2, Send, Trash2, AlertTriangle } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge } from '../components/PageHeader';

export default function NotificationsPage({ user, onUnreadChange }) {
  const navigate = useNavigate();
  const isAdmin = user.role === 'ADMIN';
  const isStaff = user.role === 'ADMIN' || user.role === 'FACULTY';

  const [data, setData] = useState({ summary: {}, notifications: [] });
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState('');
  const [classes, setClasses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [ann, setAnn] = useState({
    scope: 'CLASS',
    target_id: '',
    severity: 'INFO',
    title: '',
    message: ''
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications', {
        params: {
          ...(unreadOnly ? { unreadOnly: 'true' } : {}),
          ...(category ? { category } : {})
        }
      });
      setData(res.data);
      if (onUnreadChange) onUnreadChange(res.data?.summary?.unread || 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [unreadOnly, category]);

  useEffect(() => {
    if (isAdmin) {
      Promise.all([api.get('/admin/classes'), api.get('/admin/departments')])
        .then(([cRes, dRes]) => {
          setClasses(cRes.data || []);
          setDepartments(dRes.data || []);
        })
        .catch(() => {});
    } else if (user.role === 'FACULTY') {
      api.get('/faculty/assignments')
        .then(res => {
          const unique = [];
          const seen = new Set();
          for (const item of res.data || []) {
            if (!seen.has(item.class_id)) {
              seen.add(item.class_id);
              unique.push({ id: item.class_id, year_level: item.year_level, section: item.section });
            }
          }
          setClasses(unique);
        })
        .catch(() => {});
    }
  }, [user.role]);

  const markRead = async id => {
    try {
      await api.patch(`/notifications/${id}/read`);
      await loadNotifications();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to mark notification as read.');
    }
  };

  const markAllRead = async () => {
    setBusy(true);
    try {
      await api.patch('/notifications/read-all');
      setMessage('All notifications marked as read.');
      await loadNotifications();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update notifications.');
    } finally {
      setBusy(false);
    }
  };

  const deleteNotification = async id => {
    try {
      await api.delete(`/notifications/${id}`);
      await loadNotifications();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete notification.');
    }
  };

  const sendAnnouncement = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/staff/announcements', {
        ...ann,
        target_id: ann.scope === 'ALL' ? null : Number(ann.target_id)
      });
      setMessage(res.data.message);
      setAnn(prev => ({ ...prev, title: '', message: '' }));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to send announcement.');
    } finally {
      setBusy(false);
    }
  };

  const runLowAttendanceScan = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/admin/notifications/scan-low-attendance');
      setMessage(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Low attendance alert scan failed.');
    } finally {
      setBusy(false);
    }
  };

  const summary = data.summary || {};

  return (
    <>
      <PageHeader
        eyebrow="COMMUNICATION & ALERTS"
        title="Notifications & Announcements"
        desc="Review attendance alerts, leave/correction updates, and campus announcements."
        action={
          <div className="inline-actions">
            {isAdmin && (
              <button type="button" className="secondary" disabled={busy} onClick={runLowAttendanceScan}>
                <AlertTriangle size={15} /> Scan Low Attendance
              </button>
            )}
            <button type="button" className="primary" disabled={busy || !summary.unread} onClick={markAllRead}>
              <CheckCircle2 size={15} /> Mark All Read
            </button>
          </div>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Total notifications</span>
          <strong>{summary.total ?? 0}</strong>
          <small>In your inbox</small>
        </div>
        <div className="stat-card">
          <span>Unread</span>
          <strong>{summary.unread ?? 0}</strong>
          <small>Require attention</small>
        </div>
        <div className="stat-card">
          <span>Critical alerts</span>
          <strong>{summary.criticalUnread ?? 0}</strong>
          <small>Unread urgent notices</small>
        </div>
        <div className="stat-card">
          <span>Announcements</span>
          <strong>{summary.byCategory?.ANNOUNCEMENT ?? 0}</strong>
          <small>Staff & campus broadcasts</small>
        </div>
      </div>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {isStaff && (
        <div className="panel form-panel">
          <h3>
            <Send size={17} /> Send Class / Campus Announcement
          </h3>
          <form className="form-grid" onSubmit={sendAnnouncement}>
            <label>
              Recipient scope
              <select
                value={ann.scope}
                onChange={e => setAnn(prev => ({ ...prev, scope: e.target.value, target_id: '' }))}
              >
                <option value="CLASS">Specific class</option>
                {isAdmin && <option value="DEPARTMENT">Entire department</option>}
                {isAdmin && <option value="ALL">All active campus users</option>}
              </select>
            </label>

            {ann.scope !== 'ALL' && (
              <label>
                {ann.scope === 'DEPARTMENT' ? 'Department' : 'Class'}
                <select
                  value={ann.target_id}
                  onChange={e => setAnn(prev => ({ ...prev, target_id: e.target.value }))}
                  required
                >
                  <option value="">Select target…</option>
                  {(ann.scope === 'DEPARTMENT' ? departments : classes).map(item => (
                    <option key={item.id} value={item.id}>
                      {ann.scope === 'DEPARTMENT'
                        ? `${item.name} (${item.code})`
                        : `Year ${item.year_level} · ${item.section}`}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              Severity
              <select
                value={ann.severity}
                onChange={e => setAnn(prev => ({ ...prev, severity: e.target.value }))}
              >
                <option value="INFO">Info</option>
                <option value="WARNING">Warning</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </label>

            <label className="full">
              Announcement title
              <input
                value={ann.title}
                onChange={e => setAnn(prev => ({ ...prev, title: e.target.value }))}
                minLength="4"
                maxLength="160"
                required
                placeholder="e.g. Revised lab schedule for Friday"
              />
            </label>

            <label className="full">
              Message
              <textarea
                rows="3"
                value={ann.message}
                onChange={e => setAnn(prev => ({ ...prev, message: e.target.value }))}
                minLength="10"
                maxLength="1000"
                required
                placeholder="Write a clear message for students and staff."
              />
            </label>

            <div className="full">
              <button className="primary" disabled={busy}>
                {busy ? 'Sending…' : 'Broadcast Announcement'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>
            <Bell size={16} /> Inbox
          </h3>
          <div className="inline-actions">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={e => setUnreadOnly(e.target.checked)}
              />
              Unread only
            </label>
            <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Filter category">
              <option value="">All categories</option>
              <option value="ATTENDANCE_ALERT">Attendance alerts</option>
              <option value="ANNOUNCEMENT">Announcements</option>
              <option value="LEAVE_UPDATE">Leave updates</option>
              <option value="CORRECTION_UPDATE">Correction updates</option>
              <option value="INTERVENTION">Recovery plans</option>
              <option value="TIMETABLE">Timetable</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="loading">Loading notifications…</div>
        ) : (
          <div className="correction-list">
            {data.notifications.map(item => (
              <article
                key={item.id}
                className={`correction-card notification-card ${item.isRead ? 'read' : 'unread'}`}
              >
                <div className="panel-head">
                  <div>
                    <h3>{item.title}</h3>
                    <p className="muted">
                      {item.category.replaceAll('_', ' ')} · From {item.createdByName} · {item.createdAt}
                    </p>
                  </div>
                  <div className="inline-actions">
                    <StatusBadge value={item.severity} />
                    {!item.isRead && <span className="pill">Unread</span>}
                  </div>
                </div>
                <p>{item.message}</p>
                <div className="review-actions">
                  {item.actionUrl && item.actionUrl !== '/notifications' && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => navigate(item.actionUrl)}
                    >
                      Open related page
                    </button>
                  )}
                  {!item.isRead && (
                    <button type="button" className="primary" onClick={() => markRead(item.id)}>
                      Mark as read
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => deleteNotification(item.id)}
                    aria-label="Delete notification"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
            {!data.notifications.length && (
              <p className="empty">No notifications match your current filters.</p>
            )}
          </div>
        )}
      </div>
    </>
  );
}
