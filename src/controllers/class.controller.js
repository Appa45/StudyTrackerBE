
import * as classService
  from '../services/class.service.js';

import {
  createClassSchema,
  updateClassSchema,
  createModuleSchema,
} from '../validators/class.validator.js';

// ==========================================
// CREATE CLASS
// ==========================================

export async function createClass(req, res) {
  const payload = createClassSchema.parse(req.body);

  const data = await classService.createClass(
    payload,
    req.userId
  );

  return res.status(201).json({
    success: true,
    message: 'Class created successfully.',
    data,
  });
}

// ==========================================
// GET TEACHER CLASSES
// ==========================================

export async function getTeacherClasses(req, res) {
  const data = await classService.getTeacherClasses(
    req.userId
  );

  return res.status(200).json({
    success: true,
    data,
  });
}

// ==========================================
// GET PUBLISHED CLASSES
// ==========================================

export async function getPublishedClasses(req, res) {
  const data = await classService.getPublishedClasses();

  return res.status(200).json({
    success: true,
    data,
  });
}

// ==========================================
// GET CLASS DETAILS
// ==========================================

export async function getClassById(req, res) {
  const data = await classService.getClassById(
    req.params.id,
    req.user
  );

  return res.status(200).json({
    success: true,
    data,
  });
}

// ==========================================
// UPDATE CLASS
// ==========================================

export async function updateClass(req, res) {
  const payload = updateClassSchema.parse(req.body);

  const data = await classService.updateClass(
    req.params.id,
    req.userId,
    payload
  );

  return res.status(200).json({
    success: true,
    message: 'Class updated successfully.',
    data,
  });
}

// ==========================================
// DELETE CLASS
// ==========================================

export async function deleteClass(req, res) {
  const result = await classService.deleteClass(
    req.params.id,
    req.userId
  );

  return res.status(200).json({
    success: true,
    message: result.message,
  });
}

// ==========================================
// ADD MODULE
// ==========================================

export async function addModule(req, res) {
  const payload = createModuleSchema.parse(req.body);

  const data = await classService.addModule(
    req.params.id,
    req.userId,
    payload
  );

  return res.status(201).json({
    success: true,
    message: 'Module created successfully.',
    data,
  });
}

// ==========================================
// PUBLISH CLASS
// ==========================================

export async function publishClass(req, res) {
  const data = await classService.publishClass(
    req.params.id,
    req.userId
  );

  return res.status(200).json({
    success: true,
    message: 'Class published successfully.',
    data,
  });
}
