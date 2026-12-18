
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

// ==========================================
// TOKEN CONFIGURATION
// ==========================================

const MOBILE_ACCESS_EXPIRES_IN =
  process.env.JWT_ACCESS_EXPIRES_IN || '15m';

const REFRESH_TOKEN_DAYS = Number(
  process.env.MOBILE_REFRESH_TOKEN_DAYS || 30
);

const MOBILE_AUTH_CODE_TTL_SECONDS = Number(
  process.env.MOBILE_AUTH_CODE_TTL_SECONDS || 60
);

// Validate expiration configuration
if (
  !Number.isFinite(REFRESH_TOKEN_DAYS) ||
  REFRESH_TOKEN_DAYS <= 0
) {
  throw new Error(
    'Invalid MOBILE_REFRESH_TOKEN_DAYS configuration.'
  );
}

if (
  !Number.isFinite(MOBILE_AUTH_CODE_TTL_SECONDS) ||
  MOBILE_AUTH_CODE_TTL_SECONDS <= 0
) {
  throw new Error(
    'Invalid MOBILE_AUTH_CODE_TTL_SECONDS configuration.'
  );
}

// ==========================================
// GENERATE ACCESS TOKEN
// ==========================================

export function signAuthToken(payload) {
  if (!payload?.userId || !payload?.role) {
    throw new Error(
      'Invalid authentication token payload.'
    );
  }

  // Mobile tokens contain a refresh session ID
  const isMobileSession = Boolean(
    payload.sessionId
  );

  const expiresIn = isMobileSession
    ? MOBILE_ACCESS_EXPIRES_IN
    : env.jwtExpiresIn;

  return jwt.sign(
    payload,
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn,
    }
  );
}

// ==========================================
// VERIFY ACCESS TOKEN
// ==========================================

export function verifyAuthToken(token) {
  if (
    typeof token !== 'string' ||
    !token.trim()
  ) {
    throw new Error(
      'Authentication token is required.'
    );
  }

  const payload = jwt.verify(
    token,
    env.jwtSecret,
    {
      algorithms: ['HS256'],
    }
  );

  if (
    typeof payload !== 'object' ||
    !payload?.userId ||
    !payload?.role
  ) {
    throw new Error(
      'Invalid authentication token.'
    );
  }

  return payload;
}

// ==========================================
// GENERATE SECURE REFRESH TOKEN
// ==========================================

export function generateRefreshToken() {
  return crypto
    .randomBytes(48)
    .toString('hex');
}

// ==========================================
// GENERATE ONE-TIME AUTHORIZATION CODE
// ==========================================

export function generateMobileAuthCode() {
  return crypto
    .randomBytes(32)
    .toString('hex');
}

// ==========================================
// HASH TOKEN BEFORE DATABASE STORAGE
// ==========================================

export function hashToken(token) {
  if (
    typeof token !== 'string' ||
    !token
  ) {
    throw new Error(
      'A valid token is required.'
    );
  }

  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

// ==========================================
// REFRESH TOKEN EXPIRATION
// ==========================================

export function getRefreshTokenExpiry() {
  return new Date(
    Date.now() +
      REFRESH_TOKEN_DAYS *
        24 *
        60 *
        60 *
        1000
  );
}

// ==========================================
// AUTHORIZATION CODE EXPIRATION
// ==========================================

export function getMobileAuthCodeExpiry() {
  return new Date(
    Date.now() +
      MOBILE_AUTH_CODE_TTL_SECONDS * 1000
  );
}
