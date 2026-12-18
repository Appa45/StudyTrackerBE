import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { MobileAuthCode } from '../models/MobileAuthCode.js';

import {
  signAuthToken,
  generateRefreshToken,
  generateMobileAuthCode,
  hashToken,
  getRefreshTokenExpiry,
  getMobileAuthCodeExpiry,
} from '../utils/jwt.js';

import { publicUser } from '../utils/sanitize.js';

// Allowed roles for public registration
const ALLOWED_REGISTRATION_ROLES = [
  'student',
  'teacher',
];

// Validate registration role
function validateRegistrationRole(role) {
  if (!ALLOWED_REGISTRATION_ROLES.includes(role)) {
    const error = new Error('Invalid registration role.');
    error.statusCode = 400;
    throw error;
  }

  return role;
}

// Common authentication response
function createAuthResponse(user) {
  const token = signAuthToken({
    userId: user._id.toString(),
    role: user.role,
  });

  return {
    token,
    user: publicUser(user),
  };
}

// Register Student or Teacher
export async function registerUser({
  name,
  email,
  password,
  role = 'student',
}) {
  const normalizedEmail = email.trim().toLowerCase();

  // Validate role received from frontend
  const validatedRole = validateRegistrationRole(role);

  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    const error = new Error(
      'An account with this email already exists.'
    );
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role: validatedRole,
  });

  return createAuthResponse(user);
}

// Login existing user
export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({
    email: normalizedEmail,
  }).select('+passwordHash');

  // Same message for missing users and wrong passwords
  if (
    !user ||
    !user.passwordHash ||
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    const error = new Error('Invalid email or password.');
    error.statusCode = 401;
    throw error;
  }

  // Role is retrieved from MongoDB
  return createAuthResponse(user);
}

// Google login and registration
export async function googleLoginUser({
  googleId,
  email,
  name,
  role = 'student',
}) {
  if (!googleId || !email) {
    const error = new Error(
      'Verified Google account information is required.'
    );
    error.statusCode = 400;
    throw error;
  }

  const validatedRole = validateRegistrationRole(role);

  const normalizedEmail = email.trim().toLowerCase();

  // Find an account already linked to Google
  let user = await User.findOne({ googleId });

  if (!user) {
    // Check whether the email already exists
    user = await User.findOne({
      email: normalizedEmail,
    });

    if (user) {
      if (user.googleId && user.googleId !== googleId) {
        const error = new Error(
          'This email is linked to another Google account.'
        );
        error.statusCode = 409;
        throw error;
      }

      // Require authenticated account linking instead of
      // automatically linking accounts by email.
      const error = new Error(
        'Please sign in to your existing account before linking Google.'
      );
      error.statusCode = 409;
      throw error;

    } else {
      // Generate random password for Google-only accounts
      const randomPassword = crypto
        .randomBytes(32)
        .toString('hex');

      const passwordHash = await bcrypt.hash(
        randomPassword,
        12
      );

      // Create new account with selected role
      user = await User.create({
        name: name?.trim() ||
          normalizedEmail.split('@')[0],

        email: normalizedEmail,
        passwordHash,
        googleId,
        role: validatedRole,
      });
    }
  }

  // Existing users retain their original database role
  return createAuthResponse(user);
}



// ==========================================
// MOBILE AUTHENTICATION SERVICES
// ==========================================

function createAuthError(message, statusCode = 401) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// ==========================================
// 1. Generate one-time mobile authorization code
// ==========================================

export async function authorizeMobile(userId) {
  const user = await User.findById(userId);

  if (!user) {
    throw createAuthError('User not found.');
  }

  const code = generateMobileAuthCode();

  await MobileAuthCode.create({
    user: user._id,
    codeHash: hashToken(code),
    purpose: 'exchange',
    expiresAt: getMobileAuthCodeExpiry(),
  });

  return {
    code,
  };
}

// ==========================================
// 2. Exchange authorization code for refresh token
// ==========================================

export async function exchangeMobileCode({ code }) {
  // Atomically consume the one-time code
  const authorization =
    await MobileAuthCode.findOneAndDelete({
      codeHash: hashToken(code),
      purpose: 'exchange',
      expiresAt: {
        $gt: new Date(),
      },
    });

  if (!authorization) {
    throw createAuthError(
      'Invalid or expired authorization code.'
    );
  }

  const user = await User.findById(
    authorization.user
  );

  if (!user) {
    throw createAuthError('User not found.');
  }

  const refreshToken = generateRefreshToken();

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: getRefreshTokenExpiry(),
    lastUsedAt: new Date(),
  });

  return {
    refreshToken,
    user: publicUser(user),
  };
}

// ==========================================
// 3. Restore mobile session when app opens
// ==========================================

export async function restoreMobileSession({
  refreshToken,
}) {
  const currentTokenHash = hashToken(refreshToken);

  const newRefreshToken = generateRefreshToken();

  // Atomically validate and rotate refresh token
  const session = await RefreshToken.findOneAndUpdate(
    {
      tokenHash: currentTokenHash,
      revokedAt: null,
      expiresAt: {
        $gt: new Date(),
      },
    },
    {
      $set: {
        tokenHash: hashToken(newRefreshToken),
        lastUsedAt: new Date(),
        expiresAt: getRefreshTokenExpiry(),
      },
    },
    {
      new: true,
    }
  );

  if (!session) {
    throw createAuthError(
      'Mobile session expired or invalid.'
    );
  }

  const user = await User.findById(session.user);

  if (!user) {
    await RefreshToken.findByIdAndUpdate(
      session._id,
      {
        revokedAt: new Date(),
      }
    );

    throw createAuthError('User not found.');
  }

  // Generate one-time code for restoring WebView
  const sessionCode = generateMobileAuthCode();

  await MobileAuthCode.create({
    user: user._id,
    codeHash: hashToken(sessionCode),
    purpose: 'session',
    refreshSession: session._id,
    expiresAt: getMobileAuthCodeExpiry(),
  });

  return {
    refreshToken: newRefreshToken,
    sessionCode,
    user: publicUser(user),
  };
}

// ==========================================
// 4. Restore WebView authentication cookie
// ==========================================

export async function consumeMobileSession({
  code,
}) {
  const authorization =
    await MobileAuthCode.findOneAndDelete({
      codeHash: hashToken(code),
      purpose: 'session',
      expiresAt: {
        $gt: new Date(),
      },
    });

  if (!authorization) {
    throw createAuthError(
      'Invalid or expired session code.'
    );
  }

  // Verify the mobile session has not been revoked
  const session = await RefreshToken.findOne({
    _id: authorization.refreshSession,
    user: authorization.user,
    revokedAt: null,
    expiresAt: {
      $gt: new Date(),
    },
  });

  if (!session) {
    throw createAuthError(
      'Mobile session is no longer active.'
    );
  }

  const user = await User.findById(
    authorization.user
  );

  if (!user) {
    throw createAuthError('User not found.');
  }

  const token = signAuthToken({
    userId: user._id.toString(),
    role: user.role,
    sessionId: session._id.toString(),
  });

  return {
    token,
    user: publicUser(user),
  };
}

// ==========================================
// 5. Revoke mobile session during logout
// ==========================================

export async function revokeMobileSession({
  refreshToken,
}) {
  const session = await RefreshToken.findOneAndUpdate(
    {
      tokenHash: hashToken(refreshToken),
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
    {
      new: true,
    }
  );

  if (session) {
    await MobileAuthCode.deleteMany({
      refreshSession: session._id,
    });
  }

  return {
    message: 'Mobile session logged out successfully.',
  };
}

// ==========================================
// 6. Revoke session from authenticated web logout
// ==========================================

export async function revokeMobileSessionById(
  sessionId,
  userId
) {
  const session = await RefreshToken.findOneAndUpdate(
    {
      _id: sessionId,
      user: userId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
    {
      new: true,
    }
  );

  if (session) {
    await MobileAuthCode.deleteMany({
      refreshSession: session._id,
    });
  }

  return {
    message: 'Session revoked successfully.',
  };
}

