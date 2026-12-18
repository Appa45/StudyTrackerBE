
import mongoose from 'mongoose';

import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { verifyAuthToken } from '../utils/jwt.js';

const COOKIE_NAME = 'studytrack_token';

const ALLOWED_ROLES = [
  'student',
  'teacher',
  'admin',
];

// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required.',
    });
  }

  let payload;

  // ==========================================
  // VERIFY JWT ACCESS TOKEN
  // ==========================================

  try {
    payload = verifyAuthToken(token);

    if (
      !payload?.userId ||
      !mongoose.isValidObjectId(payload.userId)
    ) {
      return res.status(401).json({
        success: false,
        error: 'Invalid session.',
      });
    }

    // Validate mobile session ID when available
    if (
      payload.sessionId !== undefined &&
      !mongoose.isValidObjectId(payload.sessionId)
    ) {
      return res.status(401).json({
        success: false,
        error: 'Invalid mobile session.',
      });
    }

  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired session.',
    });
  }

  try {

    // ==========================================
    // RETRIEVE AUTHENTICATED USER
    // ==========================================

    const user = await User.findById(
      payload.userId
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User account no longer exists.',
      });
    }

    // ==========================================
    // VALIDATE USER ROLE
    // ==========================================

    if (!ALLOWED_ROLES.includes(user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Invalid user role.',
      });
    }

    // ==========================================
    // VALIDATE MOBILE REFRESH SESSION
    // ==========================================

    let mobileSession = null;

    if (payload.sessionId) {
      mobileSession = await RefreshToken.findOne({
        _id: payload.sessionId,

        user: user._id,

        revokedAt: null,

        expiresAt: {
          $gt: new Date(),
        },
      }).select('_id user expiresAt');

      if (!mobileSession) {
        return res.status(401).json({
          success: false,
          error:
            'Mobile session expired or revoked.',
          code: 'MOBILE_SESSION_INVALID',
        });
      }
    }

    // ==========================================
    // ATTACH AUTHENTICATED USER
    // ==========================================

    req.user = user;

    req.userId = user._id;

    req.userRole = user.role;

    req.sessionId = mobileSession
      ? mobileSession._id
      : null;

    req.isMobileSession = Boolean(
      mobileSession
    );

    req.authPayload = payload;

    return next();

  } catch (error) {
    return next(error);
  }
}

// ==========================================
// ROLE-BASED AUTHORIZATION
// ==========================================

export function requireRole(...allowedRoles) {
  return (req, res, next) => {

    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error:
          'You do not have permission to access this resource.',
      });
    }

    return next();
  };
}

// ==========================================
// TEACHER AUTHORIZATION
// ==========================================

export const requireTeacher =
  requireRole('teacher');

// ==========================================
// STUDENT AUTHORIZATION
// ==========================================

export const requireStudent =
  requireRole('student');

// ==========================================
// ADMIN AUTHORIZATION
// ==========================================

export const requireAdmin =
  requireRole('admin');

// ==========================================
// TEACHER AND STUDENT AUTHORIZATION
// ==========================================

export const requireTeacherOrStudent =
  requireRole(
    'teacher',
    'student'
  );
