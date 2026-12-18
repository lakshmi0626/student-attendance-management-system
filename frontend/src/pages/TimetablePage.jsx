import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Plus, Trash2 } from 'lucide-react';
import api from '../api';
import { PageHeader, EmptyRow } from '../components/PageHeader';

const INITIAL_FORM = {
  class_id: '',
  subject_id: '',
  faculty_id: '',
  day_of_week: 'MON',
  period_number: '1',
  period_label: 'Period 1',
  start_time: '09:00',
  end_time: '09:50',
  room_code: ''
};

export default function TimetablePage({ user }) {
  const navigate = useNavigate();
  const isAdmin = user.role === 'ADMIN';
  const isFaculty = user.role === 'FACULTY';

  const [schedule, setSchedule] = useState({ days: [], todaySlots: [], summary: {} });
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [filterClassId, setFilterClassId] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const endpoint = isAdmin
    ? '/admin/timetable'
    : isFaculty
      ? '/faculty/timetable'
      : '/student/timetable';

  const loadTimetable = async (classFilter = filterClassId) => {
    setLoading(true);
    try {
      const params = isAdmin && classFilter ? { classId: classFilter } : {};
      const res = await api.get(endpoint, { params });
      setSchedule(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load timetable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTimetable();
    if (isAdmin) {
      Promise.all([
        api.get('/admin/classes'),
        api.get('/admin/subjects'),
        api.get('/admin/faculty')
      ])
        .then(([cRes, sRes, fRes]) => {
          setClasses(cRes.data || []);
          setSubjects(sRes.data || []);
          setFacultyList(fRes.data || []);
        })
        .catch(() => {});
    }
  }, [user.role]);

  const handleFieldChange = e => {
    const { name, value } = e.target;
    setForm(prev => {
      const next = { ...prev, [name]: value };
      if (name === 'period_number' && (!prev.period_label || prev.period_label.startsWith('Period '))) {
        next.period_label = `Period ${value}`;
      }
      return next;
    });
  };

  const handleCreateSlot = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.post('/admin/timetable', {
        ...form,
        class_id: Number(form.class_id),
        subject_id: Number(form.subject_id),
        faculty_id: Number(form.faculty_id),
        period_number: Number(form.period_number)
      });
      setMessage('Timetable slot added without conflicts.');
      setForm(INITIAL_FORM);
      await loadTimetable();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create timetable slot.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSlot = async id => {
    if (!window.confirm('Remove this timetable slot?')) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.delete(`/admin/timetable/${id}`);
      setMessage('Timetable slot removed.');
      await loadTimetable();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove timetable slot.');
    } finally {
      setBusy(false);
    }
  };

  const summary = schedule.summary || {};

  return (
    <>
      <PageHeader
        eyebrow="WEEKLY SCHEDULE"
        title="Class & Faculty Timetable"
        desc={
          isAdmin
            ? 'Configure conflict-free period schedules across classes, faculty, and rooms.'
            : isFaculty
              ? 'View your weekly teaching schedule and jump directly into attendance marking.'
              : 'Track your weekly subject timetable, timings, and classroom locations.'
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Scheduled slots</span>
          <strong>{summary.totalSlots ?? 0}</strong>
          <small>Active weekly sessions</small>
        </div>
        <div className="stat-card">
          <span>Weekly hours</span>
          <strong>{summary.weeklyHours ?? 0}h</strong>
          <small>Total scheduled duration</small>
        </div>
        <div className="stat-card">
          <span>Subjects covered</span>
          <strong>{summary.subjectCount ?? 0}</strong>
          <small>Distinct subjects</small>
        </div>
        <div className="stat-card">
          <span>Today&apos;s classes</span>
          <strong>{schedule.todaySlots?.length ?? 0}</strong>
          <small>{schedule.todayDayCode ? `Day: ${schedule.todayDayCode}` : 'Sunday (No regular classes)'}</small>
        </div>
      </div>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {schedule.todaySlots?.length > 0 && (
        <div className="panel">
          <div className="panel-head">
            <h3>
              <Clock size={16} /> Today&apos;s schedule ({schedule.todayDayCode})
            </h3>
            <span className="pill">{schedule.todaySlots.length} session(s)</span>
          </div>
          <div className="timetable-today-strip">
            {schedule.todaySlots.map(slot => (
              <div className="timetable-slot-card" key={slot.id}>
                <div className="panel-head">
                  <span className="pill">{slot.startTime} – {slot.endTime}</span>
                  <span className="muted">Room {slot.roomCode}</span>
                </div>
                <h4>{slot.subjectName}</h4>
                <p className="muted">
                  {slot.className} · {slot.facultyName} · {slot.periodLabel}
                </p>
                {isFaculty && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => navigate('/attendance')}
                  >
                    Open Attendance Register
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {isAdmin && (
        <div className="panel form-panel">
          <h3>
            <Plus size={18} /> Schedule a Timetable Slot
          </h3>
          <p className="muted">
            Automatic conflict detection prevents double-booking the same class, faculty member, or room.
          </p>
          <form className="form-grid" onSubmit={handleCreateSlot}>
            <label>
              Class
              <select name="class_id" value={form.class_id} onChange={handleFieldChange} required>
                <option value="">Select class…</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>
                    Year {c.year_level} · {c.section} ({c.academic_year})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Subject
              <select name="subject_id" value={form.subject_id} onChange={handleFieldChange} required>
                <option value="">Select subject…</option>
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Faculty
              <select name="faculty_id" value={form.faculty_id} onChange={handleFieldChange} required>
                <option value="">Select faculty…</option>
                {facultyList.map(f => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.employee_code})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Day of week
              <select name="day_of_week" value={form.day_of_week} onChange={handleFieldChange} required>
                <option value="MON">Monday</option>
                <option value="TUE">Tuesday</option>
                <option value="WED">Wednesday</option>
                <option value="THU">Thursday</option>
                <option value="FRI">Friday</option>
                <option value="SAT">Saturday</option>
              </select>
            </label>

            <label>
              Period number (1–10)
              <input
                type="number"
                name="period_number"
                min="1"
                max="10"
                value={form.period_number}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label>
              Period label
              <input
                name="period_label"
                maxLength="30"
                value={form.period_label}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label>
              Start time
              <input
                type="time"
                name="start_time"
                value={form.start_time}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label>
              End time
              <input
                type="time"
                name="end_time"
                value={form.end_time}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label>
              Room code
              <input
                name="room_code"
                maxLength="40"
                placeholder="e.g. CSE-204"
                value={form.room_code}
                onChange={handleFieldChange}
                required
              />
            </label>

            <div className="full">
              <button className="primary" disabled={busy}>
                {busy ? 'Checking conflicts…' : 'Add Timetable Slot'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>
            <Calendar size={16} /> Weekly Matrix (Monday – Saturday)
          </h3>
          {isAdmin && (
            <select
              value={filterClassId}
              onChange={e => {
                setFilterClassId(e.target.value);
                loadTimetable(e.target.value);
              }}
              aria-label="Filter timetable by class"
            >
              <option value="">All classes</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>
                  Year {c.year_level} · {c.section}
                </option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <div className="loading">Loading weekly timetable…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Period</th>
                  <th>Time</th>
                  <th>Subject</th>
                  <th>Class</th>
                  <th>Faculty</th>
                  <th>Room</th>
                  {isAdmin && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {(schedule.days || []).flatMap(day =>
                  day.slots.map(slot => (
                    <tr key={slot.id} className={day.isToday ? 'today-highlight-row' : undefined}>
                      <td>
                        <b>{day.label}</b> {day.isToday && <span className="pill">Today</span>}
                      </td>
                      <td>{slot.periodLabel} (#{slot.periodNumber})</td>
                      <td>{slot.startTime} – {slot.endTime}</td>
                      <td>
                        {slot.subjectCode ? `${slot.subjectCode} · ` : ''}
                        {slot.subjectName}
                      </td>
                      <td>{slot.className}</td>
                      <td>{slot.facultyName}</td>
                      <td>{slot.roomCode}</td>
                      {isAdmin && (
                        <td>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => handleDeleteSlot(slot.id)}
                            aria-label="Delete slot"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
                {(schedule.days || []).every(d => d.slots.length === 0) && (
                  <EmptyRow colSpan={isAdmin ? 8 : 7} text="No timetable slots configured yet." />
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
