import React, { useEffect, useState } from 'react';
import { CalendarCheck, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import api from '../api';
import { PageHeader, EmptyRow } from '../components/PageHeader';

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function BulkAttendancePage() {
  const [assignments, setAssignments] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState('');
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([
    { id: 1, session_date: todayIso(), period_label: 'Period 1', statuses: {} }
  ]);
  const [busy, setBusy] = useState(false);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/faculty/assignments')
      .then(res => setAssignments(res.data || []))
      .catch(err => setError(err.response?.data?.message || 'Unable to load assignments.'));
  }, []);

  const chosen = assignments.find(a => String(a.id) === String(selectedAssignment));

  const loadRoster = async assignmentId => {
    setSelectedAssignment(assignmentId);
    setMessage('');
    setError('');
    const target = assignments.find(a => String(a.id) === String(assignmentId));
    if (!target) {
      setStudents([]);
      return;
    }
    setLoadingRoster(true);
    try {
      const res = await api.get('/faculty/students', { params: { classId: target.class_id } });
      const list = res.data || [];
      setStudents(list);
      const defaultMap = Object.fromEntries(list.map(st => [st.student_id, 'PRESENT']));
      setSessions([{ id: 1, session_date: todayIso(), period_label: 'Period 1', statuses: { ...defaultMap } }]);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load class student roster.');
    } finally {
      setLoadingRoster(false);
    }
  };

  const addSessionRow = () => {
    if (sessions.length >= 31) return;
    const defaultMap = Object.fromEntries(students.map(st => [st.student_id, 'PRESENT']));
    const nextNum = sessions.length + 1;
    setSessions(prev => [
      ...prev,
      { id: Date.now(), session_date: todayIso(), period_label: `Period ${nextNum}`, statuses: defaultMap }
    ]);
  };

  const removeSessionRow = id => {
    if (sessions.length <= 1) return;
    setSessions(prev => prev.filter(s => s.id !== id));
  };

  const updateSessionMeta = (id, field, value) => {
    setSessions(prev => prev.map(s => (s.id === id ? { ...s, [field]: value } : s)));
  };

  const setStudentStatus = (sessionId, studentId, status) => {
    setSessions(prev =>
      prev.map(s =>
        s.id === sessionId ? { ...s, statuses: { ...s.statuses, [studentId]: status } } : s
      )
    );
  };

  const markAllForSession = (sessionId, status) => {
    const filled = Object.fromEntries(students.map(st => [st.student_id, status]));
    setSessions(prev => prev.map(s => (s.id === sessionId ? { ...s, statuses: filled } : s)));
  };

  const submitBatch = async e => {
    e.preventDefault();
    if (!chosen || !students.length) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        class_id: chosen.class_id,
        subject_id: chosen.subject_id,
        sessions: sessions.map(s => ({
          session_date: s.session_date,
          period_label: s.period_label,
          records: students.map(st => ({
            student_id: st.student_id,
            status: s.statuses[st.student_id] || 'PRESENT'
          }))
        }))
      };
      const res = await api.post('/faculty/attendance/bulk', payload);
      setMessage(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to process bulk attendance batch.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="BATCH PROCESSING"
        title="Bulk Attendance Entry"
        desc="Record or update up to 31 class sessions in a single transaction with automatic change history tracking."
      />

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="panel form-panel">
        <h3>
          <CalendarCheck size={17} /> 1. Select Teaching Assignment
        </h3>
        <div className="form-grid">
          <label className="full">
            Class & subject assignment
            <select
              value={selectedAssignment}
              onChange={e => loadRoster(e.target.value)}
            >
              <option value="">Choose assignment…</option>
              {assignments.map(a => (
                <option key={a.id} value={a.id}>
                  Year {a.year_level} · {a.section} — {a.subject_name} ({a.code})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {loadingRoster && <div className="loading">Loading student roster…</div>}

      {students.length > 0 && (
        <form onSubmit={submitBatch}>
          <div className="panel">
            <div className="panel-head">
              <h3>2. Configure Batch Sessions ({sessions.length} / 31)</h3>
              <div className="inline-actions">
                <button type="button" className="secondary" onClick={addSessionRow} disabled={sessions.length >= 31}>
                  <Plus size={14} /> Add Session
                </button>
                <button type="submit" className="primary" disabled={busy}>
                  <CheckCircle2 size={14} /> {busy ? 'Saving batch…' : `Save ${sessions.length} Session(s)`}
                </button>
              </div>
            </div>

            {sessions.map((sess, idx) => (
              <div key={sess.id} className="correction-card" style={{ marginBottom: '16px' }}>
                <div className="panel-head">
                  <h3>Session #{idx + 1}</h3>
                  <div className="inline-actions">
                    <button type="button" className="text-btn" onClick={() => markAllForSession(sess.id, 'PRESENT')}>
                      All Present
                    </button>
                    <button type="button" className="text-btn" onClick={() => markAllForSession(sess.id, 'ABSENT')}>
                      All Absent
                    </button>
                    {sessions.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => removeSessionRow(sess.id)}
                        aria-label="Remove session"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="form-grid" style={{ marginBottom: '14px' }}>
                  <label>
                    Session date
                    <input
                      type="date"
                      value={sess.session_date}
                      onChange={e => updateSessionMeta(sess.id, 'session_date', e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Period label
                    <input
                      value={sess.period_label}
                      maxLength="30"
                      onChange={e => updateSessionMeta(sess.id, 'period_label', e.target.value)}
                      required
                    />
                  </label>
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
                      {students.map(st => (
                        <tr key={st.student_id}>
                          <td>{st.roll_number}</td>
                          <td>{st.name}</td>
                          <td>
                            <select
                              className="status-select"
                              value={sess.statuses[st.student_id] || 'PRESENT'}
                              onChange={e => setStudentStatus(sess.id, st.student_id, e.target.value)}
                            >
                              <option value="PRESENT">Present</option>
                              <option value="ABSENT">Absent</option>
                              <option value="LATE">Late</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {!loadingRoster && selectedAssignment && !students.length && (
        <div className="panel">
          <table>
            <tbody>
              <EmptyRow colSpan="3" text="No students enrolled in this class." />
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
