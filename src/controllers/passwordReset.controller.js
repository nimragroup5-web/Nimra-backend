import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PasswordReset } from '../models/passwordReset.model.js';
import { User } from '../models/user.model.js';
import { sendPasswordResetEmail } from '../services/brevo.service.js';

const genericRequestMessage =
  'If an account exists for this email, a password reset code has been sent.';
const invalidResetMessage = 'The reset code or token is invalid or expired.';
const maxOtpAttempts = 5;
const requestCooldownMs = 60_000;
const resetTokenLifetimeMs = 5 * 60_000;

const getOtpLifetimeSeconds = () => {
  const lifetime = Number(process.env.PASSWORD_RESET_OTP_TTL_SECONDS);
  if (!Number.isInteger(lifetime) || lifetime < 1) {
    const error = new Error('PASSWORD_RESET_OTP_TTL_SECONDS must be a positive integer');
    error.status = 500;
    throw error;
  }
  return lifetime;
};

const hashOtp = (userId, otp) => {
  if (!process.env.JWT_SECRET) {
    const error = new Error('JWT_SECRET must be configured to verify password reset codes');
    error.status = 500;
    throw error;
  }
  return createHmac('sha256', process.env.JWT_SECRET)
    .update(`${userId}:${otp}`)
    .digest('hex');
};

const hashResetToken = (token) => createHash('sha256').update(token).digest('hex');

export const requestPasswordReset = async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase().trim();
    const user = await User.findOne({ email }).select('_id');

    if (!user) {
      return res.json({ message: genericRequestMessage });
    }

    const now = new Date();
    const otpLifetimeSeconds = getOtpLifetimeSeconds();
    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const otpHash = hashOtp(user._id, otp);
    let resetRecord;

    try {
      resetRecord = await PasswordReset.findOneAndUpdate(
        {
          userId: user._id,
          $or: [{ lastRequestedAt: { $lte: new Date(now.getTime() - requestCooldownMs) } }],
        },
        {
          $set: {
            otpHash,
            resetTokenHash: null,
            attempts: 0,
            lastRequestedAt: now,
            expiresAt: new Date(now.getTime() + otpLifetimeSeconds * 1000),
          },
        },
        {
          returnDocument: 'after',
          upsert: true,
          setDefaultsOnInsert: true,
        },
      );
    } catch (err) {
      if (err.code === 11000) {
        return res.json({ message: genericRequestMessage });
      }
      throw err;
    }

    try {
      await sendPasswordResetEmail(email, otp, otpLifetimeSeconds);
    } catch (err) {
      await PasswordReset.deleteOne({ _id: resetRecord._id });
      throw err;
    }

    return res.json({ message: genericRequestMessage });
  } catch (err) {
    return next(err);
  }
};

export const verifyPasswordResetOtp = async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase().trim();
    const user = await User.findOne({ email }).select('_id');
    if (!user) {
      return res.status(400).json({ message: invalidResetMessage });
    }

    const now = new Date();
    const resetRecord = await PasswordReset.findOneAndUpdate(
      {
        userId: user._id,
        expiresAt: { $gt: now },
        resetTokenHash: null,
        attempts: { $lt: maxOtpAttempts },
      },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    ).select('+otpHash');

    if (!resetRecord?.otpHash) {
      return res.status(400).json({ message: invalidResetMessage });
    }

    const submittedHash = Buffer.from(hashOtp(user._id, req.body.otp), 'hex');
    const storedHash = Buffer.from(resetRecord.otpHash, 'hex');
    if (!timingSafeEqual(submittedHash, storedHash)) {
      return res.status(400).json({ message: invalidResetMessage });
    }

    const resetToken = randomBytes(32).toString('hex');
    const resetTokenHash = hashResetToken(resetToken);
    const resetTokenExpiresAt = new Date(Date.now() + resetTokenLifetimeMs);
    const verified = await PasswordReset.findOneAndUpdate(
      {
        _id: resetRecord._id,
        otpHash: resetRecord.otpHash,
        expiresAt: { $gt: now },
        resetTokenHash: null,
      },
      {
        $set: { resetTokenHash, expiresAt: resetTokenExpiresAt },
        $unset: { otpHash: '' },
      },
      { returnDocument: 'after' },
    );

    if (!verified) {
      return res.status(400).json({ message: invalidResetMessage });
    }

    return res.json({
      message: 'Reset code verified. Use the reset token to set a new password.',
      reset_token: resetToken,
      expires_in_seconds: resetTokenLifetimeMs / 1000,
    });
  } catch (err) {
    return next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase().trim();
    const user = await User.findOne({ email }).select('+token_version');
    if (!user) {
      return res.status(400).json({ message: invalidResetMessage });
    }

    const now = new Date();
    const resetRecord = await PasswordReset.findOneAndUpdate(
      {
        userId: user._id,
        resetTokenHash: hashResetToken(req.body.reset_token),
        expiresAt: { $gt: now },
      },
      { $set: { resetTokenHash: null, expiresAt: now } },
      { returnDocument: 'after' },
    );

    if (!resetRecord) {
      return res.status(400).json({ message: invalidResetMessage });
    }

    user.password = req.body.new_password;
    user.token_version += 1;
    await user.save();

    return res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    return next(err);
  }
};
