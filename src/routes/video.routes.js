
import { Router } from 'express';

import {
  requireAuth,
  requireTeacher,
  requireTeacherOrStudent,
} from '../middleware/auth.middleware.js';

import * as videoController
  from '../controllers/video.controller.js';

const router = Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res, next))
    .catch(next);

// Generate upload signature
router.post(
  '/classes/:id/videos/signature',
  requireAuth,
  requireTeacher,
  asyncHandler(videoController.generateUploadSignature)
);

// Save uploaded video
router.post(
  '/classes/:id/modules/:moduleId/videos',
  requireAuth,
  requireTeacher,
  asyncHandler(videoController.saveVideo)
);

// Get all class videos
router.get(
  '/classes/:id/videos',
  requireAuth,
  requireTeacherOrStudent,
  asyncHandler(videoController.getClassVideos)
);

// Get individual video
router.get(
  '/classes/:id/videos/:lessonId',
  requireAuth,
  requireTeacherOrStudent,
  asyncHandler(videoController.getVideoById)
);

export default router;
