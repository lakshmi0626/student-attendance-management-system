import React, { useEffect, useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

const currentMonth = () => new Date().toISOString().slice(0, 7);
const todayIso = () => new Date().toISOString().slice(0, 10);

const INITIAL_EVENT = {
  title: '',
  event_type: 'HOLIDAY',
  start_date: todayIso(),
  end_date: todayIso(),
  department_id: '',
  affects_attendance: true,
  description: ''
};

export default function AcademicCalendarPage({ user }) {
  const isAdmin = user.role === 'ADMIN';
  const [month, setMonth] = useState(currentMonth());
  const [typeFilter, setTypeFilter] = useState('');
  const [calendar, setCalendar] = useState({ days: [], events: [], summary: {}, firstWeekday: 0 });
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(INITIAL_EVENT);
  const [range, setRange] = useState({ from: `${currentMonth()}-01`, to: todayIso() });
  const [rangeResult, setRangeResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadCalendar = async (targetMonth = month, targetType = typeFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/calendar/events', {
        params: {
          month: targetMonth,
          ...(targetType ? { type: targetType } : {})
        }
      });
      setCalendar(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load academic calendar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar(month, typeFilter);
  }, [month, typeFilter]);

  useEffect(() => {
    if (isAdmin) {
      api.get('/admin/departments')
        .then(r => setDepartments(r.data || []))
        .catch(() => {});
    }
  }, [isAdmin]);

  const handleCreateEvent = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.post('/admin/calendar/events', {
        ...form,
        department_id: form.department_id ? Number(form.department_id) : null
      });
      setMessage('Academic calendar event published.');
      setForm(INITIAL_EVENT);
      await loadCalendar(month, typeFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to add calendar event.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEvent = async id => {
    if (!window.confirm('Delete this academic calendar event?')) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/admin/calendar/events/${id}`);
      setMessage('Calendar event removed.');
      await loadCalendar(month, typeFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete calendar event.');
    } finally {
      setBusy(false);
    }
  };

  const calculateRange = async e => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.get('/calendar/working-days', { params: range });
      setRangeResult(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to calculate working days.');
    }
  };

  const summary = calendar.summary || {};
  const leadingBlanks = Array.from({ length: calendar.firstWeekday || 0 });

  return (
    <>
      <PageHeader
        eyebrow="INSTITUTIONAL SCHEDULE"
        title="Academic Calendar & Holidays"
        desc="View institutional holidays, examination windows, working Saturdays, and effective teaching days."
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Working days</span>
          <strong>{summary.workingDays ?? 0}</strong>
          <small>Instructional days in {month}</small>
        </div>
        <div className="stat-card">
          <span>Holidays</span>
          <strong>{summary.holidayDays ?? 0}</strong>
          <small>Attendance-exempt holidays</small>
        </div>
        <div className="stat-card">
          <span>Weekend days</span>
          <strong>{summary.weekendDays ?? 0}</strong>
          <small>{summary.workingSaturdays ?? 0} working Saturday(s)</small>
        </div>
        <div className="stat-card">
          <span>Exam days</span>
          <strong>{summary.examDays ?? 0}</strong>
          <small>Scheduled examination days</small>
        </div>
      </div>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="panel">
        <div className="panel-head">
          <h3>
            <Calendar size={16} /> Monthly Calendar ({month})
          </h3>
          <div className="inline-actions">
            <input
              type="month"
              value={month}
              onChange={e => setMonth(e.target.value)}
              aria-label="Select month"
            />
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              aria-label="Filter event type"
            >
              <option value="">All event types</option>
              <option value="HOLIDAY">Holidays</option>
              <option value="EXAM">Exam windows</option>
              <option value="EVENT">Campus events</option>
              <option value="WORKING_SATURDAY">Working Saturdays</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="loading">Loading academic calendar…</div>
        ) : (
          <div className="calendar-grid-wrap">
            <div className="calendar-weekdays">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="calendar-weekday-head">{day}</div>
              ))}
            </div>
            <div className="calendar-grid">
              {leadingBlanks.map((_, i) => (
                <div key={`blank-${i}`} className="calendar-cell blank" />
              ))}
              {(calendar.days || []).map(day => (
                <div
                  key={day.date}
                  className={`calendar-cell ${day.isHoliday ? 'holiday' : day.isWeekend ? 'weekend' : ''}`}
                >
                  <span className="calendar-day-num">{day.dayOfMonth}</span>
                  <div className="calendar-day-events">
                    {day.events.map(ev => (
                      <span key={ev.id} className={`calendar-tag ${ev.eventType.toLowerCase()}`}>
                        {ev.title}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <h3>Events in {month}</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Department</th>
                  {isAdmin && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {(calendar.events || []).map(ev => (
                  <tr key={ev.id}>
                    <td>
                      <b>{ev.title}</b>
                      {ev.description && <div className="muted">{ev.description}</div>}
                    </td>
                    <td><StatusBadge value={ev.eventType} /></td>
                    <td>{ev.startDate === ev.endDate ? ev.startDate : `${ev.startDate} → ${ev.endDate}`}</td>
                    <td>{ev.departmentName}</td>
                    {isAdmin && (
                      <td>
                        <button
                          type="button"
                          className="icon-btn danger"
                          disabled={busy}
                          onClick={() => handleDeleteEvent(ev.id)}
                          aria-label="Delete event"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {!(calendar.events || []).length && (
                  <EmptyRow colSpan={isAdmin ? 5 : 4} text="No academic events scheduled for this month." />
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <h3>Working Days Calculator</h3>
          <p className="muted">
            Compute effective teaching days between any two dates excluding Sundays, regular Saturdays, and holidays.
          </p>
          <form className="form-grid" onSubmit={calculateRange}>
            <label>
              From
              <input
                type="date"
                value={range.from}
                onChange={e => setRange(prev => ({ ...prev, from: e.target.value }))}
                required
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={range.to}
                onChange={e => setRange(prev => ({ ...prev, to: e.target.value }))}
                required
              />
            </label>
            <div className="full">
              <button className="secondary" type="submit">Calculate Working Days</button>
            </div>
          </form>
          {rangeResult && (
            <div className="mini-stat-list">
              <div className="mini-stat"><span>Calendar days</span><b>{rangeResult.totalCalendarDays}</b></div>
              <div className="mini-stat"><span>Working days</span><b>{rangeResult.workingDays}</b></div>
              <div className="mini-stat"><span>Weekends</span><b>{rangeResult.weekendDays}</b></div>
              <div className="mini-stat"><span>Holidays</span><b>{rangeResult.holidayDays}</b></div>
            </div>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="panel form-panel">
          <h3>
            <Plus size={18} /> Add Academic Event / Holiday
          </h3>
          <form className="form-grid" onSubmit={handleCreateEvent}>
            <label>
              Event title
              <input
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                minLength="3"
                maxLength="150"
                required
                placeholder="e.g. Republic Day Holiday"
              />
            </label>
            <label>
              Event type
              <select
                value={form.event_type}
                onChange={e => setForm(p => ({ ...p, event_type: e.target.value }))}
              >
                <option value="HOLIDAY">Holiday</option>
                <option value="EXAM">Examination window</option>
                <option value="EVENT">Institutional event</option>
                <option value="WORKING_SATURDAY">Working Saturday</option>
              </select>
            </label>
            <label>
              Department scope
              <select
                value={form.department_id}
                onChange={e => setForm(p => ({ ...p, department_id: e.target.value }))}
              >
                <option value="">All departments (Campus-wide)</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </label>
            <label>
              Start date
              <input
                type="date"
                value={form.start_date}
                onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))}
                required
              />
            </label>
            <label>
              End date
              <input
                type="date"
                value={form.end_date}
                min={form.start_date}
                onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))}
                required
              />
            </label>
            <label>
              Affects attendance?
              <select
                value={form.affects_attendance ? 'true' : 'false'}
                onChange={e => setForm(p => ({ ...p, affects_attendance: e.target.value === 'true' }))}
              >
                <option value="true">Yes (counts as holiday/working override)</option>
                <option value="false">No (informational only)</option>
              </select>
            </label>
            <label className="full">
              Description (optional)
              <textarea
                rows="2"
                maxLength="1000"
                value={form.description}
                onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                placeholder="Additional details for students and faculty."
              />
            </label>
            <div className="full">
              <button className="primary" disabled={busy}>
                {busy ? 'Saving…' : 'Publish Calendar Event'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
