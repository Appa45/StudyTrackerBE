import mongoose from 'mongoose';

const mobileAuthCodeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    codeHash: {
      type: String,
      required: true,
      unique: true,
    },

    purpose: {
      type: String,
      enum: ['exchange', 'session'],
      required: true,
    },

    refreshSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RefreshToken',
      default: null,
    },

    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

mobileAuthCodeSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

export const MobileAuthCode =
  mongoose.models.MobileAuthCode ||
  mongoose.model(
    'MobileAuthCode',
    mobileAuthCodeSchema
  );

export default MobileAuthCode;