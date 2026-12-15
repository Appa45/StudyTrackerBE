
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

// ==========================================
// ERROR MIDDLEWARE
// ==========================================

import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware.js";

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
    "https://studytrack-frontend-phi.vercel.app",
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
    // Allow server-to-server requests and Postman
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    console.error("CORS rejected origin:", origin);

    return callback(
      new Error(`Origin not allowed by CORS: ${origin}`)
    );
  },

  credentials: true,

  methods: [
    "GET",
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
app.use(cors(corsOptions));

app.use(express.json({ limit: "100kb" }));

app.use(
  express.urlencoded({
    extended: false,
    limit: "100kb",
  })
);

app.use(cookieParser());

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
// EXISTING API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/topics", topicRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/ai", aiRoutes);

// ==========================================
// CLASS MANAGEMENT ROUTES
// ==========================================

app.use("/api", classRoutes);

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

// Always register these after all API routes.

app.use(notFoundHandler);
app.use(errorHandler);
