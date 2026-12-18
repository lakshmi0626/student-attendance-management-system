import React, { useEffect, useState } from 'react';
import { BarChart2, Download, RefreshCw } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

export default function DepartmentAnalyticsPage() {
  const [data, setData] = useState({ summary: {}, departments: [], classes: [], facultyCoverage: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/analytics/departments');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load department analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const exportCsv = async () => {
    try {
      const res = await api.get('/admin/analytics/departments', {
        params: { format: 'csv' },
        responseType: 'blob'
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'department-analytics.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to export department analytics CSV.');
    }
  };

  const summary = data.summary || {};

  return (
    <>
      <PageHeader
        eyebrow="CAMPUS INTELLIGENCE"
        title="Department & Workload Analytics"
        desc="Compare department attendance health, class performance, and faculty teaching coverage."
        action={
          <div className="inline-actions">
            <button type="button" className="secondary" onClick={loadAnalytics}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="primary" onClick={exportCsv}>
              <Download size={15} /> Export CSV
            </button>
          </div>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Departments</span>
          <strong>{summary.departmentCount ?? 0}</strong>
          <small>Tracked academic units</small>
        </div>
        <div className="stat-card">
          <span>Campus attendance</span>
          <strong>{summary.overallAttendanceRate ?? 0}%</strong>
          <small>Weighted across all records</small>
        </div>
        <div className="stat-card">
          <span>Sessions conducted</span>
          <strong>{summary.totalSessions ?? 0}</strong>
          <small>Total recorded lectures</small>
        </div>
        <div className="stat-card">
          <span>Leading department</span>
          <strong>{summary.topDepartment || '—'}</strong>
          <small>Highest attendance rate</small>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      {loading ? (
        <div className="loading">Aggregating department analytics…</div>
      ) : (
        <>
          <div className="panel chart-panel">
            <div className="panel-head">
              <div>
                <h3>
                  <BarChart2 size={16} /> Attendance Rate by Department (%)
                </h3>
                <p className="muted">Present percentage across recorded sessions</p>
              </div>
              <span className="pill">{data.departments.length} department(s)</span>
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.departments}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebe5" />
                  <XAxis dataKey="departmentCode" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip formatter={v => `${v}%`} />
                  <Bar dataKey="attendanceRate" name="Attendance %" fill="#748b69" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel">
            <h3>Department Health Breakdown</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Department</th>
                    <th>Students</th>
                    <th>Faculty</th>
                    <th>Sessions</th>
                    <th>Attendance</th>
                    <th>≥75% / 65–74% / &lt;65%</th>
                    <th>Health</th>
                  </tr>
                </thead>
                <tbody>
                  {data.departments.map(dept => (
                    <tr key={dept.departmentId}>
                      <td><code>{dept.departmentCode}</code></td>
                      <td><b>{dept.departmentName}</b></td>
                      <td>{dept.studentCount}</td>
                      <td>{dept.facultyCount}</td>
                      <td>{dept.sessionsConducted}</td>
                      <td><b>{dept.attendanceRate}%</b></td>
                      <td>
                        {dept.studentBands.eligible} / {dept.studentBands.condonation} / {dept.studentBands.detained}
                      </td>
                      <td><StatusBadge value={dept.healthTier} /></td>
                    </tr>
                  ))}
                  {!data.departments.length && (
                    <EmptyRow colSpan="8" text="No department data available." />
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>Class-by-Class Attendance</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Department</th>
                    <th>Academic Year</th>
                    <th>Students</th>
                    <th>Sessions</th>
                    <th>Present / Absent / Late</th>
                    <th>Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.classes.map(cls => (
                    <tr key={cls.classId}>
                      <td><b>{cls.className}</b></td>
                      <td>{cls.departmentName}</td>
                      <td>{cls.academicYear}</td>
                      <td>{cls.studentCount}</td>
                      <td>{cls.sessionsConducted}</td>
                      <td>{cls.present} / {cls.absent} / {cls.late}</td>
                      <td><b>{cls.attendanceRate}%</b></td>
                    </tr>
                  ))}
                  {!data.classes.length && (
                    <EmptyRow colSpan="7" text="No class records found." />
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>Faculty Teaching & Timetable Coverage</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Employee Code</th>
                    <th>Faculty</th>
                    <th>Department</th>
                    <th>Assigned Subjects</th>
                    <th>Weekly Timetable Slots</th>
                    <th>Sessions Conducted</th>
                    <th>Avg Class Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.facultyCoverage.map(fac => (
                    <tr key={fac.facultyId}>
                      <td><code>{fac.employeeCode}</code></td>
                      <td><b>{fac.facultyName}</b></td>
                      <td>{fac.departmentName}</td>
                      <td>{fac.assignedSubjects}</td>
                      <td>{fac.weeklyTimetableSlots}</td>
                      <td>{fac.sessionsConducted}</td>
                      <td><b>{fac.attendanceRate}%</b></td>
                    </tr>
                  ))}
                  {!data.facultyCoverage.length && (
                    <EmptyRow colSpan="7" text="No faculty members found." />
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
