const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');
const { auth, allow, asyncHandler } = require('./middleware');

const valid = (v, max=150) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || '');
const roleRoute = (role, path, handler) => router[ 'get' ](path, auth, allow(role, 'ADMIN'), asyncHandler(handler));

router.post('/auth/login', asyncHandler(async (req,res) => {
  const { email, password } = req.body || {};
  if (!emailOk(email) || !valid(password, 200)) return res.status(400).json({message:'Enter a valid email and password'});
  const [rows] = await db.query('SELECT id,name,email,password_hash,role,active FROM users WHERE email=?', [email.toLowerCase()]);
  const u = rows[0];
  if (!u || !u.active || !(await bcrypt.compare(password, u.password_hash))) return res.status(401).json({message:'Invalid email or password'});
  const token = jwt.sign({id:u.id, name:u.name, email:u.email, role:u.role}, process.env.JWT_SECRET, {expiresIn:process.env.JWT_EXPIRES_IN || '8h'});
  res.json({token,user:{id:u.id,name:u.name,email:u.email,role:u.role}});
}));
router.get('/auth/me', auth, asyncHandler(async(req,res)=>{
  const [r]=await db.query('SELECT id,name,email,role FROM users WHERE id=? AND active=1',[req.user.id]);
  if(!r[0]) return res.status(401).json({message:'Account unavailable'});
  res.json({user:r[0]});
}));
router.post('/auth/change-password', auth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!valid(currentPassword, 200) || !valid(newPassword, 100) || newPassword.length < 8) {
    return res.status(400).json({ message: 'Provide current password and a new password of at least 8 characters' });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ message: 'New password must be different from current password' });
  }
  const [rows] = await db.query('SELECT password_hash FROM users WHERE id=? AND active=1', [req.user.id]);
  if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    return res.status(401).json({ message: 'Current password is incorrect' });
  }
  const nextHash = await bcrypt.hash(newPassword, 12);
  await db.query('UPDATE users SET password_hash=? WHERE id=?', [nextHash, req.user.id]);
  res.json({ message: 'Password updated successfully' });
}));

// Admin overview
router.get('/admin/dashboard', auth, allow('ADMIN'), asyncHandler(async(req,res)=>{
  const [[s]] = await db.query('SELECT COUNT(*) total FROM students');
  const [[f]] = await db.query('SELECT COUNT(*) total FROM faculty');
  const [[c]] = await db.query('SELECT COUNT(*) total FROM classes');
  const [[today]] = await db.query(`SELECT SUM(a.status='PRESENT') present, SUM(a.status='ABSENT') absent,
    COUNT(*) total FROM attendance a JOIN attendance_sessions x ON x.id=a.session_id WHERE x.session_date=CURDATE()`);
  const [[overall]] = await db.query(`SELECT SUM(a.status='PRESENT') present, COUNT(*) total FROM attendance a`);
  const [trend] = await db.query(`SELECT x.session_date date, SUM(a.status='PRESENT') present, COUNT(*) total
    FROM attendance a JOIN attendance_sessions x ON x.id=a.session_id
    WHERE x.session_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY x.session_date ORDER BY x.session_date`);
  const [recent] = await db.query(`SELECT u.name student_name, a.status, x.session_date, sub.name subject_name
    FROM attendance a JOIN students st ON st.id=a.student_id JOIN users u ON u.id=st.user_id
    JOIN attendance_sessions x ON x.id=a.session_id JOIN subjects sub ON sub.id=x.subject_id
    ORDER BY a.updated_at DESC LIMIT 8`);
  res.json({students:s.total,faculty:f.total,classes:c.total,present:Number(today.present||0),absent:Number(today.absent||0),
    overallPercentage:overall.total?Math.round(overall.present/overall.total*1000)/10:0,trend,recent});
}));

// Generic admin resource endpoints
const resources = {
 departments:{table:'departments',fields:['name','code'],select:'id,name,code'},
 classes:{table:'classes',fields:['department_id','year_level','section','academic_year'],select:'id,department_id,year_level,section,academic_year'},
 subjects:{table:'subjects',fields:['department_id','code','name','semester'],select:'id,department_id,code,name,semester'},
};
for (const [key,cfg] of Object.entries(resources)) {
 router.get(`/admin/${key}`,auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
   const [rows]=await db.query(`SELECT ${cfg.select} FROM ${cfg.table} ORDER BY id DESC`); res.json(rows);
 }));
 const parseResourceValues = (body = {}) => {
   const vals = cfg.fields.map(k => (typeof body[k] === 'string' ? body[k].trim() : body[k]));
   if (vals.some(v => v === undefined || v === null || String(v).trim() === '')) return { error: 'All fields are required' };
   if (key === 'classes') {
     const yl = Number(body.year_level);
     if (!Number.isInteger(yl) || yl < 1 || yl > 6) return { error: 'Year level must be an integer between 1 and 6' };
   }
   if (key === 'subjects') {
     const sem = Number(body.semester);
     if (!Number.isInteger(sem) || sem < 1 || sem > 12) return { error: 'Semester must be an integer between 1 and 12' };
   }
   return { vals };
 };
 router.post(`/admin/${key}`,auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
   const { vals, error } = parseResourceValues(req.body);
   if (error) return res.status(400).json({ message: error });
   const [r]=await db.query(`INSERT INTO ${cfg.table} (${cfg.fields.join(',')}) VALUES (${cfg.fields.map(()=>'?').join(',')})`,vals);
   res.status(201).json({id:r.insertId,message:'Created successfully'});
 }));
 router.put(`/admin/${key}/:id`,auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
   const { vals, error } = parseResourceValues(req.body);
   if (error) return res.status(400).json({ message: error });
   const [r]=await db.query(`UPDATE ${cfg.table} SET ${cfg.fields.map(k=>`${k}=?`).join(',')} WHERE id=?`,[...vals,req.params.id]);
   if (!r.affectedRows) return res.status(404).json({message:'Record not found'});
   res.json({message:'Updated successfully'});
 }));
 router.delete(`/admin/${key}/:id`,auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
   const [r]=await db.query(`DELETE FROM ${cfg.table} WHERE id=?`,[req.params.id]);
   if (!r.affectedRows) return res.status(404).json({message:'Record not found'});
   res.json({message:'Deleted successfully'});
 }));
}

router.get('/admin/students',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const [rows]=await db.query(`SELECT s.id,s.roll_number,s.phone,u.name,u.email,s.department_id,s.class_id,d.name department_name,
 c.year_level,c.section FROM students s JOIN users u ON u.id=s.user_id JOIN departments d ON d.id=s.department_id JOIN classes c ON c.id=s.class_id ORDER BY s.id DESC`);
 res.json(rows);
}));
router.post('/admin/students',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const {name,email,password,roll_number,department_id,class_id,phone}=req.body;
 if(!valid(name)||!emailOk(email)||!valid(password,100)||password.length<8||!valid(roll_number,40)||!department_id||!class_id) return res.status(400).json({message:'Provide valid student details; password must be at least 8 characters'});
 const conn=await db.getConnection();
 try { await conn.beginTransaction(); const hash=await bcrypt.hash(password,12);
 const [u]=await conn.query('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)',[name.trim(),email.toLowerCase(),hash,'STUDENT']);
 await conn.query('INSERT INTO students(user_id,roll_number,department_id,class_id,phone) VALUES(?,?,?,?,?)',[u.insertId,roll_number,department_id,class_id,phone||null]);
 await conn.commit(); res.status(201).json({message:'Student created'}); } catch(e){await conn.rollback();throw e;} finally{conn.release();}
}));
router.put('/admin/students/:id',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const {name,email,roll_number,department_id,class_id,phone}=req.body;
 if(!valid(name)||!emailOk(email)||!valid(roll_number,40)||!department_id||!class_id) return res.status(400).json({message:'Invalid student details'});
 await db.query(`UPDATE students s JOIN users u ON u.id=s.user_id SET u.name=?,u.email=?,s.roll_number=?,s.department_id=?,s.class_id=?,s.phone=? WHERE s.id=?`,
 [name,email.toLowerCase(),roll_number,department_id,class_id,phone||null,req.params.id]); res.json({message:'Student updated'});
}));
router.delete('/admin/students/:id',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 await db.query('DELETE u FROM users u JOIN students s ON s.user_id=u.id WHERE s.id=?',[req.params.id]);res.json({message:'Student deleted'});
}));
router.get('/admin/faculty',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const [r]=await db.query(`SELECT f.id,f.employee_code,f.department_id,f.phone,u.name,u.email,d.name department_name FROM faculty f JOIN users u ON u.id=f.user_id JOIN departments d ON d.id=f.department_id ORDER BY f.id DESC`);res.json(r);
}));
router.post('/admin/faculty',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const {name,email,password,employee_code,department_id,phone}=req.body;
 if(!valid(name)||!emailOk(email)||!valid(password,100)||password.length<8||!valid(employee_code,40)||!department_id) return res.status(400).json({message:'Provide valid faculty details; password must be at least 8 characters'});
 const conn=await db.getConnection();try{await conn.beginTransaction();const hash=await bcrypt.hash(password,12);
 const [u]=await conn.query('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)',[name,email.toLowerCase(),hash,'FACULTY']);
 await conn.query('INSERT INTO faculty(user_id,employee_code,department_id,phone) VALUES(?,?,?,?)',[u.insertId,employee_code,department_id,phone||null]);await conn.commit();res.status(201).json({message:'Faculty created'});
 }catch(e){await conn.rollback();throw e;}finally{conn.release();}
}));
router.put('/admin/faculty/:id', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const { name, email, employee_code, department_id, phone } = req.body || {};
  if (!valid(name) || !emailOk(email) || !valid(employee_code, 40) || !department_id) {
    return res.status(400).json({ message: 'Invalid faculty details' });
  }
  const [result] = await db.query(
    `UPDATE faculty f JOIN users u ON u.id=f.user_id SET u.name=?,u.email=?,f.employee_code=?,f.department_id=?,f.phone=? WHERE f.id=?`,
    [name.trim(), email.trim().toLowerCase(), employee_code.trim(), department_id, phone ? String(phone).trim() : null, req.params.id]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Faculty member not found' });
  res.json({ message: 'Faculty updated' });
}));
router.delete('/admin/faculty/:id', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const [result] = await db.query('DELETE u FROM users u JOIN faculty f ON f.user_id=u.id WHERE f.id=?', [req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'Faculty member not found' });
  res.json({ message: 'Faculty deleted' });
}));
router.get('/admin/assignments',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const [r]=await db.query(`SELECT a.id,a.faculty_id,a.class_id,a.subject_id,u.name faculty_name,sub.name subject_name,c.year_level,c.section,d.name department_name
 FROM faculty_assignments a JOIN faculty f ON f.id=a.faculty_id JOIN users u ON u.id=f.user_id JOIN subjects sub ON sub.id=a.subject_id
 JOIN classes c ON c.id=a.class_id JOIN departments d ON d.id=c.department_id ORDER BY a.id DESC`);res.json(r);
}));
router.post('/admin/assignments',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const {faculty_id,class_id,subject_id}=req.body;if(!faculty_id||!class_id||!subject_id)return res.status(400).json({message:'All assignment fields are required'});
 await db.query('INSERT INTO faculty_assignments(faculty_id,class_id,subject_id) VALUES(?,?,?)',[faculty_id,class_id,subject_id]);res.status(201).json({message:'Assignment created'});
}));
router.delete('/admin/assignments/:id',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{await db.query('DELETE FROM faculty_assignments WHERE id=?',[req.params.id]);res.json({message:'Assignment deleted'});}));
function buildReportWhere(query = {}) {
  const { from, to, classId, subjectId, departmentId } = query;
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  if ((from && !isoDate.test(from)) || (to && !isoDate.test(to))) {
    return { error: 'Dates must use YYYY-MM-DD format' };
  }
  if (from && to && from > to) {
    return { error: 'Start date cannot be after end date' };
  }
  const clauses = ['1=1'];
  const params = [];
  if (from) { clauses.push('x.session_date>=?'); params.push(from); }
  if (to) { clauses.push('x.session_date<=?'); params.push(to); }
  if (classId) { clauses.push('x.class_id=?'); params.push(classId); }
  if (subjectId) { clauses.push('x.subject_id=?'); params.push(subjectId); }
  if (departmentId) { clauses.push('c.department_id=?'); params.push(departmentId); }
  return { whereSql: clauses.join(' AND '), params };
}
router.get('/admin/reports',auth,allow('ADMIN'),asyncHandler(async(req,res)=>{
 const { whereSql, params, error } = buildReportWhere(req.query);
 if (error) return res.status(400).json({ message: error });
 const sql=`SELECT u.name student_name,s.roll_number,sub.name subject_name,x.session_date,a.status,c.year_level,c.section FROM attendance a
 JOIN students s ON s.id=a.student_id JOIN users u ON u.id=s.user_id JOIN attendance_sessions x ON x.id=a.session_id
 JOIN subjects sub ON sub.id=x.subject_id JOIN classes c ON c.id=x.class_id WHERE ${whereSql} ORDER BY x.session_date DESC,u.name`;
 const [r]=await db.query(sql,params);res.json(r);
}));
router.get('/admin/reports/summary', auth, allow('ADMIN'), asyncHandler(async (req, res) => {
  const { whereSql, params, error } = buildReportWhere(req.query);
  if (error) return res.status(400).json({ message: error });
  const [[row]] = await db.query(
    `SELECT COUNT(*) total, SUM(a.status='PRESENT') present, SUM(a.status='ABSENT') absent, SUM(a.status='LATE') late
     FROM attendance a JOIN attendance_sessions x ON x.id=a.session_id JOIN classes c ON c.id=x.class_id WHERE ${whereSql}`,
    params
  );
  const total = Number(row?.total || 0);
  const present = Number(row?.present || 0);
  res.json({
    total,
    present,
    absent: Number(row?.absent || 0),
    late: Number(row?.late || 0),
    percentage: total ? Math.round((present / total) * 1000) / 10 : 0
  });
}));

// Faculty endpoints
router.get('/faculty/assignments',auth,allow('FACULTY'),asyncHandler(async(req,res)=>{
 const [r]=await db.query(`SELECT a.id,c.id class_id,c.year_level,c.section,c.academic_year,d.name department_name,
 sub.id subject_id,sub.name subject_name,sub.code FROM faculty f JOIN faculty_assignments a ON a.faculty_id=f.id
 JOIN classes c ON c.id=a.class_id JOIN departments d ON d.id=c.department_id JOIN subjects sub ON sub.id=a.subject_id
 WHERE f.user_id=? ORDER BY c.year_level,sub.name`,[req.user.id]);res.json(r);
}));
router.get('/faculty/students',auth,allow('FACULTY'),asyncHandler(async(req,res)=>{
 const {classId}=req.query;if(!classId)return res.status(400).json({message:'classId is required'});
 const [allowed]=await db.query('SELECT id FROM faculty_assignments a JOIN faculty f ON f.id=a.faculty_id WHERE f.user_id=? AND a.class_id=?',[req.user.id,classId]);
 if(!allowed.length)return res.status(403).json({message:'Class not assigned to you'});
 const [r]=await db.query(`SELECT s.id student_id,s.roll_number,u.name FROM students s JOIN users u ON u.id=s.user_id WHERE s.class_id=? ORDER BY s.roll_number`,[classId]);res.json(r);
}));
function isValidCalendarDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str || '')) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
router.post('/faculty/attendance',auth,allow('FACULTY'),asyncHandler(async(req,res)=>{
 const {class_id,subject_id,session_date,period_label='Regular',records}=req.body || {};
 const cleanPeriod = String(period_label || '').trim();
 if(!class_id||!subject_id||!isValidCalendarDate(session_date)||!valid(cleanPeriod, 30)||!Array.isArray(records)||!records.length){
   return res.status(400).json({message:'Provide valid class, subject, calendar date, period label (max 30 chars), and records'});
 }
 const [[f]]=await db.query('SELECT id FROM faculty WHERE user_id=?',[req.user.id]);if(!f)return res.status(403).json({message:'Faculty profile not found'});
 const [a]=await db.query('SELECT id FROM faculty_assignments WHERE faculty_id=? AND class_id=? AND subject_id=?',[f.id,class_id,subject_id]);if(!a.length)return res.status(403).json({message:'You are not assigned to this class and subject'});
 const conn=await db.getConnection();try{await conn.beginTransaction();
 const [ss]=await conn.query('INSERT INTO attendance_sessions(class_id,subject_id,faculty_id,session_date,period_label) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)',[class_id,subject_id,f.id,session_date,cleanPeriod]);
 const sessionId=ss.insertId;
 const [students]=await conn.query('SELECT id FROM students WHERE class_id=?',[class_id]);const allowedIds=new Set(students.map(x=>Number(x.id)));
 for(const rec of records){if(!allowedIds.has(Number(rec.student_id))||!['PRESENT','ABSENT','LATE'].includes(rec.status))throw Object.assign(new Error('Invalid student or attendance status'),{status:400});
 await conn.query(`INSERT INTO attendance(session_id,student_id,status,marked_by) VALUES(?,?,?,?)
 ON DUPLICATE KEY UPDATE status=VALUES(status),marked_by=VALUES(marked_by)`,[sessionId,rec.student_id,rec.status,f.id]);}
 await conn.commit();res.status(201).json({message:'Attendance saved successfully',sessionId});
 }catch(e){await conn.rollback();throw e;}finally{conn.release();}
}));
router.get('/faculty/sessions', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT x.id, x.session_date, x.period_label, c.year_level, c.section, sub.name subject_name, sub.code subject_code,
            COUNT(a.id) total_students,
            SUM(a.status='PRESENT') present_count,
            SUM(a.status='ABSENT') absent_count,
            SUM(a.status='LATE') late_count
     FROM attendance_sessions x
     JOIN faculty f ON f.id = x.faculty_id
     JOIN classes c ON c.id = x.class_id
     JOIN subjects sub ON sub.id = x.subject_id
     LEFT JOIN attendance a ON a.session_id = x.id
     WHERE f.user_id = ?
     GROUP BY x.id, x.session_date, x.period_label, c.year_level, c.section, sub.name, sub.code
     ORDER BY x.session_date DESC, x.id DESC
     LIMIT 50`,
    [req.user.id]
  );
  res.json(rows);
}));
router.get('/faculty/attendance/:sessionId',auth,allow('FACULTY'),asyncHandler(async(req,res)=>{
 const [r]=await db.query(`SELECT a.student_id,a.status,s.roll_number,u.name FROM attendance a JOIN students s ON s.id=a.student_id JOIN users u ON u.id=s.user_id
 JOIN attendance_sessions x ON x.id=a.session_id JOIN faculty f ON f.id=x.faculty_id WHERE x.id=? AND f.user_id=?`,[req.params.sessionId,req.user.id]);
 if(!r.length)return res.status(404).json({message:'Attendance session not found'});
 res.json(r);
}));


const { buildFacultyAnalytics } = require('./faculty-analytics');

// Faculty analytics are always scoped to the authenticated faculty account.
router.get('/faculty/analytics', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const [subjects] = await db.query(
    `SELECT a.id assignment_id, sub.id subject_id, sub.name subject_name,
            c.year_level, c.section,
            COUNT(DISTINCT x.id) sessions_conducted,
            COUNT(att.id) total_records,
            SUM(att.status='PRESENT') present,
            SUM(att.status='ABSENT') absent,
            SUM(att.status='LATE') late,
            MAX(x.session_date) latest_session_date
     FROM faculty f
     JOIN faculty_assignments a ON a.faculty_id=f.id
     JOIN classes c ON c.id=a.class_id
     JOIN subjects sub ON sub.id=a.subject_id
     LEFT JOIN attendance_sessions x
       ON x.faculty_id=f.id AND x.class_id=a.class_id AND x.subject_id=a.subject_id
     LEFT JOIN attendance att ON att.session_id=x.id
     WHERE f.user_id=?
     GROUP BY a.id, sub.id, sub.name, c.year_level, c.section
     ORDER BY sub.name, c.year_level, c.section`,
    [req.user.id]
  );

  const [sessions] = await db.query(
    `SELECT x.id session_id, sub.name subject_name, c.year_level, c.section,
            x.session_date, x.period_label,
            COUNT(att.id) total_students,
            SUM(att.status='PRESENT') present_count,
            SUM(att.status='ABSENT') absent_count,
            SUM(att.status='LATE') late_count
     FROM attendance_sessions x
     JOIN faculty f ON f.id=x.faculty_id
     JOIN classes c ON c.id=x.class_id
     JOIN subjects sub ON sub.id=x.subject_id
     LEFT JOIN attendance att ON att.session_id=x.id
     WHERE f.user_id=?
     GROUP BY x.id, sub.name, c.year_level, c.section, x.session_date, x.period_label
     ORDER BY x.session_date DESC, x.id DESC
     LIMIT 20`,
    [req.user.id]
  );

  res.json(buildFacultyAnalytics(subjects, sessions));
}));

// Student self-service
router.get('/student/profile',auth,allow('STUDENT'),asyncHandler(async(req,res)=>{
 const [r]=await db.query(`SELECT u.name,u.email,s.roll_number,s.phone,d.name department_name,c.year_level,c.section,c.academic_year
 FROM students s JOIN users u ON u.id=s.user_id JOIN departments d ON d.id=s.department_id JOIN classes c ON c.id=s.class_id WHERE u.id=?`,[req.user.id]);
 if(!r[0])return res.status(404).json({message:'Student profile not found'});res.json(r[0]);
}));
router.get('/student/attendance',auth,allow('STUDENT'),asyncHandler(async(req,res)=>{
 const {month,subjectId,status}=req.query;
 if(month && !/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({message:'Month must use YYYY-MM format'});
 if(status && !['PRESENT','ABSENT','LATE'].includes(status)) return res.status(400).json({message:'Invalid attendance status filter'});
 let sql=`SELECT a.id attendance_id,x.session_date,sub.id subject_id,sub.name subject_name,a.status,x.period_label FROM attendance a
 JOIN students s ON s.id=a.student_id JOIN attendance_sessions x ON x.id=a.session_id JOIN subjects sub ON sub.id=x.subject_id
 WHERE s.user_id=?`;const p=[req.user.id];
 if(month){sql+=' AND DATE_FORMAT(x.session_date,"%Y-%m")=?';p.push(month);}
 if(subjectId){sql+=' AND sub.id=?';p.push(subjectId);}
 if(status){sql+=' AND a.status=?';p.push(status);}
 sql+=' ORDER BY x.session_date DESC,sub.name';const [r]=await db.query(sql,p);res.json(r);
}));

const { buildAttendanceForecast } = require('./attendance-forecast');

// A student-only planning tool; query parameters describe hypothetical future sessions.

const { compareForecastScenarios } = require('./attendance-forecast-scenarios');

router.get('/student/forecast/scenarios',auth,allow('STUDENT'),asyncHandler(async(req,res)=>{
 const [subjects]=await db.query(
  `SELECT sub.id subject_id,sub.name subject_name,COUNT(*) conducted,
          SUM(a.status='PRESENT') present,SUM(a.status='ABSENT') absent,
          SUM(a.status='LATE') late
   FROM attendance a
   JOIN students st ON st.id=a.student_id
   JOIN attendance_sessions x ON x.id=a.session_id
   JOIN subjects sub ON sub.id=x.subject_id
   WHERE st.user_id=? AND x.session_date<=CURDATE()
   GROUP BY sub.id,sub.name
   ORDER BY sub.name`,
  [req.user.id]
 );
 const result=compareForecastScenarios(subjects);
 if(result.error)return res.status(400).json({message:result.error});
 res.json(result);
}));

router.get('/student/forecast',auth,allow('STUDENT'),asyncHandler(async(req,res)=>{
 const plannedPresent=req.query.plannedPresent===undefined?'0':req.query.plannedPresent;
 const plannedAbsent=req.query.plannedAbsent===undefined?'0':req.query.plannedAbsent;
 const [subjects]=await db.query(
  `SELECT sub.id subject_id,sub.name subject_name,COUNT(*) conducted,
          SUM(a.status='PRESENT') present,SUM(a.status='ABSENT') absent,
          SUM(a.status='LATE') late
   FROM attendance a
   JOIN students st ON st.id=a.student_id
   JOIN attendance_sessions x ON x.id=a.session_id
   JOIN subjects sub ON sub.id=x.subject_id
   WHERE st.user_id=? AND x.session_date<=CURDATE()
   GROUP BY sub.id,sub.name
   ORDER BY sub.name`,
  [req.user.id]
 );
 const result=buildAttendanceForecast(subjects,plannedPresent,plannedAbsent);
 if(result.error)return res.status(400).json({message:result.error});
 res.json(result);
}));

router.get('/student/summary',auth,allow('STUDENT'),asyncHandler(async(req,res)=>{
 const [r]=await db.query(`SELECT sub.id subject_id,sub.name subject_name,COUNT(*) conducted,
 SUM(a.status='PRESENT') present,SUM(a.status='ABSENT') absent,SUM(a.status='LATE') late,
 ROUND(100*SUM(a.status='PRESENT')/NULLIF(COUNT(*),0),1) percentage
 FROM attendance a JOIN students s ON s.id=a.student_id JOIN attendance_sessions x ON x.id=a.session_id
 JOIN subjects sub ON sub.id=x.subject_id WHERE s.user_id=? GROUP BY sub.id,sub.name ORDER BY sub.name`,[req.user.id]);
 res.json(r.map(x=>{
   const pct = Number(x.percentage || 0);
   return {
     ...x,
     conducted: Number(x.conducted || 0),
     present: Number(x.present || 0),
     absent: Number(x.absent || 0),
     late: Number(x.late || 0),
     percentage: pct,
     warning: pct >= 75 ? 'GREEN' : pct >= 65 ? 'ORANGE' : 'RED'
   };
 }));
}));

const { buildAttendanceInsights } = require('./attendance-insights');

// Student attendance health, monthly trend and early-warning insights.
router.get('/student/insights', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const [subjects] = await db.query(
    `SELECT sub.id subject_id, sub.name subject_name, COUNT(*) conducted,
            SUM(a.status='PRESENT') present, SUM(a.status='ABSENT') absent,
            SUM(a.status='LATE') late
     FROM attendance a
     JOIN students s ON s.id=a.student_id
     JOIN attendance_sessions x ON x.id=a.session_id
     JOIN subjects sub ON sub.id=x.subject_id
     WHERE s.user_id=?
     GROUP BY sub.id, sub.name
     ORDER BY sub.name`,
    [req.user.id]
  );
  const [recent] = await db.query(
    `SELECT x.subject_id, a.status, x.session_date, x.id session_id
     FROM attendance a
     JOIN students s ON s.id=a.student_id
     JOIN attendance_sessions x ON x.id=a.session_id
     WHERE s.user_id=?
     ORDER BY x.session_date DESC, x.id DESC
     LIMIT 500`,
    [req.user.id]
  );
  const [trend] = await db.query(
    `SELECT DATE_FORMAT(x.session_date, '%Y-%m') month,
            COUNT(*) conducted, SUM(a.status='PRESENT') present,
            SUM(a.status='ABSENT') absent, SUM(a.status='LATE') late
     FROM attendance a
     JOIN students s ON s.id=a.student_id
     JOIN attendance_sessions x ON x.id=a.session_id
     WHERE s.user_id=?
       AND x.session_date >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 5 MONTH), '%Y-%m-01')
     GROUP BY DATE_FORMAT(x.session_date, '%Y-%m')
     ORDER BY month`,
    [req.user.id]
  );
  res.json(buildAttendanceInsights(subjects, recent, trend));
}));


const {
  normalizeCorrectionInput,
  normalizeReviewInput,
  normalizeRequestFilter,
  buildCorrectionRequestSummary
} = require('./attendance-corrections');

const correctionSelect = `
  SELECT cr.id, cr.attendance_id, cr.student_id, u.name student_name,
         st.roll_number, sub.name subject_name, x.session_date, x.period_label,
         a.status current_status, cr.requested_status, cr.reason, cr.status,
         c.year_level, c.section, cr.reviewer_note, cr.reviewed_at, cr.created_at
  FROM attendance_correction_requests cr
  JOIN attendance a ON a.id=cr.attendance_id
  JOIN students st ON st.id=cr.student_id
  JOIN users u ON u.id=st.user_id
  JOIN attendance_sessions x ON x.id=a.session_id
  JOIN classes c ON c.id=x.class_id
  JOIN subjects sub ON sub.id=x.subject_id
`;

router.get('/student/correction-requests', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const filter = normalizeRequestFilter(req.query.status);
  if (filter.error) return res.status(400).json({ message: filter.error });
  const params = [req.user.id];
  let statusClause = '';
  if (filter.value) {
    statusClause = ' AND cr.status=?';
    params.push(filter.value);
  }
  const [rows] = await db.query(
    correctionSelect + `
      WHERE st.user_id=?${statusClause}
      ORDER BY cr.created_at DESC, cr.id DESC
      LIMIT 100
    `,
    params
  );
  res.json(rows.map(buildCorrectionRequestSummary));
}));

router.post('/student/correction-requests', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const parsed = normalizeCorrectionInput(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const { attendanceId, requestedStatus, reason } = parsed.value;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [records] = await conn.query(
      `SELECT a.id, a.status
       FROM attendance a
       JOIN students st ON st.id=a.student_id
       WHERE a.id=? AND st.user_id=?
       FOR UPDATE`,
      [attendanceId, req.user.id]
    );
    if (!records[0]) {
      await conn.rollback();
      return res.status(404).json({ message: 'Attendance record not found.' });
    }
    if (records[0].status !== 'ABSENT') {
      await conn.rollback();
      return res.status(409).json({ message: 'Only an absent record can be submitted for correction.' });
    }
    const [pending] = await conn.query(
      "SELECT id FROM attendance_correction_requests WHERE attendance_id=? AND status='PENDING' LIMIT 1",
      [attendanceId]
    );
    if (pending.length) {
      await conn.rollback();
      return res.status(409).json({ message: 'A correction request is already pending for this record.' });
    }
    const [inserted] = await conn.query(
      `INSERT INTO attendance_correction_requests
       (attendance_id, student_id, requested_status, reason)
       SELECT a.id, a.student_id, ?, ?
       FROM attendance a
       JOIN students st ON st.id=a.student_id
       WHERE a.id=? AND st.user_id=?`,
      [requestedStatus, reason, attendanceId, req.user.id]
    );
    await conn.commit();
    res.status(201).json({
      id: inserted.insertId,
      attendanceId,
      requestedStatus,
      status: 'PENDING',
      message: 'Correction request submitted for faculty review.'
    });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}));

router.get('/faculty/correction-requests', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const filter = normalizeRequestFilter(req.query.status);
  if (filter.error) return res.status(400).json({ message: filter.error });
  const params = [req.user.id];
  let statusClause = '';
  if (filter.value) {
    statusClause = ' AND cr.status=?';
    params.push(filter.value);
  }
  const [rows] = await db.query(
    correctionSelect + `
      JOIN attendance_sessions owned ON owned.id=a.session_id
      JOIN faculty f ON f.id=owned.faculty_id
      WHERE f.user_id=?${statusClause}
      ORDER BY CASE cr.status WHEN 'PENDING' THEN 0 ELSE 1 END,
               cr.created_at DESC, cr.id DESC
      LIMIT 200
    `,
    params
  );
  res.json(rows.map(buildCorrectionRequestSummary));
}));

router.patch('/faculty/correction-requests/:id', auth, allow('FACULTY'), asyncHandler(async (req, res) => {
  const requestId = Number(req.params.id);
  if (!Number.isSafeInteger(requestId) || requestId <= 0) {
    return res.status(400).json({ message: 'Choose a valid correction request.' });
  }
  const parsed = normalizeReviewInput(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const { decision, reviewerNote } = parsed.value;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [requests] = await conn.query(
      `SELECT cr.id, cr.attendance_id, cr.requested_status, cr.status,
              a.status current_status, f.id faculty_id
       FROM attendance_correction_requests cr
       JOIN attendance a ON a.id=cr.attendance_id
       JOIN attendance_sessions x ON x.id=a.session_id
       JOIN faculty f ON f.id=x.faculty_id
       WHERE cr.id=? AND f.user_id=?
       FOR UPDATE`,
      [requestId, req.user.id]
    );
    const request = requests[0];
    if (!request) {
      await conn.rollback();
      return res.status(404).json({ message: 'Correction request not found for your sessions.' });
    }
    if (request.status !== 'PENDING') {
      await conn.rollback();
      return res.status(409).json({ message: 'This correction request has already been reviewed.' });
    }
    if (decision === 'APPROVED') {
      if (request.current_status !== 'ABSENT') {
        await conn.rollback();
        return res.status(409).json({ message: 'The original attendance record is no longer absent.' });
      }
      await conn.query(
        'UPDATE attendance SET status=?, marked_by=? WHERE id=? AND status=?',
        [request.requested_status, request.faculty_id, request.attendance_id, 'ABSENT']
      );
    }
    await conn.query(
      `UPDATE attendance_correction_requests
       SET status=?, reviewed_by=?, reviewer_note=?, reviewed_at=CURRENT_TIMESTAMP
       WHERE id=? AND status='PENDING'`,
      [decision, req.user.id, reviewerNote, requestId]
    );
    await conn.commit();
    res.json({ id: requestId, status: decision, message: `Correction request ${decision.toLowerCase()}.` });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}));


const {
  normalizeLeaveApplication,
  normalizeLeaveReview,
  normalizeLeaveFilter,
  findOverlappingLeave,
  buildLeaveSummary,
  summarizeLeaveRequests,
  buildMonthlyLeaveCalendar,
  countWorkingDays
} = require('./leave-management');

const leaveSelect = `
  SELECT lr.id, lr.student_id, u.name student_name, st.roll_number,
         c.year_level, c.section, lr.leave_type, lr.start_date, lr.end_date,
         lr.working_days, lr.reason, lr.status, reviewer.name reviewer_name,
         lr.reviewer_note, lr.reviewed_at, lr.created_at, lr.updated_at
  FROM student_leave_requests lr
  JOIN students st ON st.id=lr.student_id
  JOIN users u ON u.id=st.user_id
  JOIN classes c ON c.id=st.class_id
  LEFT JOIN users reviewer ON reviewer.id=lr.reviewed_by
`;

function validateLeaveMonth(value) {
  return value === undefined || value === '' || /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

router.get('/student/leave-requests', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const filter = normalizeLeaveFilter(req.query.status);
  if (filter.error) return res.status(400).json({ message: filter.error });
  if (!validateLeaveMonth(req.query.month)) {
    return res.status(400).json({ message: 'Month must use YYYY-MM format.' });
  }
  const params = [req.user.id];
  let conditions = '';
  if (filter.value) {
    conditions += ' AND lr.status=?';
    params.push(filter.value);
  }
  if (req.query.month) {
    conditions += " AND DATE_FORMAT(lr.start_date,'%Y-%m')<=? AND DATE_FORMAT(lr.end_date,'%Y-%m')>=?";
    params.push(req.query.month, req.query.month);
  }
  const [rows] = await db.query(
    leaveSelect + ` WHERE st.user_id=?${conditions} ORDER BY lr.created_at DESC,lr.id DESC LIMIT 200`,
    params
  );
  res.json({ summary: summarizeLeaveRequests(rows), requests: rows.map(buildLeaveSummary) });
}));

router.post('/student/leave-requests', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const parsed = normalizeLeaveApplication(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const { startDate, endDate, leaveType, reason } = parsed.value;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [students] = await conn.query(
      'SELECT id FROM students WHERE user_id=? FOR UPDATE',
      [req.user.id]
    );
    if (!students[0]) {
      await conn.rollback();
      return res.status(404).json({ message: 'Student profile not found.' });
    }
    const [existing] = await conn.query(
      `SELECT id,status,start_date,end_date
       FROM student_leave_requests
       WHERE student_id=? AND status IN ('PENDING','APPROVED')
       FOR UPDATE`,
      [students[0].id]
    );
    const overlap = findOverlappingLeave(existing, startDate, endDate);
    if (overlap) {
      await conn.rollback();
      return res.status(409).json({
        message: 'This date range overlaps an existing pending or approved leave request.',
        conflictingRequestId: Number(overlap.id)
      });
    }
    const workingDays = countWorkingDays(startDate, endDate);
    const [created] = await conn.query(
      `INSERT INTO student_leave_requests
       (student_id,leave_type,start_date,end_date,working_days,reason)
       VALUES (?,?,?,?,?,?)`,
      [students[0].id, leaveType, startDate, endDate, workingDays, reason]
    );
    await conn.commit();
    res.status(201).json({
      id: created.insertId,
      leaveType,
      startDate,
      endDate,
      workingDays,
      status: 'PENDING',
      message: 'Leave request submitted for review.'
    });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}));

router.delete('/student/leave-requests/:id', auth, allow('STUDENT'), asyncHandler(async (req, res) => {
  const requestId = Number(req.params.id);
  if (!Number.isSafeInteger(requestId) || requestId <= 0) {
    return res.status(400).json({ message: 'Choose a valid leave request.' });
  }
  const [result] = await db.query(
    `UPDATE student_leave_requests lr
     JOIN students st ON st.id=lr.student_id
     SET lr.status='CANCELLED'
     WHERE lr.id=? AND st.user_id=? AND lr.status='PENDING'`,
    [requestId, req.user.id]
  );
  if (!result.affectedRows) {
    return res.status(404).json({ message: 'Pending leave request not found.' });
  }
  res.json({ id: requestId, status: 'CANCELLED', message: 'Leave request cancelled.' });
}));

router.get('/staff/leave-requests', auth, allow('FACULTY','ADMIN'), asyncHandler(async (req, res) => {
  const filter = normalizeLeaveFilter(req.query.status);
  if (filter.error) return res.status(400).json({ message: filter.error });
  if (!validateLeaveMonth(req.query.month)) {
    return res.status(400).json({ message: 'Month must use YYYY-MM format.' });
  }
  const params = [];
  let conditions = ' WHERE 1=1';
  if (filter.value) {
    conditions += ' AND lr.status=?';
    params.push(filter.value);
  }
  if (req.query.month) {
    conditions += " AND lr.start_date<=LAST_DAY(CONCAT(?,'-01')) AND lr.end_date>=CONCAT(?,'-01')";
    params.push(req.query.month, req.query.month);
  }
  if (req.query.search) {
    const search = String(req.query.search).trim().slice(0, 80);
    if (search) {
      conditions += ' AND (u.name LIKE ? OR st.roll_number LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
  }
  if (req.user.role === 'FACULTY') {
    conditions += ` AND EXISTS (
      SELECT 1 FROM faculty f
      JOIN faculty_assignments fa ON fa.faculty_id=f.id
      WHERE f.user_id=? AND fa.class_id=st.class_id
    )`;
    params.push(req.user.id);
  }
  const [rows] = await db.query(
    leaveSelect + conditions + `
      ORDER BY CASE lr.status WHEN 'PENDING' THEN 0 ELSE 1 END,
               lr.start_date ASC,lr.created_at DESC
      LIMIT 300
    `,
    params
  );
  res.json({ summary: summarizeLeaveRequests(rows), requests: rows.map(buildLeaveSummary) });
}));

router.patch('/staff/leave-requests/:id', auth, allow('FACULTY','ADMIN'), asyncHandler(async (req, res) => {
  const requestId = Number(req.params.id);
  if (!Number.isSafeInteger(requestId) || requestId <= 0) {
    return res.status(400).json({ message: 'Choose a valid leave request.' });
  }
  const parsed = normalizeLeaveReview(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const { decision, reviewerNote } = parsed.value;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let scope = '';
    const params = [requestId];
    if (req.user.role === 'FACULTY') {
      scope = ` AND EXISTS (
        SELECT 1 FROM faculty f
        JOIN faculty_assignments fa ON fa.faculty_id=f.id
        JOIN students st ON st.class_id=fa.class_id
        WHERE f.user_id=? AND st.id=lr.student_id
      )`;
      params.push(req.user.id);
    }
    const [requests] = await conn.query(
      `SELECT lr.id,lr.status
       FROM student_leave_requests lr
       WHERE lr.id=?${scope}
       FOR UPDATE`,
      params
    );
    if (!requests[0]) {
      await conn.rollback();
      return res.status(404).json({ message: 'Leave request not found in your review scope.' });
    }
    if (requests[0].status !== 'PENDING') {
      await conn.rollback();
      return res.status(409).json({ message: 'This leave request has already been reviewed or cancelled.' });
    }
    await conn.query(
      `UPDATE student_leave_requests
       SET status=?,reviewed_by=?,reviewer_note=?,reviewed_at=CURRENT_TIMESTAMP
       WHERE id=? AND status='PENDING'`,
      [decision, req.user.id, reviewerNote, requestId]
    );
    await conn.commit();
    res.json({ id: requestId, status: decision, message: `Leave request ${decision.toLowerCase()}.` });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}));

router.get('/staff/leave-calendar', auth, allow('FACULTY','ADMIN'), asyncHandler(async (req, res) => {
  const month = req.query.month;
  if (!validateLeaveMonth(month) || !month) {
    return res.status(400).json({ message: 'Provide a valid month in YYYY-MM format.' });
  }
  const params = [month, month];
  let scope = '';
  if (req.user.role === 'FACULTY') {
    scope = ` AND EXISTS (
      SELECT 1 FROM faculty f
      JOIN faculty_assignments fa ON fa.faculty_id=f.id
      WHERE f.user_id=? AND fa.class_id=st.class_id
    )`;
    params.push(req.user.id);
  }
  const [rows] = await db.query(
    leaveSelect + `
      WHERE lr.status='APPROVED'
        AND lr.start_date<=LAST_DAY(CONCAT(?,'-01'))
        AND lr.end_date>=CONCAT(?,'-01')${scope}
      ORDER BY lr.start_date,u.name
      LIMIT 500
    `,
    params
  );
  res.json({ month, entries: buildMonthlyLeaveCalendar(rows, month) });
}));



const {
  normalizeIntervention,
  normalizeProgress,
  normalizePlanStatus,
  summarizePlan,
  summarizeRiskRows,
  summarizeInterventionMetrics
} = require('./attendance-interventions');

const interventionSelect = `
 SELECT ip.id,ip.student_id,student_user.name student_name,st.roll_number,
        c.year_level,c.section,ip.subject_id,sub.name subject_name,
        ip.created_by,creator.name created_by_name,ip.title,ip.reason,
        ip.target_percentage,ip.due_date,ip.action_items,ip.status,
        ip.faculty_note,ip.created_at,ip.updated_at
 FROM attendance_intervention_plans ip
 JOIN students st ON st.id=ip.student_id
 JOIN users student_user ON student_user.id=st.user_id
 JOIN classes c ON c.id=st.class_id
 LEFT JOIN subjects sub ON sub.id=ip.subject_id
 JOIN users creator ON creator.id=ip.created_by
`;

function interventionAccess(user, studentAlias = 'st') {
 if (user.role === 'STUDENT') return {sql:` AND ${studentAlias}.user_id=?`,params:[user.id]};
 if (user.role === 'FACULTY') return {
   sql:` AND EXISTS (
     SELECT 1 FROM faculty f JOIN faculty_assignments fa ON fa.faculty_id=f.id
     WHERE f.user_id=? AND fa.class_id=${studentAlias}.class_id
   )`,
   params:[user.id]
 };
 return {sql:'',params:[]};
}

function parseStoredActionItems(value) {
 if (Array.isArray(value)) return value;
 if (typeof value !== 'string') return [];
 try { const parsed=JSON.parse(value); return Array.isArray(parsed)?parsed:[]; }
 catch { return []; }
}

router.get('/interventions/at-risk',auth,allow('FACULTY','ADMIN'),asyncHandler(async(req,res)=>{
 const threshold=75;
 const access=interventionAccess(req.user);
 const [rows]=await db.query(`
  SELECT st.id student_id,u.name student_name,st.roll_number,c.year_level,c.section,
         sub.id subject_id,sub.name subject_name,COUNT(a.id) conducted,
         SUM(a.status='PRESENT') present,SUM(a.status='ABSENT') absent,
         SUM(a.status='LATE') late,
         SUM(a.status='ABSENT' AND x.session_date>=DATE_SUB(CURDATE(),INTERVAL 14 DAY)) recent_absences
  FROM students st JOIN users u ON u.id=st.user_id
  JOIN classes c ON c.id=st.class_id
  JOIN attendance a ON a.student_id=st.id
  JOIN attendance_sessions x ON x.id=a.session_id
  JOIN subjects sub ON sub.id=x.subject_id
  WHERE x.session_date<=CURDATE()${access.sql}
  GROUP BY st.id,u.name,st.roll_number,c.year_level,c.section,sub.id,sub.name
  HAVING (100*SUM(a.status='PRESENT')/NULLIF(COUNT(a.id),0)) < ?
  ORDER BY (100*SUM(a.status='PRESENT')/NULLIF(COUNT(a.id),0)) ASC
  LIMIT 500
 `,[...access.params,threshold]);
 const students=summarizeRiskRows(rows);
 res.json({threshold,total:students.length,students});
}));

router.get('/interventions',auth,allow('STUDENT','FACULTY','ADMIN'),asyncHandler(async(req,res)=>{
 const status=req.query.status?String(req.query.status).trim().toUpperCase():'';
 const allowed=['ACTIVE','COMPLETED','CANCELLED'];
 if(status&&!allowed.includes(status)) return res.status(400).json({message:'Status must be ACTIVE, COMPLETED or CANCELLED.'});
 const access=interventionAccess(req.user);
 const params=status?[status,...access.params]:access.params;
 const where=status?' WHERE ip.status=?':' WHERE 1=1';
 const [rows]=await db.query(interventionSelect+where+access.sql+' ORDER BY ip.due_date ASC,ip.created_at DESC LIMIT 300',params);
 const plans=rows.map(row=>({...summarizePlan(row),createdByName:row.created_by_name}));
 res.json({summary:summarizeInterventionMetrics(rows),plans});
}));

router.post('/interventions',auth,allow('FACULTY','ADMIN'),asyncHandler(async(req,res)=>{
 const parsed=normalizeIntervention(req.body);
 if(parsed.error) return res.status(400).json({message:parsed.error});
 const plan=parsed.value;
 const conn=await db.getConnection();
 try{
  await conn.beginTransaction();
  const [students]=await conn.query('SELECT id,class_id,department_id FROM students WHERE id=? FOR UPDATE',[plan.studentId]);
  if(!students[0]){await conn.rollback();return res.status(404).json({message:'Student not found.'});}
  if(req.user.role==='FACULTY'){
   const [assignments]=await conn.query(
    `SELECT fa.id FROM faculty f JOIN faculty_assignments fa ON fa.faculty_id=f.id
     WHERE f.user_id=? AND fa.class_id=? AND (? IS NULL OR fa.subject_id=?) LIMIT 1`,
    [req.user.id,students[0].class_id,plan.subjectId,plan.subjectId]
   );
   if(!assignments[0]){await conn.rollback();return res.status(403).json({message:'You can only create plans for students in your assigned classes and subjects.'});}
  }
  if(plan.subjectId!==null){
   const [subjects]=await conn.query('SELECT id,department_id FROM subjects WHERE id=?',[plan.subjectId]);
   if(!subjects[0]||Number(subjects[0].department_id)!==Number(students[0].department_id)){
    await conn.rollback();return res.status(400).json({message:'The selected subject does not belong to the student department.'});
   }
  }
  const [existing]=await conn.query(
   "SELECT id FROM attendance_intervention_plans WHERE student_id=? AND (subject_id <=> ?) AND status='ACTIVE' FOR UPDATE",
   [plan.studentId,plan.subjectId]
  );
  if(existing[0]){await conn.rollback();return res.status(409).json({message:'An active intervention already exists for this student and subject.'});}
  const [created]=await conn.query(
   `INSERT INTO attendance_intervention_plans
    (student_id,subject_id,created_by,title,reason,target_percentage,due_date,action_items)
    VALUES (?,?,?,?,?,?,?,?)`,
   [plan.studentId,plan.subjectId,req.user.id,plan.title,plan.reason,plan.targetPercentage,plan.dueDate,JSON.stringify(plan.actionItems)]
  );
  await conn.commit();
  res.status(201).json({id:created.insertId,status:'ACTIVE',message:'Attendance recovery plan created.'});
 }catch(error){await conn.rollback();throw error;}finally{conn.release();}
}));


router.patch('/interventions/:id/progress',auth,allow('STUDENT','FACULTY','ADMIN'),asyncHandler(async(req,res)=>{
 const id=Number(req.params.id);
 if(!Number.isSafeInteger(id)||id<=0) return res.status(400).json({message:'Choose a valid intervention plan.'});
 const access=interventionAccess(req.user);
 const conn=await db.getConnection();
 try{
  await conn.beginTransaction();
  const [rows]=await conn.query(
   `SELECT ip.id,ip.status,ip.action_items FROM attendance_intervention_plans ip
    JOIN students st ON st.id=ip.student_id
    WHERE ip.id=?${access.sql} FOR UPDATE`,
   [id,...access.params]
  );
  if(!rows[0]){await conn.rollback();return res.status(404).json({message:'Intervention plan not found in your access scope.'});}
  if(rows[0].status!=='ACTIVE'){await conn.rollback();return res.status(409).json({message:'Only active plans can be updated.'});}
  const current=parseStoredActionItems(rows[0].action_items);
  const parsed=normalizeProgress(req.body,current);
  if(parsed.error){await conn.rollback();return res.status(400).json({message:parsed.error});}
  await conn.query(
   "UPDATE attendance_intervention_plans SET action_items=? WHERE id=? AND status='ACTIVE'",
   [JSON.stringify(parsed.value.actionItems),id]
  );
  await conn.commit();
  res.json({id,progressPercentage:parsed.value.progressPercentage,completedCount:parsed.value.completedCount,totalCount:parsed.value.totalCount,message:'Progress saved.'});
 }catch(error){await conn.rollback();throw error;}finally{conn.release();}
}));

router.patch('/interventions/:id/status',auth,allow('FACULTY','ADMIN'),asyncHandler(async(req,res)=>{
 const id=Number(req.params.id);
 if(!Number.isSafeInteger(id)||id<=0) return res.status(400).json({message:'Choose a valid intervention plan.'});
 const parsed=normalizePlanStatus(req.body);
 if(parsed.error) return res.status(400).json({message:parsed.error});
 const access=interventionAccess(req.user);
 const [result]=await db.query(
  `UPDATE attendance_intervention_plans ip JOIN students st ON st.id=ip.student_id
   SET ip.status=?,ip.faculty_note=? WHERE ip.id=? AND ip.status='ACTIVE'${access.sql}`,
  [parsed.value.status,parsed.value.facultyNote,id,...access.params]
 );
 if(!result.affectedRows) return res.status(404).json({message:'Active plan not found in your access scope.'});
 res.json({id,status:parsed.value.status,message:'Intervention status updated.'});
}));

router.use(require('./routes-extended'));
router.use(require('./routes-campus'));
router.use(require('./routes-management'));

module.exports = router;
