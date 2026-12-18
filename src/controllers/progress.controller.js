import mongoose from "mongoose";
import { Class } from "../models/Class.js";
import { CourseProgress } from "../models/CourseProgress.js";

function calculateProgress(classData, progress) {
  const lessons = classData.modules.flatMap(
    (module) => module.lessons
  );

  const savedIds = new Set(
    (progress?.completedLessons || []).map(String)
  );

  const completedLessons = lessons
    .map((lesson) => String(lesson._id))
    .filter((id) => savedIds.has(id));

  const totalLessons = lessons.length;
  const completedCount = completedLessons.length;

  const percentage =
    totalLessons > 0
      ? Math.round(
          (completedCount / totalLessons) * 100
        )
      : 0;

  const isCompleted =
    totalLessons > 0 &&
    completedCount === totalLessons;

  return {
    classId: classData._id,
    totalLessons,
    completedLessons,
    completedCount,
    percentage,
    isCompleted,
    status: isCompleted
      ? "completed"
      : completedCount > 0
        ? "in_progress"
        : "not_started",
  };
}

// GET STUDENT CLASS PROGRESS

export async function getProgress(req, res) {
  const { classId } = req.params;

  if (!mongoose.isValidObjectId(classId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid class ID.",
    });
  }

  const classData = await Class.findOne({
    _id: classId,
    status: "published",
  });

  if (!classData) {
    return res.status(404).json({
      success: false,
      message: "Class not found.",
    });
  }

  const progress = await CourseProgress.findOne({
    user: req.userId,
    classId,
  });

  return res.json({
    success: true,
    data: calculateProgress(classData, progress),
  });
}

// MARK LESSON AS COMPLETED

export async function completeLesson(req, res) {
  const { classId, lessonId } = req.params;

  if (
    !mongoose.isValidObjectId(classId) ||
    !mongoose.isValidObjectId(lessonId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid class or lesson ID.",
    });
  }

  const classData = await Class.findOne({
    _id: classId,
    status: "published",
  });

  if (!classData) {
    return res.status(404).json({
      success: false,
      message: "Class not found.",
    });
  }

  const lessonExists = classData.modules.some(
    (module) =>
      module.lessons.some(
        (lesson) => String(lesson._id) === lessonId
      )
  );

  if (!lessonExists) {
    return res.status(404).json({
      success: false,
      message: "Lesson not found in this class.",
    });
  }

  const filter = {
    user: req.userId,
    classId,
  };

  const update = {
    $addToSet: {
      completedLessons: lessonId,
    },
  };

  let progress;

  try {
    progress = await CourseProgress.findOneAndUpdate(
      filter,
      update,
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;

    progress = await CourseProgress.findOneAndUpdate(
      filter,
      update,
      { new: true }
    );
  }

  return res.json({
    success: true,
    message: "Lesson completed successfully.",
    data: calculateProgress(classData, progress),
  });
}