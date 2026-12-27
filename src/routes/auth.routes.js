import { Router } from 'express';
import { signup, login } from '../controllers/auth.controller.js';
import {
  sendEmailVerificationOtp,
  verifyEmailVerificationOtp,
} from '../controllers/emailVerification.controller.js';
import {
  requestPasswordReset,
  resetPassword,
  verifyPasswordResetOtp,
} from '../controllers/passwordReset.controller.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { validateLogin, validateSignup } from '../validators/auth.validator.js';
import {
  validateSendEmailVerificationOtp,
  validateVerifyEmailOtp,
} from '../validators/emailVerification.validator.js';
import {
  validateForgotPassword,
  validateResetPassword,
  validateVerifyResetOtp,
} from '../validators/passwordReset.validator.js';

const router = Router();

router.post(
  '/send-email-verification-otp',
  validateSendEmailVerificationOtp,
  validateRequest,
  sendEmailVerificationOtp,
);
router.post(
  '/verify-email-otp',
  validateVerifyEmailOtp,
  validateRequest,
  verifyEmailVerificationOtp,
);
router.post('/signup', validateSignup, validateRequest, signup);
router.post('/login', validateLogin, validateRequest, login);
router.post(
  '/forgot-password',
  validateForgotPassword,
  validateRequest,
  requestPasswordReset,
);
router.post(
  '/verify-reset-otp',
  validateVerifyResetOtp,
  validateRequest,
  verifyPasswordResetOtp,
);
router.post(
  '/reset-password',
  validateResetPassword,
  validateRequest,
  resetPassword,
);

export default router;
