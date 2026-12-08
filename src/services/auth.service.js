
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

import { User } from '../models/User.js';
import { signAuthToken } from '../utils/jwt.js';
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
