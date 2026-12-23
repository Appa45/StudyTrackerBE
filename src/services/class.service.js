
import mongoose from 'mongoose';

import { Class } from '../models/Class.js';
import { removeImage } from './image.service.js';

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
    throw createError('Invalid class ID.', 400);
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

// ==========================================
// CREATE CLASS
// ==========================================

export async function createClass(data, teacherId) {
  const classData = await Class.create({
    title: data.title,
    description: data.description,
    category: data.category,

    // Newly added fields
    grade: data.grade || '',
    subject: data.subject,

    difficulty: data.difficulty,
    thumbnail: data.thumbnail || '',

    teacher: teacherId,
    status: 'draft',
    modules: [],
  });

  return classData;
}

// ==========================================
// GET TEACHER CLASSES
// ==========================================

export async function getTeacherClasses(teacherId) {
  const classes = await Class.find({
    teacher: teacherId,
  })
    .sort({ createdAt: -1 });

  return classes;
}

// ==========================================
// GET PUBLISHED CLASSES
// ==========================================

export async function getPublishedClasses() {
  const classes = await Class.find({
    status: 'published',
  })
    .populate('teacher', 'name')
    .sort({ publishedAt: -1 });

  return classes;
}

// ==========================================
// GET CLASS DETAILS
// ==========================================

export async function getClassById(classId, user) {
  validateId(classId);

  const filter = {
    _id: classId,
    status: 'published',
  };

  // Teachers can access their own draft classes
  // and all published classes.
  if (user.role === 'teacher') {
    delete filter.status;

    filter.$or = [
      { status: 'published' },
      { teacher: user._id },
    ];
  }

  const classData = await Class.findOne(filter)
    .populate('teacher', 'name');

  if (!classData) {
    throw createError('Class not found.', 404);
  }

  return classData;
}

// ==========================================
// UPDATE CLASS
// ==========================================

export async function updateClass(
  classId,
  teacherId,
  data
) {
  const classData = await findOwnedClass(
    classId,
    teacherId
  );

  if (data.thumbnail !== undefined && data.thumbnail !== classData.thumbnail) {
    const previous = await Class.findOneAndUpdate(
      { _id: classId, teacher: teacherId, thumbnail: classData.thumbnail },
      { $set: data, $unset: { thumbnailPublicId: 1, pendingThumbnail: 1 } },
      { runValidators: true, projection: { thumbnailPublicId: 1 } }
    );
    if (!previous) throw createError('Class changed. Reload and retry.', 409);
    await removeImage(previous.thumbnailPublicId);
    return findOwnedClass(classId, teacherId);
  }

  Object.assign(classData, data);

  await classData.save();

  return classData;
}

// ==========================================
// DELETE CLASS
// ==========================================

export async function deleteClass(
  classId,
  teacherId
) {
  validateId(classId);
  const classData = await Class.findOneAndDelete({
    _id: classId, teacher: teacherId,
  }).select('+thumbnailPublicId');
  if (!classData) throw createError('Class not found.', 404);
  await removeImage(classData.thumbnailPublicId);

  return {
    message: 'Class deleted successfully.',
  };
}

// ==========================================
// ADD MODULE
// ==========================================

export async function addModule(
  classId,
  teacherId,
  data
) {
  const classData = await findOwnedClass(
    classId,
    teacherId
  );

  classData.modules.push({
    title: data.title,
    lessons: [],
  });

  await classData.save();

  return classData;
}

// ==========================================
// PUBLISH CLASS
// ==========================================

export async function publishClass(
  classId,
  teacherId
) {
  const classData = await findOwnedClass(
    classId,
    teacherId
  );

  const totalLessons = classData.modules.reduce(
    (total, module) =>
      total + module.lessons.length,
    0
  );

  if (totalLessons === 0) {
    throw createError(
      'Add at least one video lesson before publishing.',
      400
    );
  }

  if (classData.status !== 'published') {
    classData.status = 'published';
    classData.publishedAt = new Date();

    await classData.save();
  }

  return classData;
}
