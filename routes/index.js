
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
    
import express from "express";
import { homePage } from "../controllers/homeController.js";
const router = express.Router();
// Root redirect - landing depends on login and role
// No public landing page — redirect root to login
router.get('/', (req, res) => res.redirect('/login'));

import { loginPage, registerPage, forgotPasswordPage, dashboardPage, loginUser, registerUser, logoutUser, registerAdmin, studentPage, studentDashboardPage, checkinoutStudentPage, checkinoutEntry, calendarPage, studentSubjectsPage, subjectsAddOrUpdate, subjectsRemove, adminSubjectsPage, adminSubjectsAddOrUpdate, adminSubjectsRemove } from "../controllers/authController.js";
import { join } from 'path';

router.get("/login", loginPage);
router.post("/login", loginUser);
// student-facing check in/out
router.get('/check-in-out', checkinoutEntry);
router.get('/checkinout-student', checkinoutStudentPage);
router.get('/calendar', calendarPage);
router.get('/subjects', studentSubjectsPage);
router.post('/subjects/add', subjectsAddOrUpdate);
router.post('/subjects/remove/:id', subjectsRemove);
// Admin subjects management
router.get('/admin/subjects', adminSubjectsPage);
router.post('/admin/subjects/add', adminSubjectsAddOrUpdate);
router.post('/admin/subjects/remove/:id', adminSubjectsRemove);
router.get('/history', (req, res) => res.render('history'));
router.get('/student-dashboard', studentDashboardPage);
// Debug routes (development only)
router.get('/debug/session', (req, res) => {
  // handler in controller
  return import('../controllers/authController.js').then(mod => mod.debugSession(req, res));
});
router.get('/subjects-debug', (req, res) => {
  return import('../controllers/authController.js').then(mod => mod.debugSubjectsNoAuth(req, res));
});
router.get('/debug/subjects', (req, res) => {
  return import('../controllers/authController.js').then(mod => mod.debugSubjectsForUser(req, res));
});
router.get('/debug/subjects-all', (req, res) => {
  return import('../controllers/authController.js').then(mod => mod.debugSubjectsAll(req, res));
});
router.get("/register", registerPage);
router.post("/register", registerUser);
router.post("/register-admin", registerAdmin);
router.get("/forgot-password", forgotPasswordPage);
router.get("/dashboard", dashboardPage);
router.get('/student', studentPage);
router.get("/logout", logoutUser);

export default router;
