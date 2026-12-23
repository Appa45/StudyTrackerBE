
import mongoose from 'mongoose';

// ==========================================
// LESSON SCHEMA
// ==========================================

const lessonSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      default: '',
    },

    videoUrl: {
      type: String,
      required: true,
    },

    publicId: {
      type: String,
      default: '',
    },

    assetId: {
      type: String,
      default: '',
    },

    videoType: {
      type: String,
      enum: ['cloudinary', 'youtube'],
      default: 'cloudinary',
    },

    duration: {
      type: Number,
      default: 0,
      min: 0,
    },

    format: {
      type: String,
      default: '',
    },

    bytes: {
      type: Number,
      default: 0,
    },

    width: {
      type: Number,
      default: 0,
    },

    height: {
      type: Number,
      default: 0,
    },

    thumbnail: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// MODULE SCHEMA
// ==========================================

const moduleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    lessons: {
      type: [lessonSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// CLASS SCHEMA
// ==========================================

const classSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },
    grade: {
  type: String,
  trim: true,
  default: '',
  maxlength: 80,
},

subject: {
  type: String,
  trim: true,
  default: '',
  maxlength: 100,
},

    difficulty: {
      type: String,
      enum: [
        'Beginner',
        'Intermediate',
        'Advanced',
      ],
      default: 'Beginner',
    },

    thumbnail: {
      type: String,
      default: '',
    },

    thumbnailPublicId: { type: String, select: false },
    pendingThumbnail: { type: String, select: false },

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
      index: true,
    },

    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },

    modules: {
      type: [moduleSchema],
      default: [],
    },

    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,

    collection: 'classes',

    toJSON: {
      virtuals: true,
    },

    toObject: {
      virtuals: true,
    },
  }
);

// ==========================================
// VIRTUAL FIELDS
// ==========================================

// Automatically calculate total lessons
classSchema.virtual('lessonCount').get(function () {
  return this.modules.reduce(
    (total, module) => total + module.lessons.length,
    0
  );
});

// Automatically calculate total video duration
classSchema.virtual('totalDuration').get(function () {
  return this.modules.reduce(
    (total, module) =>
      total +
      module.lessons.reduce(
        (duration, lesson) =>
          duration + (lesson.duration || 0),
        0
      ),
    0
  );
});

// ==========================================
// DATABASE INDEXES
// ==========================================

classSchema.index({
  teacher: 1,
  createdAt: -1,
});

classSchema.index({
  status: 1,
  publishedAt: -1,
});


// ==========================================
// MODEL EXPORT
// ==========================================

export const Class =
  mongoose.models.Class ||
  mongoose.model('Class', classSchema);

export default Class;
