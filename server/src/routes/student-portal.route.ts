import express from 'express';
import { authLimiter } from '../middlewares/rateLimiter';
import {
  loginValidation,
  signupValidation,
} from '../middlewares/validations/userValidations';
import {
  student_login,
  student_signup,
  get_student_dashboard,
  update_student_term,
  get_student_transactions,
  get_student_attendance,
  get_student_gpoa,
  get_student_collections,
} from '../controllers/student-portal.controller';
import {
  create_payment_request,
  get_student_payment_requests,
} from '../controllers/payment-request.controller';
import { get_student_portal_enrollment } from '../controllers/enrollment.controller';
import { upload } from '../middlewares/upload';
import { auth } from '../middlewares/authentication/auth';
import { studentAuth } from '../middlewares/authentication/studentAuth';

const router = express.Router();

router.post('/signup', authLimiter, signupValidation, student_signup);
router.post('/login', authLimiter, loginValidation, student_login);
router.get('/dashboard', auth, studentAuth, get_student_dashboard);
router.put('/term', auth, studentAuth, update_student_term);

// Payment Requests
router.post(
  '/payment-request',
  auth,
  studentAuth,
  upload.single('receiptImage'),
  create_payment_request,
);
router.get(
  '/payment-request',
  auth,
  studentAuth,
  get_student_payment_requests,
);

// Transactions & Attendance
router.get('/transactions', auth, studentAuth, get_student_transactions);
router.get('/attendance', auth, studentAuth, get_student_attendance);

// GPOA Plans
router.get('/gpoa', auth, studentAuth, get_student_gpoa);

// Collections / Categories
router.get('/collections', auth, studentAuth, get_student_collections);

// Enrollment Eligibility
router.get('/enrollment', auth, studentAuth, get_student_portal_enrollment);

export default router;

