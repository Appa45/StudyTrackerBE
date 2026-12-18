
import { OAuth2Client } from "google-auth-library";

import {
  loginSchema,
  registerSchema,
  googleLoginSchema,
  mobileExchangeSchema,
  mobileSessionSchema,
  mobileConsumeSchema,
  mobileLogoutSchema,
} from "../validators/auth.validator.js";

import {
  loginUser,
  registerUser,
  googleLoginUser,
  authorizeMobile,
  exchangeMobileCode,
  restoreMobileSession,
  consumeMobileSession,
  revokeMobileSession,
  revokeMobileSessionById,
} from "../services/auth.service.js";

import { verifyAuthToken } from "../utils/jwt.js";
import { publicUser } from "../utils/sanitize.js";

const COOKIE_NAME = "studytrack_token";

const WEB_COOKIE_MAX_AGE =
  7 * 24 * 60 * 60 * 1000;

const MOBILE_COOKIE_MAX_AGE =
  15 * 60 * 1000;

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

// ==========================================
// COOKIE CONFIGURATION
// ==========================================

function getCookieOptions() {
  const isProduction =
    process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  };
}

// Set authentication cookie
function setAuthCookie(
  res,
  token,
  maxAge = WEB_COOKIE_MAX_AGE
) {
  if (
    typeof token !== "string" ||
    !token.trim()
  ) {
    throw new Error(
      "Authentication token was not generated."
    );
  }

  res.cookie(COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge,
  });

  res.set("Cache-Control", "no-store");
}

// Clear authentication cookie
function clearAuthCookie(res) {
  res.clearCookie(
    COOKIE_NAME,
    getCookieOptions()
  );

  res.set("Cache-Control", "no-store");
}

// Get dashboard based on user role
function getDashboardPath(role) {
  switch (role) {
    case "teacher":
      return "/dashboard/teacher";

    case "admin":
      return "/dashboard/admin";

    default:
      return "/dashboard";
  }
}

// ==========================================
// REGISTER STUDENT OR TEACHER
// ==========================================

export async function register(req, res) {
  const payload = registerSchema.parse(req.body);

  const result = await registerUser(payload);

  setAuthCookie(res, result.token);

  return res.status(201).json({
    success: true,
    message: "Registration successful.",
    user: result.user,
  });
}

// ==========================================
// LOGIN EXISTING USER
// ==========================================

export async function login(req, res) {
  const payload = loginSchema.parse(req.body);

  const result = await loginUser(payload);

  setAuthCookie(res, result.token);

  return res.status(200).json({
    success: true,
    message: "Login successful.",
    user: result.user,
  });
}

// ==========================================
// GOOGLE LOGIN / REGISTRATION
// ==========================================

export async function googleLogin(req, res) {
  const validation = googleLoginSchema.safeParse(
    req.body || {}
  );

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid Google credential or role.",
      errors: validation.error.issues,
    });
  }

  const { credential, role } = validation.data;

  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    console.error(
      "GOOGLE_CLIENT_ID is not configured."
    );

    return res.status(500).json({
      success: false,
      message: "Google login is not configured.",
    });
  }

  let payload;

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });

    payload = ticket.getPayload();

  } catch (error) {
    console.error(
      "Google credential verification failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return res.status(401).json({
      success: false,
      message: "Invalid or expired Google credential.",
    });
  }

  if (
    !payload?.sub ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    return res.status(401).json({
      success: false,
      message: "Google account verification failed.",
    });
  }

  const result = await googleLoginUser({
    googleId: payload.sub,

    email: payload.email.toLowerCase(),

    name:
      payload.name ||
      payload.email.split("@")[0],

    picture: payload.picture || "",

    role,
  });

  setAuthCookie(res, result.token);

  return res.status(200).json({
    success: true,
    message: "Google login successful.",
    user: result.user,
  });
}

// ==========================================
// GENERATE MOBILE AUTHORIZATION CODE
// POST /api/auth/mobile/authorize
// ==========================================

export async function authorizeMobileController(
  req,
  res
) {
  if (!req.userId) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  const data = await authorizeMobile(req.userId);

  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    success: true,
    message: "Authorization code generated.",
    data,
  });
}

// ==========================================
// EXCHANGE CODE FOR REFRESH TOKEN
// POST /api/auth/mobile/exchange
// ==========================================

export async function exchangeMobileController(
  req,
  res
) {
  const payload = mobileExchangeSchema.parse(
    req.body
  );

  const data = await exchangeMobileCode(payload);

  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    success: true,
    message: "Mobile authentication successful.",
    data,
  });
}

// ==========================================
// RESTORE SAVED MOBILE SESSION
// POST /api/auth/mobile/session
// ==========================================

export async function restoreMobileController(
  req,
  res
) {
  const payload = mobileSessionSchema.parse(
    req.body
  );

  const data = await restoreMobileSession(payload);

  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    success: true,
    message: "Mobile session restored successfully.",
    data,
  });
}

// ==========================================
// RESTORE WEBVIEW AUTHENTICATION COOKIE
// POST /api/auth/mobile/consume
// ==========================================

export async function consumeMobileController(
  req,
  res
) {
  const payload = mobileConsumeSchema.parse(
    req.body
  );

  const result = await consumeMobileSession(
    payload
  );

  setAuthCookie(
    res,
    result.token,
    MOBILE_COOKIE_MAX_AGE
  );

  const clientUrl = (
    process.env.CLIENT_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const dashboardPath = getDashboardPath(
    result.user.role
  );

  return res.redirect(
    303,
    `${clientUrl}${dashboardPath}`
  );
}

// ==========================================
// MOBILE LOGOUT
// POST /api/auth/mobile/logout
// ==========================================

export async function logoutMobileController(
  req,
  res
) {
  const payload = mobileLogoutSchema.parse(
    req.body
  );

  await revokeMobileSession(payload);

  clearAuthCookie(res);

  return res.status(200).json({
    success: true,
    message: "Mobile session logged out successfully.",
  });
}

// ==========================================
// WEBSITE LOGOUT
// POST /api/auth/logout
// ==========================================

export async function logout(req, res) {
  const token = req.cookies?.[COOKIE_NAME];

  let payload = null;

  if (token) {
    try {
      payload = verifyAuthToken(token);
    } catch {
      // Expired or invalid access token.
      // The authentication cookie can still be cleared.
    }
  }

  // Revoke the associated mobile session,
  // when the access token contains a session ID.
  if (payload?.sessionId && payload?.userId) {
    await revokeMobileSessionById(
      payload.sessionId,
      payload.userId
    );
  }

  clearAuthCookie(res);

  return res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
}

// ==========================================
// GET AUTHENTICATED USER
// GET /api/auth/me
// ==========================================

export function me(req, res) {
  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    success: true,
    user: publicUser(req.user),
  });
}
