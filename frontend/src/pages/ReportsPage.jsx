import React, { useEffect, useState } from 'react';
import { Download, FileBarChart, Search } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

export default function ReportsPage() {
  const [filters, setFilters] = useState({
    from: '',
    to: '',
    departmentId: '',
    classId: '',
    subjectId: '',
    status: '',
    search: '',
    sortBy: 'session_date',
    sortDir: 'DESC',
    pageSize: 20
  });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], summary: {}, pagination: { page: 1, totalPages: 1, total: 0 } });
  const [departments, setDepartments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = async (targetPage = page, activeFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const params = {
        ...Object.fromEntries(Object.entries(activeFilters).filter(([, v]) => v !== '')),
        page: targetPage
      };
      const res = await api.get('/admin/reports/search', { params });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load attendance reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([
      api.get('/admin/departments'),
      api.get('/admin/classes'),
      api.get('/admin/subjects')
    ])
      .then(([dRes, cRes, sRes]) => {
        setDepartments(dRes.data || []);
        setClasses(cRes.data || []);
        setSubjects(sRes.data || []);
      })
      .catch(() => {});
    loadReports(1, filters);
  }, []);

  const applyFilters = e => {
    e.preventDefault();
    setPage(1);
    loadReports(1, filters);
  };

  const resetFilters = () => {
    const clean = {
      from: '',
      to: '',
      departmentId: '',
      classId: '',
      subjectId: '',
      status: '',
      search: '',
      sortBy: 'session_date',
      sortDir: 'DESC',
      pageSize: 20
    };
    setFilters(clean);
    setPage(1);
    loadReports(1, clean);
  };

  const exportCsv = async () => {
    try {
      const params = Object.fromEntries(
        Object.entries({
          from: filters.from,
          to: filters.to,
          departmentId: filters.departmentId,
          classId: filters.classId,
          subjectId: filters.subjectId
        }).filter(([, v]) => v !== '')
      );
      const res = await api.get('/admin/reports', { params });
      const rows = res.data || [];
      const keys = ['student_name', 'roll_number', 'subject_name', 'session_date', 'status', 'year_level', 'section'];
      const text = [
        keys.join(','),
        ...rows.map(r => keys.map(k => `"${String(r[k] ?? '').replaceAll('"', '""')}"`).join(','))
      ].join('\n');
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'attendance-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to export CSV report.');
    }
  };

  const summary = data.summary || {};
  const pagination = data.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <>
      <PageHeader
        eyebrow="REPORTING & EXPORT"
        title="Attendance Reports"
        desc="Filter, search, sort, and paginate institutional attendance records, then export to CSV."
        action={
          <button type="button" className="primary" onClick={exportCsv}>
            <Download size={15} /> Export Filtered CSV
          </button>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Matching records</span>
          <strong>{summary.total ?? 0}</strong>
          <small>Across current filters</small>
        </div>
        <div className="stat-card">
          <span>Present</span>
          <strong>{summary.present ?? 0}</strong>
          <small>Attendance rate: {summary.percentage ?? 0}%</small>
        </div>
        <div className="stat-card">
          <span>Absent</span>
          <strong>{summary.absent ?? 0}</strong>
          <small>Unattended entries</small>
        </div>
        <div className="stat-card">
          <span>Late arrivals</span>
          <strong>{summary.late ?? 0}</strong>
          <small>Tracked separately</small>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="panel">
        <form className="form-grid" onSubmit={applyFilters}>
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
          <label>
            Department
            <select
              value={filters.departmentId}
              onChange={e => setFilters(p => ({ ...p, departmentId: e.target.value }))}
            >
              <option value="">All departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </label>
          <label>
            Class
            <select
              value={filters.classId}
              onChange={e => setFilters(p => ({ ...p, classId: e.target.value }))}
            >
              <option value="">All classes</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>Year {c.year_level} · {c.section}</option>
              ))}
            </select>
          </label>
          <label>
            Subject
            <select
              value={filters.subjectId}
              onChange={e => setFilters(p => ({ ...p, subjectId: e.target.value }))}
            >
              <option value="">All subjects</option>
              {subjects.map(s => (
                <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={filters.status}
              onChange={e => setFilters(p => ({ ...p, status: e.target.value }))}
            >
              <option value="">All statuses</option>
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="LATE">Late</option>
            </select>
          </label>
          <label>
            Search student / roll / subject
            <input
              placeholder="Search keyword…"
              value={filters.search}
              onChange={e => setFilters(p => ({ ...p, search: e.target.value }))}
            />
          </label>
          <label>
            Sort by
            <select
              value={filters.sortBy}
              onChange={e => setFilters(p => ({ ...p, sortBy: e.target.value }))}
            >
              <option value="session_date">Session date</option>
              <option value="student_name">Student name</option>
              <option value="roll_number">Roll number</option>
              <option value="subject_name">Subject</option>
              <option value="status">Status</option>
            </select>
          </label>
          <label>
            Direction & page size
            <div className="inline-actions">
              <select
                value={filters.sortDir}
                onChange={e => setFilters(p => ({ ...p, sortDir: e.target.value }))}
              >
                <option value="DESC">Descending</option>
                <option value="ASC">Ascending</option>
              </select>
              <select
                value={filters.pageSize}
                onChange={e => setFilters(p => ({ ...p, pageSize: Number(e.target.value) }))}
              >
                <option value="10">10 / page</option>
                <option value="20">20 / page</option>
                <option value="50">50 / page</option>
              </select>
            </div>
          </label>
          <div className="review-actions full">
            <button type="submit" className="primary">
              <Search size={14} /> Apply Filters
            </button>
            <button type="button" className="secondary" onClick={resetFilters}>
              Reset
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>
            <FileBarChart size={16} /> Attendance Records
          </h3>
          <span className="pill">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
        </div>

        {loading ? (
          <div className="loading">Loading attendance records…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Period</th>
                  <th>Roll No.</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(r => (
                  <tr key={r.id}>
                    <td>{r.session_date}</td>
                    <td>{r.period_label}</td>
                    <td>{r.roll_number}</td>
                    <td><b>{r.student_name}</b></td>
                    <td>Year {r.year_level} · {r.section}</td>
                    <td>{r.subject_code ? `${r.subject_code} · ` : ''}{r.subject_name}</td>
                    <td><StatusBadge value={r.status} /></td>
                  </tr>
                ))}
                {!data.items.length && (
                  <EmptyRow colSpan="7" text="No attendance records match these filters." />
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination-bar">
          <button
            type="button"
            className="secondary"
            disabled={!pagination.hasPrev || loading}
            onClick={() => {
              const prev = page - 1;
              setPage(prev);
              loadReports(prev, filters);
            }}
          >
            Previous
          </button>
          <span className="muted">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="secondary"
            disabled={!pagination.hasNext || loading}
            onClick={() => {
              const next = page + 1;
              setPage(next);
              loadReports(next, filters);
            }}
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
}
