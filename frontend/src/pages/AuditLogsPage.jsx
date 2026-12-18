import React, { useEffect, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

export default function AuditLogsPage() {
  const [data, setData] = useState({ summary: {}, logs: [] });
  const [filters, setFilters] = useState({ role: '', action: '', search: '', from: '', to: '' });
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = async (activeFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(activeFilters).filter(([, v]) => v !== ''));
      const res = await api.get('/admin/audit-logs', { params });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const handleExport = async () => {
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
      const res = await api.get('/admin/audit-logs/export', { params, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'audit-logs.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Unable to export audit logs CSV.');
    }
  };

  const summary = data.summary || {};

  return (
    <>
      <PageHeader
        eyebrow="GOVERNANCE & SECURITY"
        title="System Audit Trail"
        desc="Review administrative changes, timetable edits, announcements, exam eligibility overrides, and bulk imports."
        action={
          <div className="inline-actions">
            <button type="button" className="secondary" onClick={() => loadLogs(filters)}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="primary" onClick={handleExport}>
              <Download size={15} /> Export CSV
            </button>
          </div>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Events returned</span>
          <strong>{summary.total ?? 0}</strong>
          <small>Matching current filter</small>
        </div>
        <div className="stat-card">
          <span>Admin actions</span>
          <strong>{summary.byRole?.ADMIN ?? 0}</strong>
          <small>Administrative operations</small>
        </div>
        <div className="stat-card">
          <span>Faculty actions</span>
          <strong>{summary.byRole?.FACULTY ?? 0}</strong>
          <small>Faculty broadcasts & reviews</small>
        </div>
        <div className="stat-card">
          <span>Top action</span>
          <strong>{summary.topActions?.[0]?.count ?? 0}</strong>
          <small>{summary.topActions?.[0]?.action || 'No activity yet'}</small>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="panel">
        <form
          className="form-grid"
          onSubmit={e => {
            e.preventDefault();
            loadLogs(filters);
          }}
        >
          <label>
            Actor role
            <select
              value={filters.role}
              onChange={e => setFilters(p => ({ ...p, role: e.target.value }))}
            >
              <option value="">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="FACULTY">Faculty</option>
              <option value="STUDENT">Student</option>
              <option value="SYSTEM">System</option>
            </select>
          </label>
          <label>
            Action filter
            <input
              placeholder="e.g. TIMETABLE or IMPORT"
              value={filters.action}
              onChange={e => setFilters(p => ({ ...p, action: e.target.value }))}
            />
          </label>
          <label>
            Search summary / actor
            <input
              placeholder="Search keywords…"
              value={filters.search}
              onChange={e => setFilters(p => ({ ...p, search: e.target.value }))}
            />
          </label>
          <label>
            From date
            <input
              type="date"
              value={filters.from}
              onChange={e => setFilters(p => ({ ...p, from: e.target.value }))}
            />
          </label>
          <label>
            To date
            <input
              type="date"
              value={filters.to}
              onChange={e => setFilters(p => ({ ...p, to: e.target.value }))}
            />
          </label>
          <div>
            <button type="submit" className="primary">Filter Logs</button>
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>
            <FileText size={16} /> Audit Events
          </h3>
          <span className="pill">{data.logs.length} record(s)</span>
        </div>

        {loading ? (
          <div className="loading">Loading audit trail…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Summary</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map(log => (
                  <React.Fragment key={log.id}>
                    <tr>
                      <td>{log.createdAt}</td>
                      <td>{log.actorName}</td>
                      <td><StatusBadge value={log.actorRole} /></td>
                      <td><code>{log.action}</code></td>
                      <td>{log.entityType}{log.entityId ? ` #${log.entityId}` : ''}</td>
                      <td>{log.summary}</td>
                      <td>
                        {log.metadata ? (
                          <button
                            type="button"
                            className="text-btn"
                            onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                          >
                            {expandedId === log.id ? 'Hide' : 'Inspect'}
                          </button>
                        ) : '—'}
                      </td>
                    </tr>
                    {expandedId === log.id && log.metadata && (
                      <tr>
                        <td colSpan="7">
                          <pre className="audit-json-pre">{JSON.stringify(log.metadata, null, 2)}</pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
                {!data.logs.length && (
                  <EmptyRow colSpan="7" text="No audit events found for the selected criteria." />
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
