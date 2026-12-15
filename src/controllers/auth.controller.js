
import { OAuth2Client } from "google-auth-library";

import {
  loginSchema,
  registerSchema,
  googleLoginSchema,
} from "../validators/auth.validator.js";

import {
  loginUser,
  registerUser,
  googleLoginUser,
} from "../services/auth.service.js";

import { publicUser } from "../utils/sanitize.js";

const COOKIE_NAME = "studytrack_token";

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

// Set authentication cookie
function setAuthCookie(res, token) {
  const isProduction =
    process.env.NODE_ENV === "production";

  console.log("========== AUTH COOKIE ==========");
  console.log("Environment:", process.env.NODE_ENV);
  console.log("Is production:", isProduction);
  console.log("Token generated:", Boolean(token));
  console.log("Cookie name:", COOKIE_NAME);

  if (typeof token !== "string" || !token.trim()) {
    throw new Error("Authentication token was not generated.");
  }

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });

  console.log(
    "Set-Cookie header generated:",
    Boolean(res.getHeader("Set-Cookie"))
  );

  console.log("=================================");
}

// Register Student or Teacher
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

// Login existing user
export async function login(req, res) {
  const payload = loginSchema.parse(req.body);

  const result = await loginUser(payload);

  console.log("========== LOGIN ==========");
  console.log("User ID:", result.user?.id);
  console.log("User role:", result.user?.role);
  console.log("Token available:", Boolean(result.token));

  setAuthCookie(res, result.token);

  return res.status(200).json({
    success: true,
    message: "Login successful.",
    user: result.user,
  });
}
// Google Login / Registration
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

    // Only use when creating a new account
    role,
  });

  setAuthCookie(res, result.token);

  return res.status(200).json({
    success: true,
    message: "Google login successful.",
    user: result.user,
  });
}

// Logout
export function logout(req, res) {
  const isProduction =
    process.env.NODE_ENV === "production";

  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  });

  return res.json({
    success: true,
    message: "Logged out successfully.",
  });
}

// Get authenticated user
export function me(req, res) {
  return res.json({
    success: true,
    user: publicUser(req.user),
  });
}
