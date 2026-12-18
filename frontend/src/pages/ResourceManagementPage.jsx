import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import api from '../api';
import { PageHeader, EmptyRow } from '../components/PageHeader';

const PAGE_SIZE = 12;

export default function ResourceManagementPage({ title, endpoint, kind }) {
  const [rows, setRows] = useState([]);
  const [deps, setDeps] = useState([]);
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadRecords = () =>
    api
      .get(endpoint)
      .then(r => setRows(r.data || []))
      .catch(e => setError(e.response?.data?.message || 'Unable to load records'));

  useEffect(() => {
    let active = true;
    setRows([]);
    setForm({});
    setEditingId(null);
    setError('');
    setSuccess('');
    setSearch('');
    setPage(1);

    api
      .get(endpoint)
      .then(r => {
        if (active) setRows(r.data || []);
      })
      .catch(e => {
        if (active) setError(e.response?.data?.message || 'Unable to load records');
      });

    if (['students', 'faculty', 'classes', 'subjects'].includes(kind)) {
      api
        .get('/admin/departments')
        .then(r => {
          if (active) setDeps(r.data || []);
        })
        .catch(() => {});
    }
    if (kind === 'students') {
      api
        .get('/admin/classes')
        .then(r => {
          if (active) setClasses(r.data || []);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [endpoint, kind]);

  const fields =
    kind === 'departments'
      ? [
          ['name', 'Department name'],
          ['code', 'Department code']
        ]
      : kind === 'classes'
        ? [
            ['department_id', 'Department', 'select', deps.map(x => [x.id, x.name])],
            ['year_level', 'Year (1-6)', 'number'],
            ['section', 'Section'],
            ['academic_year', 'Academic year']
          ]
        : kind === 'subjects'
          ? [
              ['department_id', 'Department', 'select', deps.map(x => [x.id, x.name])],
              ['code', 'Subject code'],
              ['name', 'Subject name'],
              ['semester', 'Semester', 'number']
            ]
          : kind === 'students'
            ? [
                ['name', 'Student name'],
                ['email', 'Email'],
                ...(!editingId ? [['password', 'Initial password', 'password']] : []),
                ['roll_number', 'Roll number'],
                ['department_id', 'Department', 'select', deps.map(x => [x.id, x.name])],
                ['class_id', 'Class', 'select', classes.map(x => [x.id, `Year ${x.year_level} · ${x.section}`])],
                ['phone', 'Phone']
              ]
            : [
                ['name', 'Faculty name'],
                ['email', 'Email'],
                ...(!editingId ? [['password', 'Initial password', 'password']] : []),
                ['employee_code', 'Employee code'],
                ['department_id', 'Department', 'select', deps.map(x => [x.id, x.name])],
                ['phone', 'Phone']
              ];

  const singular =
    {
      departments: 'Department',
      classes: 'Class',
      subjects: 'Subject',
      students: 'Student',
      faculty: 'Faculty'
    }[kind] || 'Record';

  const depName = id => deps.find(d => String(d.id) === String(id))?.name || id;

  const startEdit = row => {
    setEditingId(row.id);
    setError('');
    setSuccess('');
    setForm({ ...row });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({});
    setError('');
  };

  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      if (editingId) {
        await api.put(`${endpoint}/${editingId}`, form);
        setSuccess(`${singular} updated successfully`);
        setEditingId(null);
      } else {
        await api.post(endpoint, form);
        setSuccess(`${singular} created successfully`);
      }
      setForm({});
      await loadRecords();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save record');
    } finally {
      setBusy(false);
    }
  };

  const del = async id => {
    if (!window.confirm('Delete this record? Related records may prevent deletion.')) return;
    setError('');
    try {
      await api.delete(`${endpoint}/${id}`);
      if (editingId === id) cancelEdit();
      await loadRecords();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete record');
    }
  };

  const filtered = rows.filter(r => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const headers =
    kind === 'departments'
      ? ['Name', 'Code']
      : kind === 'classes'
        ? ['Department', 'Year', 'Section', 'Academic year']
        : kind === 'subjects'
          ? ['Code', 'Subject', 'Department', 'Semester']
          : kind === 'students'
            ? ['Roll number', 'Name', 'Email', 'Department', 'Class']
            : ['Employee code', 'Name', 'Email', 'Department'];

  return (
    <>
      <PageHeader
        eyebrow="MANAGEMENT"
        title={title}
        desc={`Create, update, and maintain ${title.toLowerCase()} records.`}
      />

      <div className="panel form-panel">
        <div className="panel-head">
          <h3>
            {editingId ? <Pencil size={16} /> : <Plus size={18} />}{' '}
            {editingId ? `Edit ${singular}` : `Add ${singular}`}
          </h3>
          {editingId && (
            <button type="button" className="secondary" onClick={cancelEdit}>
              <X size={14} /> Cancel edit
            </button>
          )}
        </div>
        <form className="form-grid" onSubmit={submit}>
          {fields.map(([key, label, type, opts]) => (
            <div key={key}>
              <label>{label}</label>
              {type === 'select' ? (
                <select
                  value={form[key] || ''}
                  onChange={e => setForm({ ...form, [key]: e.target.value })}
                  required
                >
                  <option value="">Select…</option>
                  {opts?.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={type || 'text'}
                  min={type === 'number' ? 1 : undefined}
                  value={form[key] || ''}
                  onChange={e => setForm({ ...form, [key]: e.target.value })}
                  required={key !== 'phone'}
                />
              )}
            </div>
          ))}
          <button className="primary" disabled={busy}>
            {busy ? 'Saving…' : editingId ? 'Update record' : 'Save record'}
          </button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {success && <p className="success" role="status">{success}</p>}
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>
            All {title.toLowerCase()} ({filtered.length})
          </h3>
          <div className="search">
            <Search size={16} />
            <input
              placeholder="Search records…"
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {headers.map(h => (
                  <th key={h}>{h}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map(r => {
                const cells =
                  kind === 'departments'
                    ? [r.name, r.code]
                    : kind === 'classes'
                      ? [depName(r.department_id), r.year_level, r.section, r.academic_year]
                      : kind === 'subjects'
                        ? [r.code, r.name, depName(r.department_id), r.semester]
                        : kind === 'students'
                          ? [r.roll_number, r.name, r.email, r.department_name, `Year ${r.year_level} · ${r.section}`]
                          : [r.employee_code, r.name, r.email, r.department_name];
                return (
                  <tr key={r.id}>
                    {cells.map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                    <td>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => startEdit(r)}
                          title="Edit"
                          aria-label="Edit"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => del(r.id)}
                          title="Delete"
                          aria-label="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!pageItems.length && (
                <EmptyRow colSpan={headers.length + 1} text="No matching records found." />
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="pagination-bar">
            <button
              type="button"
              className="secondary"
              disabled={safePage <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span className="muted">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              className="secondary"
              disabled={safePage >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}
