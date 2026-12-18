
import { Router } from 'express';

import { asyncHandler } from '../utils/asyncHandler.js';

import {
  authRateLimiter,
} from '../middleware/rateLimit.middleware.js';

import {
  requireAuth,
} from '../middleware/auth.middleware.js';

import {
  login,
  logout,
  me,
  register,
  googleLogin,

  // Mobile authentication controllers
  authorizeMobileController,
  exchangeMobileController,
  restoreMobileController,
  consumeMobileController,
  logoutMobileController,
} from '../controllers/auth.controller.js';

import {
  forgotPassword,
  resetPasswordController,
} from '../controllers/passwordReset.controller.js';

const router = Router();

// ==========================================
// EXISTING AUTHENTICATION ROUTES
// ==========================================

// Google login
router.post(
  '/google',
  authRateLimiter,
  asyncHandler(googleLogin)
);

// Register student or teacher
router.post(
  '/register',
  authRateLimiter,
  asyncHandler(register)
);

// Login existing user
router.post(
  '/login',
  authRateLimiter,
  asyncHandler(login)
);

// Logout and clear authentication cookie
router.post(
  '/logout',
  asyncHandler(logout)
);

// Get authenticated user
router.get(
  '/me',
  requireAuth,
  asyncHandler(me)
);

// ==========================================
// PASSWORD RESET ROUTES
// ==========================================

router.post(
  '/forgot-password',
  authRateLimiter,
  asyncHandler(forgotPassword)
);

router.post(
  '/reset-password',
  authRateLimiter,
  asyncHandler(resetPasswordController)
);

// ==========================================
// MOBILE AUTHENTICATION ROUTES
// ==========================================

// Generate one-time authorization code
router.post(
  '/mobile/authorize',
  authRateLimiter,
  requireAuth,
  asyncHandler(authorizeMobileController)
);

// Exchange authorization code for refresh token
router.post(
  '/mobile/exchange',
  authRateLimiter,
  asyncHandler(exchangeMobileController)
);

// Restore saved mobile session
router.post(
  '/mobile/session',
  authRateLimiter,
  asyncHandler(restoreMobileController)
);

// Restore WebView authentication cookie
router.post(
  '/mobile/consume',
  authRateLimiter,
  asyncHandler(consumeMobileController)
);

// Revoke mobile refresh token
router.post(
  '/mobile/logout',
  authRateLimiter,
  asyncHandler(logoutMobileController)
);

export default router;
