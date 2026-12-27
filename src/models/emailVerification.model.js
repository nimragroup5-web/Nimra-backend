import mongoose from 'mongoose';

const emailVerificationSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    otpHash: { type: String, select: false },
    registrationTokenHash: { type: String, default: null, select: false },
    attempts: { type: Number, default: 0, min: 0 },
    lastRequestedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

export const EmailVerification = mongoose.model(
  'EmailVerification',
  emailVerificationSchema,
);
