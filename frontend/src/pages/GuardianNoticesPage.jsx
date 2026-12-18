import React, { useEffect, useState } from 'react';
import { Mail, Phone, Printer, UserCheck } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

export default function GuardianNoticesPage({ user }) {
  const isAdmin = user.role === 'ADMIN';

  // Student guardian form
  const [guardianForm, setGuardianForm] = useState({
    guardian_name: '',
    relationship: 'GUARDIAN',
    email: '',
    phone: '',
    notify_on_shortage: true
  });

  // Admin state
  const [adminData, setAdminData] = useState({ threshold: 75, atRiskStudents: [], history: [] });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [remark, setRemark] = useState('');
  const [generatedNotice, setGeneratedNotice] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      if (isAdmin) {
        const res = await api.get('/admin/guardian-notices');
        setAdminData(res.data);
      } else {
        const res = await api.get('/student/guardians');
        if (res.data?.guardian) {
          const g = res.data.guardian;
          setGuardianForm({
            guardian_name: g.guardianName || '',
            relationship: g.relationship || 'GUARDIAN',
            email: g.email || '',
            phone: g.phone || '',
            notify_on_shortage: Boolean(g.notifyOnShortage)
          });
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load guardian details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isAdmin]);

  const saveStudentGuardian = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.put('/student/guardians', guardianForm);
      setMessage(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save guardian contact.');
    } finally {
      setBusy(false);
    }
  };

  const generateNotice = async e => {
    e.preventDefault();
    if (!selectedStudent) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/admin/guardian-notices/generate', {
        student_id: selectedStudent.student_id,
        remark
      });
      setGeneratedNotice(res.data);
      setMessage(res.data.message);
      setRemark('');
      setSelectedStudent(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to generate shortage notice.');
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <>
        <PageHeader
          eyebrow="FAMILY CONTACT"
          title="Parent / Guardian Contact"
          desc="Maintain emergency parent or guardian details for academic notifications and shortage alerts."
        />

        {message && <p className="success" role="status">{message}</p>}
        {error && <p className="error" role="alert">{error}</p>}

        <div className="panel form-panel">
          <h3>
            <UserCheck size={17} /> Registered Guardian Information
          </h3>
          {loading ? (
            <div className="loading">Loading guardian contact…</div>
          ) : (
            <form className="form-grid" onSubmit={saveStudentGuardian}>
              <label>
                Guardian full name
                <input
                  value={guardianForm.guardian_name}
                  onChange={e => setGuardianForm(p => ({ ...p, guardian_name: e.target.value }))}
                  minLength="2"
                  maxLength="150"
                  required
                />
              </label>
              <label>
                Relationship
                <select
                  value={guardianForm.relationship}
                  onChange={e => setGuardianForm(p => ({ ...p, relationship: e.target.value }))}
                >
                  <option value="FATHER">Father</option>
                  <option value="MOTHER">Mother</option>
                  <option value="GUARDIAN">Legal Guardian</option>
                </select>
              </label>
              <label>
                Phone number
                <input
                  value={guardianForm.phone}
                  onChange={e => setGuardianForm(p => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 9876543210"
                  required
                />
              </label>
              <label>
                Email address (optional)
                <input
                  type="email"
                  value={guardianForm.email}
                  onChange={e => setGuardianForm(p => ({ ...p, email: e.target.value }))}
                  placeholder="parent@example.com"
                />
              </label>
              <label className="full checkbox-inline">
                <input
                  type="checkbox"
                  checked={guardianForm.notify_on_shortage}
                  onChange={e => setGuardianForm(p => ({ ...p, notify_on_shortage: e.target.checked }))}
                />
                Allow administration to include this contact in attendance shortage notices
              </label>
              <div className="full">
                <button className="primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save Guardian Contact'}
                </button>
              </div>
            </form>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="PARENT COMMUNICATION"
        title="Guardian Contacts & Shortage Notices"
        desc="Generate formal attendance shortage letters for students below 75% and track issued notices."
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Students below 75%</span>
          <strong>{adminData.atRiskStudents.length}</strong>
          <small>Eligible for shortage notice</small>
        </div>
        <div className="stat-card">
          <span>With guardian on file</span>
          <strong>{adminData.atRiskStudents.filter(s => s.guardian_name).length}</strong>
          <small>Ready for parent outreach</small>
        </div>
        <div className="stat-card">
          <span>Notices generated</span>
          <strong>{adminData.history.length}</strong>
          <small>Recorded in notice log</small>
        </div>
      </div>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {selectedStudent && (
        <div className="panel form-panel">
          <h3>
            <Mail size={17} /> Generate Shortage Notice — {selectedStudent.student_name} ({selectedStudent.percentage}%)
          </h3>
          <form className="form-grid" onSubmit={generateNotice}>
            <label className="full">
              Optional administrative remark
              <textarea
                rows="3"
                maxLength="400"
                value={remark}
                onChange={e => setRemark(e.target.value)}
                placeholder="e.g. Parent-faculty counseling meeting scheduled for Monday at 10:00 AM."
              />
            </label>
            <div className="review-actions full">
              <button className="primary" disabled={busy}>
                {busy ? 'Generating…' : 'Create Official Notice'}
              </button>
              <button type="button" className="secondary" onClick={() => setSelectedStudent(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {generatedNotice && (
        <div className="panel">
          <div className="panel-head">
            <h3>{generatedNotice.noticeSubject}</h3>
            <button type="button" className="secondary" onClick={() => window.print()}>
              <Printer size={14} /> Print Notice
            </button>
          </div>
          <pre className="audit-json-pre">{generatedNotice.noticeBody}</pre>
        </div>
      )}

      <div className="panel">
        <h3>Students Below Attendance Threshold ({adminData.threshold}%)</h3>
        {loading ? (
          <div className="loading">Loading student shortage list…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Roll No.</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Attendance</th>
                  <th>Guardian Contact</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {adminData.atRiskStudents.map(st => (
                  <tr key={st.student_id}>
                    <td>{st.roll_number}</td>
                    <td><b>{st.student_name}</b></td>
                    <td>Year {st.year_level} · {st.section}</td>
                    <td><b>{st.percentage}%</b> ({st.present}/{st.conducted})</td>
                    <td>
                      {st.guardian_name ? (
                        <span>
                          <b>{st.guardian_name}</b> ({st.relationship}) · <Phone size={11} /> {st.guardian_phone}
                        </span>
                      ) : (
                        <span className="muted">Not registered</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => setSelectedStudent(st)}
                      >
                        Generate notice
                      </button>
                    </td>
                  </tr>
                ))}
                {!adminData.atRiskStudents.length && (
                  <EmptyRow colSpan="6" text="No students are currently below 75% attendance." />
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel">
        <h3>Issued Shortage Notice Log</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Student</th>
                <th>Guardian</th>
                <th>Attendance</th>
                <th>Subject</th>
                <th>Issued By</th>
              </tr>
            </thead>
            <tbody>
              {adminData.history.map(item => (
                <tr key={item.id}>
                  <td>{item.created_at}</td>
                  <td>{item.student_name} ({item.roll_number})</td>
                  <td>{item.guardian_name || 'On file / Pending'}</td>
                  <td><StatusBadge value={`${item.attendance_percentage}%`} /></td>
                  <td>{item.notice_subject}</td>
                  <td>{item.sent_by_name || 'Admin'}</td>
                </tr>
              ))}
              {!adminData.history.length && (
                <EmptyRow colSpan="6" text="No shortage notices have been issued yet." />
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
