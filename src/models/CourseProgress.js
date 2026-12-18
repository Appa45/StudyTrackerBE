import mongoose from "mongoose";

const courseProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },

    completedLessons: [
      {
        type: mongoose.Schema.Types.ObjectId,
      },
    ],
  },
  {
    timestamps: true,
  }
);

courseProgressSchema.index(
  { user: 1, classId: 1 },
  { unique: true }
);

export const CourseProgress =
  mongoose.models.CourseProgress ||
  mongoose.model(
    "CourseProgress",
    courseProgressSchema
  );