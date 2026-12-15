
import * as videoService from '../services/video.service.js';

import {
  saveVideoSchema,
} from '../validators/video.validator.js';

// ==========================================
// GENERATE UPLOAD SIGNATURE
// ==========================================

export async function generateUploadSignature(req, res) {
  const data = await videoService.generateUploadSignature(
    req.params.id,
    req.userId
  );

  return res.status(200).json({
    success: true,
    data,
  });
}

// ==========================================
// SAVE VIDEO
// ==========================================

export async function saveVideo(req, res) {
  const payload = saveVideoSchema.parse(req.body);

  const video = await videoService.saveVideo(
    req.params.id,
    req.params.moduleId,
    req.userId,
    payload
  );

  return res.status(201).json({
    success: true,
    message: 'Video uploaded successfully.',
    data: video,
  });
}

// ==========================================
// GET ALL VIDEOS
// ==========================================

export async function getClassVideos(req, res) {
  const data = await videoService.getClassVideos(
    req.params.id,
    req.user
  );

  return res.status(200).json({
    success: true,
    data,
  });
}

// ==========================================
// GET SINGLE VIDEO
// ==========================================

export async function getVideoById(req, res) {
  const data = await videoService.getVideoById(
    req.params.id,
    req.params.lessonId,
    req.user
  );

  return res.status(200).json({
    success: true,
    data,
  });
}
