import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Calendar, CalendarCheck, Clock, Flame, KeyRound } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

const currentMonth = () => new Date().toISOString().slice(0, 7);

export function FacultyDashboard() {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [timetable, setTimetable] = useState({ todaySlots: [], summary: {} });
  const [sessions, setSessions] = useState([]);
  const [calendar, setCalendar] = useState({ events: [] });
  const [notifications, setNotifications] = useState({ summary: {}, notifications: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/faculty/assignments').catch(() => ({ data: [] })),
      api.get('/faculty/timetable').catch(() => ({ data: { todaySlots: [], summary: {} } })),
      api.get('/faculty/sessions').catch(() => ({ data: [] })),
      api.get('/calendar/events', { params: { month: currentMonth() } }).catch(() => ({ data: { events: [] } })),
      api.get('/notifications', { params: { unreadOnly: 'true' } }).catch(() => ({ data: { summary: {}, notifications: [] } }))
    ])
      .then(([aRes, tRes, sRes, cRes, nRes]) => {
        setAssignments(aRes.data || []);
        setTimetable(tRes.data || { todaySlots: [], summary: {} });
        setSessions(sRes.data || []);
        setCalendar(cRes.data || { events: [] });
        setNotifications(nRes.data || { summary: {}, notifications: [] });
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Loading faculty workspace…</div>;

  const classCount = new Set(assignments.map(a => a.class_id)).size;

  return (
    <>
      <PageHeader
        eyebrow="FACULTY OVERVIEW"
        title="Your teaching workspace"
        desc="Review today's timetable, mark class attendance, open live check-in codes, and monitor sessions."
        action={
          <div className="inline-actions">
            <button type="button" className="secondary" onClick={() => navigate('/checkin')}>
              <KeyRound size={15} /> Live Check-In Code
            </button>
            <button type="button" className="primary" onClick={() => navigate('/attendance')}>
              <CalendarCheck size={15} /> Mark Attendance
            </button>
          </div>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Assigned subjects</span>
          <strong>{assignments.length}</strong>
          <small>Across {classCount} class group(s)</small>
        </div>
        <div className="stat-card">
          <span>Today&apos;s classes</span>
          <strong>{timetable.todaySlots?.length ?? 0}</strong>
          <small>{timetable.summary?.weeklyHours ?? 0}h weekly load</small>
        </div>
        <div className="stat-card">
          <span>Sessions conducted</span>
          <strong>{sessions.length}</strong>
          <small>Recent recorded sessions</small>
        </div>
        <div className="stat-card">
          <span>Unread alerts</span>
          <strong>{notifications.summary?.unread ?? 0}</strong>
          <small>{calendar.events?.length ?? 0} event(s) this month</small>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-head">
            <h3>
              <Clock size={16} /> Today&apos;s Teaching Schedule
            </h3>
            <button type="button" className="text-btn" onClick={() => navigate('/timetable')}>
              Full timetable →
            </button>
          </div>
          {timetable.todaySlots?.length ? (
            <div className="timetable-today-strip">
              {timetable.todaySlots.map(slot => (
                <div className="timetable-slot-card" key={slot.id}>
                  <div className="panel-head">
                    <span className="pill">{slot.startTime} – {slot.endTime}</span>
                    <span className="muted">Room {slot.roomCode}</span>
                  </div>
                  <h4>{slot.subjectName}</h4>
                  <p className="muted">{slot.className} · {slot.periodLabel}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No classes scheduled in your timetable for today.</p>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>
              <Calendar size={16} /> Upcoming Campus Events
            </h3>
            <button type="button" className="text-btn" onClick={() => navigate('/calendar')}>
              Calendar →
            </button>
          </div>
          <div className="mini-stat-list">
            {(calendar.events || []).slice(0, 5).map(ev => (
              <div className="mini-stat" key={ev.id}>
                <span>{ev.title} ({ev.startDate})</span>
                <StatusBadge value={ev.eventType} />
              </div>
            ))}
            {!(calendar.events || []).length && (
              <p className="muted">No campus events scheduled for {currentMonth()}.</p>
            )}
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Your Teaching Assignments</h3>
          <button type="button" className="text-btn" onClick={() => navigate('/bulk-attendance')}>
            Bulk Attendance Entry →
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Department</th>
                <th>Class</th>
                <th>Subject</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map(x => (
                <tr key={x.id}>
                  <td>{x.department_name}</td>
                  <td>Year {x.year_level} · {x.section}</td>
                  <td>{x.subject_name}</td>
                </tr>
              ))}
              {!assignments.length && (
                <EmptyRow colSpan="3" text="No assignments yet. Contact the administrator." />
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function StudentDashboard() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState([]);
  const [timetable, setTimetable] = useState({ todaySlots: [] });
  const [achievements, setAchievements] = useState({ summary: {} });
  const [notifications, setNotifications] = useState({ summary: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/student/summary').catch(() => ({ data: [] })),
      api.get('/student/timetable').catch(() => ({ data: { todaySlots: [] } })),
      api.get('/student/achievements').catch(() => ({ data: { summary: {} } })),
      api.get('/notifications', { params: { unreadOnly: 'true' } }).catch(() => ({ data: { summary: {} } }))
    ])
      .then(([sRes, tRes, aRes, nRes]) => {
        setSummary(sRes.data || []);
        setTimetable(tRes.data || { todaySlots: [] });
        setAchievements(aRes.data || { summary: {} });
        setNotifications(nRes.data || { summary: {} });
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Loading student portal…</div>;

  const avg = summary.length ? summary.reduce((n, x) => n + x.percentage, 0) / summary.length : 0;
  const streakSummary = achievements.summary || {};

  return (
    <>
      <PageHeader
        eyebrow="STUDENT OVERVIEW"
        title="Your attendance at a glance"
        desc="Track subject percentages, today's timetable, live class check-ins, and your attendance streaks."
        action={
          <button type="button" className="primary" onClick={() => navigate('/checkin')}>
            <KeyRound size={15} /> Enter Check-In Code
          </button>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Average attendance</span>
          <strong>{avg.toFixed(1)}%</strong>
          <small>Across {summary.length} subject(s)</small>
        </div>
        <div className="stat-card">
          <span>Current streak</span>
          <strong>{streakSummary.currentStreak ?? 0}</strong>
          <small>Best streak: {streakSummary.bestStreak ?? 0}</small>
        </div>
        <div className="stat-card">
          <span>Today&apos;s classes</span>
          <strong>{timetable.todaySlots?.length ?? 0}</strong>
          <small>Scheduled in timetable</small>
        </div>
        <div className="stat-card">
          <span>Unread notifications</span>
          <strong>{notifications.summary?.unread ?? 0}</strong>
          <small>{streakSummary.unlockedBadges ?? 0} badge(s) unlocked</small>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-head">
            <h3>Subject-wise attendance</h3>
            <button type="button" className="text-btn" onClick={() => navigate('/insights')}>
              Attendance insights →
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Late</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody>
                {summary.map(x => (
                  <tr key={x.subject_id}>
                    <td>{x.subject_name}</td>
                    <td>{x.present}</td>
                    <td>{x.absent}</td>
                    <td>{x.late}</td>
                    <td>
                      <span className={`percentage ${x.warning?.toLowerCase()}`}>{x.percentage}%</span>
                    </td>
                  </tr>
                ))}
                {!summary.length && (
                  <EmptyRow colSpan="5" text="No attendance has been recorded yet." />
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>
              <Clock size={16} /> Today&apos;s Classes
            </h3>
            <button type="button" className="text-btn" onClick={() => navigate('/timetable')}>
              Weekly timetable →
            </button>
          </div>
          <div className="mini-stat-list">
            {(timetable.todaySlots || []).map(slot => (
              <div className="mini-stat" key={slot.id}>
                <span>
                  <b>{slot.subjectName}</b> ({slot.startTime}–{slot.endTime})
                </span>
                <span className="pill">Room {slot.roomCode}</span>
              </div>
            ))}
            {!(timetable.todaySlots || []).length && (
              <p className="muted">No scheduled classes in your timetable today.</p>
            )}
          </div>
          <div className="review-actions" style={{ marginTop: '16px' }}>
            <button type="button" className="secondary" onClick={() => navigate('/achievements')}>
              <Flame size={14} /> View Badges
            </button>
            <button type="button" className="secondary" onClick={() => navigate('/notifications')}>
              <Bell size={14} /> Inbox
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
