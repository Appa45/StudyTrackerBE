
import mongoose from 'mongoose';

import { User } from '../models/User.js';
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

  // Verify JWT token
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

  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired session.',
    });
  }

  // Retrieve authenticated user
  try {
    const user = await User.findById(payload.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User account no longer exists.',
      });
    }

    // Validate user role
    if (!ALLOWED_ROLES.includes(user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Invalid user role.',
      });
    }

    // Attach authenticated user to request
    req.user = user;
    req.userId = user._id;
    req.userRole = user.role;

    return next();

  } catch (error) {
    // Forward database errors to global error handler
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

export const requireTeacher = requireRole('teacher');

// ==========================================
// STUDENT AUTHORIZATION
// ==========================================

export const requireStudent = requireRole('student');

// ==========================================
// ADMIN AUTHORIZATION
// ==========================================

export const requireAdmin = requireRole('admin');

// ==========================================
// TEACHER AND STUDENT AUTHORIZATION
// ==========================================

export const requireTeacherOrStudent = requireRole(
  'teacher',
  'student'
);
