
      /*
    MIT License
    
    Copyright (c) 2025 Christian I. Cabrera || XianFire Framework
    Mindoro State University - Philippines

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
    */
    
import bcrypt from "bcrypt";
import { User, sequelize } from "../models/userModel.js";
import { StudentSubject, AdminSubject } from "../models/subjectModel.js";
import { Op, fn, col, where as seqWhere } from "sequelize";
import { StudentId } from "../models/studentIdModel.js";
import { AdminId } from "../models/adminIdModel.js";
// Sync models when controller is loaded (development convenience).
// In production, prefer explicit migrations instead of syncing at runtime.
try {
  await sequelize.sync();
  console.log('✅ Sequelize models synced (authController)');
} catch (syncErr) {
  console.error('Sequelize sync error (authController):', syncErr);
}

// Ensure Subject table exists (sync already called above); export if needed

export const loginPage = (req, res) => res.render("login", { title: "Login" });
export const registerPage = (req, res) => res.render("register", { title: "Register" });
export const forgotPasswordPage = (req, res) => res.render("forgotpassword", { title: "Forgot Password" });
export const dashboardPage = (req, res) => {
  if (!req.session.userId) return res.redirect("/login");
  if (req.session.role && req.session.role !== 'admin') return res.redirect('/student');
  res.render("dashboard", { title: "Dashboard" });
};

export const studentPage = async (req, res) => {
  if (!req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');

  // For admins/instructors (any role that's not 'student'): load all students and render the management page.
  if (user.role && user.role.toLowerCase() !== 'student') {
  // case-insensitive match on role so 'Student', 'student', etc. are included
  const studentsRaw = await User.findAll({ where: seqWhere(fn('lower', col('role')), 'student'), order: [['name', 'ASC']] });
      const students = studentsRaw.map(s => {
        const updated = s.updatedAt ? new Date(s.updatedAt) : null;
        let lastSeen = '-';
        if (updated) {
          const diffDays = Math.floor((Date.now() - updated.getTime()) / (1000 * 60 * 60 * 24));
          lastSeen = diffDays <= 0 ? 'today' : `${diffDays} days ago`;
        }
        return {
          id: s.id,
          name: s.name,
          studentId: s.studentId || '-',
          course: s.course || '-',
          year: s.year || '-',
          section: s.section || '-',
          email: s.email || '-',
          lastSeen
        };
      });
  return res.render('student', { title: 'Student Management', students, isAdmin: true });
    }

    // For regular students: render the same student management view but only show their own profile as a single card
    const studentProfile = {
      id: user.id,
      name: user.name,
      studentId: user.studentId || '-',
      course: user.course || '-',
      year: user.year || '-',
      section: user.section || '-',
      email: user.email || '-',
      lastSeen: '-' // could be computed similarly if desired
    };
  return res.render('student', { title: 'Student Dashboard', students: [studentProfile], isAdmin: false });
  } catch (err) {
    console.error('studentPage error:', err);
    return res.redirect('/login');
  }
};

export const homeRedirect = async (req, res) => {
  try {
    if (!req.session || !req.session.userId) return res.redirect('/login');
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');
    if (user.role === 'admin') return res.redirect('/dashboard');
    return res.redirect('/student');
  } catch (err) {
    console.error('homeRedirect error', err);
    return res.redirect('/login');
  }
};

export const loginUser = async (req, res) => {
  const { identifier, password } = req.body;
  try {
    // Try to find by email, studentId, or username
    const where = {
      [Op.or]: [
        { email: identifier },
        { studentId: identifier },
        { username: identifier }
      ]
    };
    const user = await User.findOne({ where });
    if (!user) {
      req.flash('error_msg', 'User not found');
      return res.redirect('/login');
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      req.flash('error_msg', 'Incorrect password');
      return res.redirect('/login');
    }
  // store user id and role in session
  req.session.userId = user.id;
  // Determine role: prefer explicit user.role, but allow adminPin/username to force admin
  const explicitRole = (user.role || 'student').toString().toLowerCase();
  const isAdmin = explicitRole === 'admin' || !!user.adminPin || (user.username && /^admin/i.test(user.username));
  const role = isAdmin ? 'admin' : explicitRole;
  req.session.role = role;
  // ensure session is saved before redirecting (avoids lost session on immediate redirect)
  return req.session.save((saveErr) => {
    if (saveErr) {
      console.error('Session save error on login:', saveErr);
      req.flash('error_msg', 'Login failed');
      return res.redirect('/login');
    }
    // debug: log whether Set-Cookie header was emitted for the session
    try {
      console.log('LOGIN: sessionID:', req.sessionID, 'role:', role, 'Set-Cookie header:', res.getHeader && res.getHeader('Set-Cookie'));
    } catch (e) {
      console.error('LOGIN: error reading Set-Cookie header', e);
    }
    if (role === 'student') return res.redirect('/student-dashboard');
    return res.redirect('/dashboard');
  });
  } catch (err) {
    console.error('Login error:', err);
    req.flash('error_msg', 'Login failed');
    return res.redirect('/login');
  }
};

export const studentDashboardPage = async (req, res) => {
  if (!req.session || !req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');
    // Only allow students to see this page by default; admins/instructors should use /dashboard
    const role = (user.role || 'student').toString().toLowerCase();
    if (role !== 'student') return res.redirect('/dashboard');

    const studentProfile = {
      id: user.id,
      name: user.name,
      studentId: user.studentId || '-',
      course: user.course || '-',
      year: user.year || '-',
      section: user.section || '-',
      email: user.email || '-'
    };

    // TODO: fetch real metrics for the student and pass them here
    return res.render('student_dashboard', { title: 'Student Dashboard', student: studentProfile });
  } catch (err) {
    console.error('studentDashboardPage error:', err);
    return res.redirect('/login');
  }
};

export const checkinoutStudentPage = async (req, res) => {
  if (!req.session || !req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');
    // Only students should reach this page; admins redirected to dashboard
    const role = (user.role || 'student').toString().toLowerCase();
    if (role !== 'student') return res.redirect('/dashboard');

    const currentUser = {
      name: user.name,
      studentId: user.studentId || '-',
      course: user.course || '-',
      year: user.year || '-'
    };

    // Placeholder data: location, schedule, recent activity
    const location = { name: 'Bongabong Campus', building: 'IT Building' };
    const todaySchedule = [
      { subject: 'Database Management', time: '9:30 PM - 10:00 PM', room: '116', code: 'CS 201' }
    ];
    const recentActivity = [
      { subject: 'Database Management', time: '8:39 PM', details: 'Not checked out', status: 'Absent' },
      { subject: 'Software Engineering', time: '4:11 PM', details: 'Not checked out', status: 'Late' },
      { subject: currentUser.studentId, time: '4:49 PM', details: 'Not checked out', status: 'On Time' }
    ];

    const canCheckIn = true;
    const canCheckOut = false;

    return res.render('checkinout_student', { title: 'Check In/Out', currentUser, location, todaySchedule, recentActivity, canCheckIn, canCheckOut, currentStatusLabel: 'Not Checked In' });
  } catch (err) {
    console.error('checkinoutStudentPage error:', err);
    return res.redirect('/login');
  }
};

export const checkinoutEntry = async (req, res) => {
  if (!req.session || !req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');
    const role = (user.role || 'student').toString().toLowerCase();
    if (role === 'student') return res.redirect('/checkinout-student');
    // for admins/instructors, render the admin checkinout page (reuse existing checkinout view if present)
    return res.render('checkinout', { title: 'Check In/Out (Admin)' });
  } catch (err) {
    console.error('checkinoutEntry error:', err);
    return res.redirect('/login');
  }
};

export const calendarPage = async (req, res) => {
  if (!req.session || !req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');
    // placeholder calendar data: 31 days
    const days = Array.from({ length: 31 }, (_, i) => ({ day: i + 1, summary: (i % 7 === 0) ? '1 log' : '--', active: (i % 11 === 0) }));
    const calendar = { days };
    return res.render('calendar', { title: 'Calendar', calendar });
  } catch (err) {
    console.error('calendarPage error:', err);
    return res.redirect('/login');
  }
};

export const studentSubjectsPage = async (req, res) => {
  // debug: log session and cookie header to diagnose unexpected redirects
  try { console.log('studentSubjectsPage hit - sessionId:', req.sessionID, 'hasSession:', !!req.session, 'userId:', req.session?.userId, 'cookieHeader:', req.headers && req.headers.cookie); } catch(e){}
  try {
    // if user is logged in, load their subjects
    if (req.session && req.session.userId) {
      const user = await User.findByPk(req.session.userId);
      if (!user) return res.redirect('/login');
  const subjectsRaw = await StudentSubject.findAll({ where: { userId: user.id }, order: [['day', 'ASC']] });
      // if user has no subjects, seed a few sample subjects for demonstration
      if (!subjectsRaw || subjectsRaw.length === 0) {
        const samples = [
          { name: 'Application Development and Emerging Technologies', code: 'ITC 311', day: 'Monday', start_time: '10:00', end_time: '16:00', room: '116', instructor: 'Dr. Smith', userId: user.id },
          { name: 'Networking 2', code: 'ITP 311', day: 'Thursday', start_time: '13:30', end_time: '16:00', room: '205', instructor: 'Prof. Jane', userId: user.id },
          { name: 'IT Research Method', code: 'ITP 312', day: 'Tuesday', start_time: '13:30', end_time: '15:00', room: '204', instructor: 'Dr. Lopez', userId: user.id }
        ];
  await StudentSubject.bulkCreate(samples);
      }
  const subjectsFinal = await StudentSubject.findAll({ where: { userId: user.id }, order: [['day', 'ASC']] });
      const subjects = subjectsFinal.map(s => ({ id: s.id, name: s.name, code: s.code, day: s.day, time: `${s.start_time || ''} - ${s.end_time || ''}`, room: s.room }));
      return res.render('subjects_student', { title: 'Subjects', subjects, isAuthenticated: true });
    }

    // If not authenticated, render the page but with no subjects and a login prompt
    // Development helper: if ?showAll=1 is provided, render all subjects (for debugging)
    if (req.query && req.query.showAll === '1' && process.env.NODE_ENV !== 'production') {
  const all = await AdminSubject.findAll({ order: [['userId', 'ASC'], ['day', 'ASC']] });
      const subjects = all.map(s => ({ id: s.id, name: s.name, code: s.code, day: s.day, time: `${s.start_time || ''} - ${s.end_time || ''}`, room: s.room }));
      return res.render('subjects_student', { title: 'Subjects (all)', subjects, isAuthenticated: false, loginRequired: true, showingAll: true });
    }
    // If not authenticated, render demo/sample subjects in development so UI isn't empty.
    if (process.env.NODE_ENV !== 'production') {
      const demoSubjects = [
        { id: 'dbg-1', name: 'Data Structures & Algorithms', code: 'CS 201', day: 'Sunday', time: '08:00 - 10:00', room: 'Room 301' },
        { id: 'dbg-2', name: 'Database Management Systems', code: 'CS 202', day: 'Sunday', time: '10:15 - 12:15', room: 'Lab 204' },
        { id: 'dbg-3', name: 'Web Development', code: 'CS 203', day: 'Sunday', time: '13:00 - 15:00', room: 'Lab 305' }
      ];
      return res.render('subjects_student', { title: 'Subjects (demo)', subjects: demoSubjects, isAuthenticated: false, loginRequired: true, demo: true });
    }
    return res.render('subjects_student', { title: 'Subjects', subjects: [], isAuthenticated: false, loginRequired: true });
  } catch (err) {
    console.error('studentSubjectsPage error:', err);
    // Fall back to rendering an empty page with an error notice
    return res.render('subjects_student', { title: 'Subjects', subjects: [], isAuthenticated: !!(req.session && req.session.userId), loginRequired: !(req.session && req.session.userId), error: 'Could not load subjects' });
  }
};

export const subjectsAddOrUpdate = async (req, res) => {
  // Detailed debug logging to diagnose auth/session issues for AJAX requests
  try {
    console.log('SUBJECTS_ADD_OR_UPDATE REQ:', req.method, req.path, 'sessionID:', req.sessionID, 'hasSession:', !!req.session, 'sessionUserId:', req.session?.userId, 'cookieHeader:', req.headers && req.headers.cookie);
  } catch (e) {}
  if (!req.session || !req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');
  const { id, name, code, day, start_time, end_time, room } = req.body;
    console.log('subjectsAddOrUpdate called by userId:', req.session.userId, 'payload:', { id, name, code, day, start_time, end_time, room });
    if (id) {
      // update
  await StudentSubject.update({ name, code, day, start_time, end_time, room }, { where: { id, userId: user.id } });
  const updated = await StudentSubject.findOne({ where: { id, userId: user.id } });
      if (req.xhr || req.headers.accept?.includes('application/json') || req.get('X-Requested-With') === 'XMLHttpRequest') {
        return res.json({ success: true, subject: { id: updated.id, name: updated.name, code: updated.code, day: updated.day, time: `${updated.start_time || ''} - ${updated.end_time || ''}`, room: updated.room } });
      }
    } else {
      // create
  const created = await StudentSubject.create({ name, code, day, start_time, end_time, room, userId: user.id });
      if (req.xhr || req.headers.accept?.includes('application/json') || req.get('X-Requested-With') === 'XMLHttpRequest') {
        return res.json({ success: true, subject: { id: created.id, name: created.name, code: created.code, day: created.day, time: `${created.start_time || ''} - ${created.end_time || ''}`, room: created.room } });
      }
    }
    return res.redirect('/subjects');
  } catch (err) {
    console.error('subjectsAddOrUpdate error:', err);
    return res.redirect('/subjects');
  }
};

export const subjectsRemove = async (req, res) => {
  try {
    console.log('SUBJECTS_REMOVE REQ:', req.method, req.path, 'sessionID:', req.sessionID, 'hasSession:', !!req.session, 'sessionUserId:', req.session?.userId, 'cookieHeader:', req.headers && req.headers.cookie);
  } catch (e) {}
  if (!req.session || !req.session.userId) return res.redirect('/login');
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) return res.redirect('/login');
    const id = req.params.id || req.body.id;
    console.log('subjectsRemove called by userId:', req.session.userId, 'targetId:', id);
    if (id) {
  await StudentSubject.destroy({ where: { id, userId: user.id } });
    }
    if (req.xhr || req.headers.accept?.includes('application/json') || req.get('X-Requested-With') === 'XMLHttpRequest') {
      return res.json({ success: true, id });
    }
    return res.redirect('/subjects');
  } catch (err) {
    console.error('subjectsRemove error:', err);
    return res.redirect('/subjects');
  }
};

// Admin: render subjects management page (all subjects)
export const adminSubjectsPage = async (req, res) => {
  try {
    if (!req.session || req.session.role !== 'admin') return res.redirect('/login');
    // fetch all subjects and student list for assignment
  const subjectsRaw = await AdminSubject.findAll({ order: [['day', 'ASC']] });
    const userIds = [...new Set(subjectsRaw.map(s => s.userId).filter(Boolean))];
    const users = userIds.length ? await User.findAll({ where: { id: userIds } }) : [];
    const userMap = {};
    users.forEach(u => { userMap[u.id] = u.name || u.email || (`user-${u.id}`); });
    const subjects = subjectsRaw.map(s => ({ id: s.id, userId: s.userId, userName: userMap[s.userId] || 'Unknown', name: s.name, code: s.code, units: s.units, day: s.day, time: `${s.start_time || ''} - ${s.end_time || ''}`, start_time: s.start_time || '', end_time: s.end_time || '', room: s.room, instructor: s.instructor }));
    // also provide a list of all student users for the owner dropdown
    const allStudents = await User.findAll({ where: { role: 'student' }, order: [['name','ASC']] });
    const studentOptions = allStudents.map(u => ({ id: u.id, name: u.name || u.email || `user-${u.id}` }));
    return res.render('subjects_admin', { title: 'Subjects (Admin)', subjects, users: studentOptions, isAuthenticated: true });
  } catch (err) {
    console.error('adminSubjectsPage error:', err);
    return res.redirect('/dashboard');
  }
};

// Admin: add or update subject (can assign userId)
export const adminSubjectsAddOrUpdate = async (req, res) => {
  try {
    if (!req.session || req.session.role !== 'admin') return res.status(403).json({ success: false, error: 'not authorized' });
    const { id, userId, name, code, day, start_time, end_time, room, instructor, units } = req.body;
    if (id) {
  await AdminSubject.update({ userId: userId || null, name, code, day, start_time, end_time, room, instructor, units: units || null }, { where: { id } });
  const updated = await AdminSubject.findByPk(id);
      return res.json({ success: true, subject: { id: updated.id, userId: updated.userId, name: updated.name, code: updated.code, day: updated.day, time: `${updated.start_time || ''} - ${updated.end_time || ''}`, start_time: updated.start_time, end_time: updated.end_time, room: updated.room, instructor: updated.instructor, units: updated.units } });
    } else {
  const created = await AdminSubject.create({ userId: userId || null, name, code, day, start_time, end_time, room, instructor, units: units || null });
      return res.json({ success: true, subject: { id: created.id, userId: created.userId, name: created.name, code: created.code, day: created.day, time: `${created.start_time || ''} - ${created.end_time || ''}`, start_time: created.start_time, end_time: created.end_time, room: created.room, instructor: created.instructor, units: created.units } });
    }
  } catch (err) {
    console.error('adminSubjectsAddOrUpdate error:', err);
    return res.status(500).json({ success: false, error: 'failed' });
  }
};

// Admin: remove subject by id
export const adminSubjectsRemove = async (req, res) => {
  try {
    if (!req.session || req.session.role !== 'admin') return res.status(403).json({ success: false, error: 'not authorized' });
    const id = req.params.id || req.body.id;
    if (id) {
      await AdminSubject.destroy({ where: { id } });
    }
    return res.json({ success: true, id });
  } catch (err) {
    console.error('adminSubjectsRemove error:', err);
    return res.status(500).json({ success: false, error: 'failed' });
  }
};

// Debug: list subjects for current user
export const debugSubjectsForUser = async (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(404).send('Not found');
  try {
    if (!req.session || !req.session.userId) return res.json({ subjects: [], message: 'no session' });
    const subs = await Subject.findAll({ where: { userId: req.session.userId }, order: [['day', 'ASC']] });
    return res.json({ subjects: subs });
  } catch (err) {
    console.error('debugSubjectsForUser error', err);
    return res.status(500).json({ error: 'failed' });
  }
};

// Debug: list all subjects (admin/dev)
export const debugSubjectsAll = async (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(404).send('Not found');
  try {
    const subs = await Subject.findAll({ order: [['userId', 'ASC'], ['day', 'ASC']] });
    return res.json({ subjects: subs });
  } catch (err) {
    console.error('debugSubjectsAll error', err);
    return res.status(500).json({ error: 'failed' });
  }
};

export const registerUser = async (req, res) => {
  try {
    const { name, email, password, studentId, course, year, section } = req.body;
    console.log('RegisterStudent payload:', { name, email, studentId, course, year, section });
    // Validate that the studentId exists in the whitelist
    if (!studentId) {
      req.flash('error_msg', 'Student ID is required');
      return res.redirect('/register');
    }
    const allowed = await StudentId.findOne({ where: { studentId } });
    if (!allowed) {
      req.flash('error_msg', 'Student ID not recognized');
      return res.redirect('/register');
    }
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      req.flash('error_msg', 'Email already registered');
      return res.redirect('/register');
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      password: hashed,
      studentId,
      course,
      year,
      section,
      role: 'student'
    });
  // Registration successful: flash message and redirect to login
  req.flash('success_msg', 'Registration successful. Please log in.');
  res.redirect('/login');
  } catch (err) {
    console.error('Register error', err);
    req.flash('error_msg', 'Registration failed');
    res.redirect('/register');
  }
};

export const registerAdmin = async (req, res) => {
  try {
    const { name, email, username, password, role, adminPin, department } = req.body;
    console.log('RegisterAdmin payload:', { name, email, username, role, department, adminPin: adminPin ? '***' : null });
    // Validate admin selector (adminId) if provided via form field 'adminPin' or separate adminId
    // Here we assume admin supplies an 'adminPin' that should match an AdminId.adminId
    if (!adminPin) {
      req.flash('error_msg', 'Admin PIN is required');
      return res.redirect('/register');
    }
    const allowedAdmin = await AdminId.findOne({ where: { adminId: adminPin } });
    if (!allowedAdmin) {
      req.flash('error_msg', 'Admin PIN not recognized');
      return res.redirect('/register');
    }
    const existingEmail = await User.findOne({ where: { email } });
    const existingUser = username ? await User.findOne({ where: { username } }) : null;
    if (existingEmail) {
      req.flash('error_msg', 'Email already registered');
      return res.redirect('/register');
    }
    if (existingUser) {
      req.flash('error_msg', 'Username already taken');
      return res.redirect('/register');
    }
    const hashed = await bcrypt.hash(password, 10);
    // Hash adminPin if provided
    let adminPinHash = null;
    if (adminPin) {
      adminPinHash = await bcrypt.hash(adminPin, 10);
    }
    const user = await User.create({
      name,
      email,
      username,
      password: hashed,
      adminPin: adminPinHash,
      department: department || null,
      role: role || 'admin'
    });
  // Admin registration successful: flash and redirect to login
  req.flash('success_msg', 'Admin registration successful. Please log in.');
  res.redirect('/login');
  } catch (err) {
    console.error('Register admin error', err);
    req.flash('error_msg', 'Admin registration failed');
    res.redirect('/register');
  }
};

export const logoutUser = (req, res) => {
  try {
    console.log('LOGOUT: destroying sessionID:', req.sessionID);
  } catch (e) {}
  req.session.destroy(() => {
    res.redirect('/login');
  });
};

// Debug: return session information (development only)
export const debugSession = (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(404).send('Not found');
  try {
    return res.json({ sessionID: req.sessionID, session: req.session || null, cookies: req.headers.cookie || null });
  } catch (err) {
    console.error('debugSession error', err);
    return res.status(500).json({ error: 'debug error' });
  }
};

// Debug: render the subjects page without requiring authentication (development only)
export const debugSubjectsNoAuth = async (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(404).send('Not found');
  try {
    // sample subjects for testing UI
    const subjects = [
      { id: 1, name: 'Data Structures', code: 'CS 201', day: 'Monday', time: '09:00 - 10:30', room: '116' },
      { id: 2, name: 'Networking', code: 'ITP 211', day: 'Wednesday', time: '13:30 - 15:00', room: '205' },
      { id: 3, name: 'Research Methods', code: 'ITP 312', day: 'Friday', time: '10:00 - 12:00', room: '204' }
    ];
    return res.render('subjects_student', { title: 'Subjects (debug)', subjects });
  } catch (err) {
    console.error('debugSubjectsNoAuth error', err);
    return res.status(500).send('Debug error');
  }
};
