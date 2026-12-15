
import { Router } from 'express';

import {
  requireAuth,
  requireTeacher,
} from '../middleware/auth.middleware.js';

import * as classController
  from '../controllers/class.controller.js';

const router = Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res, next))
    .catch(next);

// ==========================================
// TEACHER CLASS MANAGEMENT
// ==========================================

// Create class
router.post(
  '/classes',
  requireAuth,
  requireTeacher,
  asyncHandler(classController.createClass)
);

// Get teacher's own classes
router.get(
  '/teacher/classes',
  requireAuth,
  requireTeacher,
  asyncHandler(classController.getTeacherClasses)
);

// Update class
router.patch(
  '/classes/:id',
  requireAuth,
  requireTeacher,
  asyncHandler(classController.updateClass)
);

// Delete class
router.delete(
  '/classes/:id',
  requireAuth,
  requireTeacher,
  asyncHandler(classController.deleteClass)
);

// Create module
router.post(
  '/classes/:id/modules',
  requireAuth,
  requireTeacher,
  asyncHandler(classController.addModule)
);

// Publish class
router.patch(
  '/classes/:id/publish',
  requireAuth,
  requireTeacher,
  asyncHandler(classController.publishClass)
);

// ==========================================
// STUDENT AND TEACHER ACCESS
// ==========================================

// Get published classes
router.get(
  '/classes',
  requireAuth,
  asyncHandler(classController.getPublishedClasses)
);

// Get class details
router.get(
  '/classes/:id',
  requireAuth,
  asyncHandler(classController.getClassById)
);

export default router;
