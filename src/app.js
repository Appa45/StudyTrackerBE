
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";

// ==========================================
// EXISTING ROUTES
// ==========================================

import authRoutes from "./routes/auth.routes.js";
import topicRoutes from "./routes/topic.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import userRoutes from "./routes/user.routes.js";
import lessonRoutes from "./routes/lesson.routes.js";
import aiRoutes from "./routes/ai.routes.js";

// ==========================================
// CLASS AND VIDEO ROUTES
// ==========================================

import classRoutes from "./routes/class.routes.js";
import videoRoutes from "./routes/video.routes.js";
import imageRoutes from "./routes/image.routes.js";
import progressRoutes from "./routes/progress.routes.js";

// ==========================================
// ERROR MIDDLEWARE
// ==========================================

import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";

// ==========================================
// EXPRESS APPLICATION
// ==========================================

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

// ==========================================
// NORMALIZE ORIGINS
// ==========================================

function normalizeOrigin(value) {
  if (!value) return null;

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

// ==========================================
// ALLOWED FRONTEND ORIGINS
// ==========================================

const allowedOrigins = new Set(
  [
    env.clientUrl,
    process.env.CLIENT_URL,

    // Production frontend
    "https://studytrack-frontend-phi.vercel.app",

    // Local frontend
    "http://localhost:3000",
  ]
    .map(normalizeOrigin)
    .filter(Boolean)
);

// ==========================================
// CORS CONFIGURATION
// ==========================================

const corsOptions = {
  origin(origin, callback) {
    // Allow native applications, Postman
    // and server-to-server requests
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    console.error(
      "CORS rejected origin:",
      origin
    );

    const error = new Error(
      "Request origin is not allowed."
    );

    error.statusCode = 403;

    return callback(error);
  },

  credentials: true,

  methods: [
    "GET",
    "HEAD",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
  ],

  maxAge: 86400,
};

// ==========================================
// GLOBAL MIDDLEWARE
// ==========================================

app.use(helmet());

// Temporary mobile authentication diagnostics
app.use((req, res, next) => {
  if (req.path.startsWith("/api/auth/mobile/")) {
    console.log("[MOBILE AUTH]", {
      method: req.method,
      path: req.path,
      origin: req.get("Origin") || "(not supplied)",
      contentType: req.get("Content-Type"),
    });

    res.on("finish", () => {
      console.log("[MOBILE AUTH RESPONSE]", {
        path: req.path,
        status: res.statusCode,
      });
    });
  }

  next();
});

app.use(cors(corsOptions));

// Parse JSON request bodies
app.use(
  express.json({
    limit: "100kb",
  })
);

// Required for mobile WebView session restoration
app.use(
  express.urlencoded({
    extended: false,
    limit: "100kb",
  })
);

// Required for HTTP-only authentication cookies
app.use(cookieParser());

app.use("/api/auth/mobile/consume", (req, res, next) => {
  console.log("[MOBILE CONSUME]", {
    hasBody: Boolean(req.body),
    hasCode: typeof req.body?.code === "string",
    codeLength:
      typeof req.body?.code === "string"
        ? req.body.code.length
        : 0,
  });

  next();
});

// ==========================================
// BROWSER ORIGIN VALIDATION
// ==========================================

app.use("/api", (req, res, next) => {
  const safeMethods = [
    "GET",
    "HEAD",
    "OPTIONS",
  ];

  if (safeMethods.includes(req.method)) {
    return next();
  }

  const origin = req.get("Origin");

  if (origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
    });
  }

  return next();
});

// ==========================================
// AUTHENTICATION RESPONSE CACHE CONTROL
// ==========================================

app.use("/api/auth", (req, res, next) => {
  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  return next();
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "studytrack-backend",
    status: "ok",
  });
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

// Includes website and mobile authentication
app.use("/api/auth", authRoutes);

// ==========================================
// EXISTING API ROUTES
// ==========================================

app.use("/api/users", userRoutes);

app.use("/api/topics", topicRoutes);

app.use("/api/dashboard", dashboardRoutes);

app.use("/api/settings", settingsRoutes);

app.use("/api/ai", aiRoutes);

// ==========================================
// CLASS MANAGEMENT ROUTES
// ==========================================

app.use("/api", classRoutes);
app.use("/api", imageRoutes);

// ==========================================
// CLOUDINARY VIDEO ROUTES
// ==========================================

app.use("/api", videoRoutes);

// ==========================================
// EXISTING LESSON ROUTES
// ==========================================

app.use("/api", lessonRoutes);

// ==========================================
// GLOBAL ERROR HANDLERS
// ==========================================
app.use("/api", progressRoutes);
// Always register after all API routes
app.use(notFoundHandler);

app.use(errorHandler);
