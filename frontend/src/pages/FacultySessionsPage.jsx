import React, { useEffect, useState } from 'react';
import { CalendarCheck, History, RefreshCw } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

export default function FacultySessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [roster, setRoster] = useState([]);
  const [history, setHistory] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadSessions = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/faculty/sessions');
      setSessions(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load teaching sessions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const inspectSession = async session => {
    setSelectedSession(session);
    setMessage('');
    setError('');
    setBusy(true);
    try {
      const [attRes, histRes] = await Promise.all([
        api.get(`/faculty/attendance/${session.id}`),
        api.get(`/faculty/sessions/${session.id}/history`).catch(() => ({ data: [] }))
      ]);
      const rows = attRes.data || [];
      setRoster(rows);
      setHistory(histRes.data || []);
      setStatusMap(Object.fromEntries(rows.map(r => [r.student_id, r.status])));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load session details.');
    } finally {
      setBusy(false);
    }
  };

  const saveSessionUpdates = async () => {
    if (!selectedSession || !roster.length) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const assignmentsRes = await api.get('/faculty/assignments');
      const match = (assignmentsRes.data || []).find(
        a =>
          a.subject_name === selectedSession.subject_name &&
          Number(a.year_level) === Number(selectedSession.year_level) &&
          a.section === selectedSession.section
      );
      if (!match) {
        setError('Could not match assignment for this session.');
        return;
      }

      await api.post('/faculty/attendance', {
        class_id: match.class_id,
        subject_id: match.subject_id,
        session_date: selectedSession.session_date,
        period_label: selectedSession.period_label,
        records: roster.map(r => ({
          student_id: r.student_id,
          status: statusMap[r.student_id]
        }))
      });
      setMessage('Session attendance updated successfully.');
      await loadSessions();
      await inspectSession(selectedSession);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update session attendance.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="TEACHING HISTORY"
        title="Attendance Sessions & Audit"
        desc="Review conducted class sessions, inspect student rosters, update entries, and track change history."
        action={
          <button type="button" className="secondary" onClick={loadSessions}>
            <RefreshCw size={15} /> Refresh Sessions
          </button>
        }
      />

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="panel">
        <div className="panel-head">
          <h3>
            <CalendarCheck size={16} /> Conducted Sessions (Latest 50)
          </h3>
          <span className="pill">{sessions.length} session(s)</span>
        </div>

        {loading ? (
          <div className="loading">Loading attendance sessions…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Period</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Total</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Late</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(sess => (
                  <tr key={sess.id} className={selectedSession?.id === sess.id ? 'today-highlight-row' : undefined}>
                    <td>{sess.session_date}</td>
                    <td>{sess.period_label}</td>
                    <td>Year {sess.year_level} · {sess.section}</td>
                    <td>{sess.subject_code ? `${sess.subject_code} · ` : ''}{sess.subject_name}</td>
                    <td>{sess.total_students}</td>
                    <td>{sess.present_count}</td>
                    <td>{sess.absent_count}</td>
                    <td>{sess.late_count}</td>
                    <td>
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => inspectSession(sess)}
                      >
                        Inspect / Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {!sessions.length && (
                  <EmptyRow colSpan="9" text="No attendance sessions recorded yet." />
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedSession && (
        <div className="dashboard-grid">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>
                  Session Roster — {selectedSession.subject_name} ({selectedSession.session_date})
                </h3>
                <p className="muted">
                  Year {selectedSession.year_level} · {selectedSession.section} · {selectedSession.period_label}
                </p>
              </div>
              <button type="button" className="primary" disabled={busy} onClick={saveSessionUpdates}>
                {busy ? 'Saving…' : 'Save Updates'}
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Roll Number</th>
                    <th>Student</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map(item => (
                    <tr key={item.student_id}>
                      <td>{item.roll_number}</td>
                      <td>{item.name}</td>
                      <td>
                        <select
                          className="status-select"
                          value={statusMap[item.student_id] || item.status}
                          onChange={e => setStatusMap(p => ({ ...p, [item.student_id]: e.target.value }))}
                        >
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">Absent</option>
                          <option value="LATE">Late</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {!roster.length && (
                    <EmptyRow colSpan="3" text="No student attendance rows in this session." />
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h3>
                <History size={16} /> Session Change Log
              </h3>
              <span className="pill">{history.length} event(s)</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Change</th>
                    <th>Source</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(item => (
                    <tr key={item.id}>
                      <td>{item.student_name} ({item.roll_number})</td>
                      <td>
                        {item.previous_status || 'NEW'} → <StatusBadge value={item.new_status} />
                      </td>
                      <td>{item.change_source}</td>
                      <td>{item.changed_at}</td>
                    </tr>
                  ))}
                  {!history.length && (
                    <EmptyRow colSpan="4" text="No recorded edits for this session." />
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
