import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Flame } from 'lucide-react';
import api from '../api';
import { PageHeader, EmptyRow } from '../components/PageHeader';

export default function AchievementsPage({ user }) {
  const isFaculty = user.role === 'FACULTY';
  const [studentData, setStudentData] = useState({ summary: {}, badges: [], subjects: [] });
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    if (isFaculty) {
      api.get('/faculty/class-consistency')
        .then(res => setLeaderboard(res.data?.leaderboard || []))
        .catch(err => setError(err.response?.data?.message || 'Unable to load class consistency data.'))
        .finally(() => setLoading(false));
    } else {
      api.get('/student/achievements')
        .then(res => setStudentData(res.data))
        .catch(err => setError(err.response?.data?.message || 'Unable to load attendance achievements.'))
        .finally(() => setLoading(false));
    }
  }, [isFaculty]);

  if (isFaculty) {
    return (
      <>
        <PageHeader
          eyebrow="STUDENT ENGAGEMENT"
          title="Class Consistency & Streaks"
          desc="Track student attendance streaks and punctuality across your assigned teaching sections."
        />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="panel">
          <div className="panel-head">
            <h3>
              <Flame size={16} /> Student Consistency Leaderboard
            </h3>
            <span className="pill">{leaderboard.length} student(s)</span>
          </div>
          {loading ? (
            <div className="loading">Calculating student consistency…</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Roll Number</th>
                    <th>Student</th>
                    <th>Current Streak</th>
                    <th>Best Streak</th>
                    <th>Punctuality</th>
                    <th>Overall %</th>
                    <th>Badges</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map(row => (
                    <tr key={row.studentId}>
                      <td>{row.rollNumber}</td>
                      <td><b>{row.studentName}</b></td>
                      <td>{row.currentStreak} session(s)</td>
                      <td>{row.bestStreak} session(s)</td>
                      <td>{row.punctualityRate}%</td>
                      <td><b>{row.overallPercentage}%</b></td>
                      <td>{row.unlockedBadges}/{row.totalBadges}</td>
                    </tr>
                  ))}
                  {!leaderboard.length && (
                    <EmptyRow colSpan="7" text="No student attendance history recorded yet." />
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  const summary = studentData.summary || {};

  return (
    <>
      <PageHeader
        eyebrow="ATTENDANCE MILESTONES"
        title="Streaks & Achievements"
        desc="Build consistent class attendance habits, improve punctuality, and unlock academic milestones."
      />

      {error && <p className="error" role="alert">{error}</p>}

      {loading ? (
        <div className="loading">Computing your attendance streaks…</div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span>Current streak</span>
              <strong>{summary.currentStreak ?? 0}</strong>
              <small>Consecutive on-time sessions</small>
            </div>
            <div className="stat-card">
              <span>Best streak</span>
              <strong>{summary.bestStreak ?? 0}</strong>
              <small>Personal record</small>
            </div>
            <div className="stat-card">
              <span>Punctuality rate</span>
              <strong>{summary.punctualityRate ?? 0}%</strong>
              <small>{summary.lateTotal ?? 0} late arrival(s)</small>
            </div>
            <div className="stat-card">
              <span>Badges unlocked</span>
              <strong>{summary.unlockedBadges ?? 0} / {summary.totalBadges ?? 0}</strong>
              <small>Overall attendance: {summary.overallPercentage ?? 0}%</small>
            </div>
          </div>

          <div className="panel">
            <h3>
              <Award size={16} /> Attendance Milestones
            </h3>
            <div className="badge-grid">
              {(studentData.badges || []).map(badge => (
                <article key={badge.id} className={`badge-card ${badge.unlocked ? 'unlocked' : 'locked'}`}>
                  <div className="panel-head">
                    <h4>{badge.title}</h4>
                    {badge.unlocked ? (
                      <span className="status present"><CheckCircle2 size={12} /> Unlocked</span>
                    ) : (
                      <span className="pill">{badge.progressPercentage}%</span>
                    )}
                  </div>
                  <p className="muted">{badge.description}</p>
                  <div className="progress-track">
                    <span style={{ width: `${badge.progressPercentage}%` }} />
                  </div>
                  <small className="muted">
                    Progress: {badge.currentValue} / {badge.target}
                  </small>
                </article>
              ))}
            </div>
          </div>

          <div className="panel">
            <h3>Subject-wise Consistency</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Late</th>
                    <th>Current Streak</th>
                    <th>Best Streak</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {(studentData.subjects || []).map(sub => (
                    <tr key={sub.subjectId}>
                      <td><b>{sub.subjectName}</b></td>
                      <td>{sub.presentTotal}</td>
                      <td>{sub.absentTotal}</td>
                      <td>{sub.lateTotal}</td>
                      <td>{sub.currentStreak}</td>
                      <td>{sub.bestStreak}</td>
                      <td><b>{sub.overallPercentage}%</b></td>
                    </tr>
                  ))}
                  {!studentData.subjects?.length && (
                    <EmptyRow colSpan="7" text="No attendance records available yet." />
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
