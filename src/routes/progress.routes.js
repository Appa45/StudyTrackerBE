import { Router } from "express";

import {
  getProgress,
  completeLesson,
} from "../controllers/progress.controller.js";

import {
  requireAuth,
  requireStudent,
} from "../middleware/auth.middleware.js";

import {
  asyncHandler,
} from "../utils/asyncHandler.js";

const router = Router();

router.get(
  "/classes/:classId/progress",
  requireAuth,
  requireStudent,
  asyncHandler(getProgress)
);

router.put(
  "/classes/:classId/progress/:lessonId",
  requireAuth,
  requireStudent,
  asyncHandler(completeLesson)
);

export default router;