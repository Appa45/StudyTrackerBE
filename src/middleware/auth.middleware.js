
import { User } from '../models/User.js';
import { verifyAuthToken } from '../utils/jwt.js';

// Authentication middleware
export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.studytrack_token;

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required.',
      });
    }

    const payload = verifyAuthToken(token);

    const user = await User.findById(payload.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User account no longer exists.',
      });
    }

    req.user = user;
    req.userId = user._id;

    return next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired session.',
    });
  }
}

// Role-based authorization middleware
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
        error: 'You do not have permission to access this resource.',
      });
    }

    return next();
  };
}
