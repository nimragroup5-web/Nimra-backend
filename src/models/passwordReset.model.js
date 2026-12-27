import mongoose from 'mongoose';

const passwordResetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    otpHash: { type: String, select: false },
    resetTokenHash: { type: String, default: null, select: false },
    attempts: { type: Number, default: 0, min: 0 },
    lastRequestedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

export const PasswordReset = mongoose.model('PasswordReset', passwordResetSchema);
