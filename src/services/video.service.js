
import mongoose from 'mongoose';
import crypto from 'node:crypto';

import cloudinary from '../config/cloudinary.js';
import { Class } from '../models/Class.js';

const MAX_VIDEO_SIZE = 100 * 1024 * 1024;

const ALLOWED_FORMATS = ['mp4', 'webm', 'mov'];

// ==========================================
// COMMON HELPERS
// ==========================================

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw createError('Invalid ID.', 400);
  }
}

// Verify teacher ownership
async function findOwnedClass(classId, teacherId) {
  validateId(classId);

  const classData = await Class.findOne({
    _id: classId,
    teacher: teacherId,
  });

  if (!classData) {
    throw createError('Class not found.', 404);
  }

  return classData;
}

// Verify student or teacher access
async function findAccessibleClass(classId, user) {
  validateId(classId);

  const filter = {
    _id: classId,
    status: 'published',
  };

  if (user.role === 'teacher') {
    delete filter.status;

    filter.$or = [
      { status: 'published' },
      { teacher: user._id },
    ];
  }

  const classData = await Class.findOne(filter);

  if (!classData) {
    throw createError('Class not found.', 404);
  }

  return classData;
}

function getVideoPrefix(teacherId, classId) {
  return `studytracker/${teacherId}/${classId}/`;
}

// ==========================================
// GENERATE UPLOAD SIGNATURE
// ==========================================

export async function generateUploadSignature(
  classId,
  teacherId
) {
  const classData = await findOwnedClass(
    classId,
    teacherId
  );

  const timestamp = Math.floor(Date.now() / 1000);

  const publicId =
    getVideoPrefix(teacherId, classData._id) +
    crypto.randomUUID();

  const params = {
    timestamp,
    public_id: publicId,
    overwrite: false,
  };

  const signature = cloudinary.utils.api_sign_request(
    params,
    process.env.CLOUDINARY_API_SECRET
  );

  return {
    timestamp,
    signature,
    publicId,
    overwrite: false,

    apiKey: process.env.CLOUDINARY_API_KEY,

    cloudName: process.env.CLOUDINARY_CLOUD_NAME,

    uploadUrl:
      `https://api.cloudinary.com/v1_1/` +
      `${process.env.CLOUDINARY_CLOUD_NAME}/video/upload`,
  };
}

// ==========================================
// SAVE UPLOADED VIDEO
// ==========================================

export function fetchVideoMetadata(publicId) {
  return cloudinary.api.resource(publicId, {
    resource_type: 'video',
    type: 'upload',
    media_metadata: true,
  });
}

export function videoDuration(resource) {
  const seconds = [resource.duration, resource.video?.duration]
    .find(value => Number.isFinite(value) && value > 0);
  if (!seconds) {
    throw createError('Video duration is unavailable. Please retry saving shortly.', 503);
  }
  return seconds;
}

export async function saveVideo(
  classId,
  moduleId,
  teacherId,
  payload
) {
  validateId(moduleId);

  const classData = await findOwnedClass(
    classId,
    teacherId
  );

  const module = classData.modules.id(moduleId);

  if (!module) {
    throw createError('Module not found.', 404);
  }

  const prefix = getVideoPrefix(
    teacherId,
    classData._id
  );

  if (!payload.publicId.startsWith(prefix)) {
    throw createError(
      'Video does not belong to this class.',
      403
    );
  }

  // Check for duplicate video
  const existingVideo = classData.modules
    .flatMap((item) => item.lessons)
    .find(
      (lesson) => lesson.publicId === payload.publicId
    );

  if (existingVideo) {
    throw createError(
      'Video already exists.',
      409
    );
  }

  // Retrieve actual video metadata from Cloudinary
  let resource;

  try {
    resource = await fetchVideoMetadata(payload.publicId);
  } catch (error) {
    if (
      error?.http_code === 404 ||
      error?.error?.http_code === 404
    ) {
      throw createError(
        'Uploaded video not found.',
        404
      );
    }

    throw createError(
      'Unable to verify Cloudinary video.',
      502
    );
  }

  // Validate uploaded resource
  if (
    resource.resource_type !== 'video' ||
    !resource.secure_url
  ) {
    throw createError(
      'Invalid video resource.',
      400
    );
  }

  if (resource.bytes > MAX_VIDEO_SIZE) {
    throw createError(
      'Video must not exceed 100 MB.',
      400
    );
  }

  if (!ALLOWED_FORMATS.includes(resource.format)) {
    throw createError(
      'Unsupported video format.',
      400
    );
  }

  const duration = videoDuration(resource);

  // Generate video thumbnail
  const thumbnail = cloudinary.url(
    resource.public_id,
    {
      resource_type: 'video',
      secure: true,
      format: 'jpg',
      transformation: [
        {
          start_offset: '0',
          width: 640,
          crop: 'limit',
        },
      ],
    }
  );

  // Prepare lesson metadata
  const lesson = {
    _id: new mongoose.Types.ObjectId(),

    title: payload.title,
    description: payload.description,

    videoUrl: resource.secure_url,
    publicId: resource.public_id,
    assetId: resource.asset_id,

    videoType: 'cloudinary',

    duration,
    format: resource.format,
    bytes: resource.bytes,

    width: resource.width || 0,
    height: resource.height || 0,

    thumbnail,
  };

  // Save lesson inside selected module
  const updatedClass = await Class.findOneAndUpdate(
    {
      _id: classId,
      teacher: teacherId,

      'modules._id': moduleId,

      'modules.lessons.publicId': {
        $ne: resource.public_id,
      },
    },
    {
      $push: {
        'modules.$[targetModule].lessons': lesson,
      },
    },
    {
      arrayFilters: [
        { 'targetModule._id': moduleId },
      ],
      new: true,
      runValidators: true,
    }
  );

  if (!updatedClass) {
    throw createError(
      'Class changed or video already exists.',
      409
    );
  }

  return updatedClass.modules
    .id(moduleId)
    .lessons.id(lesson._id);
}

// ==========================================
// GET ALL VIDEOS
// ==========================================

export async function getClassVideos(
  classId,
  user
) {
  const classData = await findAccessibleClass(
    classId,
    user
  );

  const videos = classData.modules.flatMap(
    (module) =>
      module.lessons.map((lesson) => ({
        ...lesson.toObject(),

        moduleId: module._id,
        moduleTitle: module.title,
      }))
  );

  return {
    classId: classData._id,
    title: classData.title,
    totalVideos: videos.length,
    videos,
  };
}

// ==========================================
// GET SINGLE VIDEO
// ==========================================

export async function getVideoById(
  classId,
  lessonId,
  user
) {
  validateId(lessonId);

  const classData = await findAccessibleClass(
    classId,
    user
  );

  for (const module of classData.modules) {
    const lesson = module.lessons.id(lessonId);

    if (lesson) {
      return {
        ...lesson.toObject(),

        classId: classData._id,
        classTitle: classData.title,

        moduleId: module._id,
        moduleTitle: module.title,
      };
    }
  }

  throw createError('Video not found.', 404);
}
