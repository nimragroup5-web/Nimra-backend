import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { EmailVerification } from '../models/emailVerification.model.js';
import { User } from '../models/user.model.js';
import { sendEmailVerificationEmail } from '../services/brevo.service.js';

const genericMessage =
  'If this email can be registered, a verification code has been sent.';
const invalidCodeMessage = 'The verification code is invalid or expired.';
const maxOtpAttempts = 5;
const requestCooldownMs = 60_000;
const registrationTokenLifetimeMs = 10 * 60_000;

const getOtpLifetimeSeconds = () => {
  const lifetime = Number(process.env.EMAIL_VERIFICATION_OTP_TTL_SECONDS);
  if (!Number.isInteger(lifetime) || lifetime < 1) {
    const error = new Error(
      'EMAIL_VERIFICATION_OTP_TTL_SECONDS must be a positive integer',
    );
    error.status = 500;
    throw error;
  }
  return lifetime;
};

const hashOtp = (email, otp) => {
  if (!process.env.JWT_SECRET) {
    const error = new Error('JWT_SECRET must be configured to verify email codes');
    error.status = 500;
    throw error;
  }
  return createHmac('sha256', process.env.JWT_SECRET)
    .update(`${email}:${otp}`)
    .digest('hex');
};

const hashRegistrationToken = (token) =>
  createHash('sha256').update(token).digest('hex');

export const sendEmailVerificationOtp = async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase().trim();
    const existingUser = await User.exists({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const now = new Date();
    const otpLifetimeSeconds = getOtpLifetimeSeconds();
    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const otpHash = hashOtp(email, otp);
    let verification;

    try {
      verification = await EmailVerification.findOneAndUpdate(
        {
          email,
          $or: [
            { lastRequestedAt: { $lte: new Date(now.getTime() - requestCooldownMs) } },
          ],
        },
        {
          $set: {
            otpHash,
            registrationTokenHash: null,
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
        return res.json({ message: genericMessage });
      }
      throw err;
    }

    try {
      await sendEmailVerificationEmail(email, otp, otpLifetimeSeconds);
    } catch (err) {
      await EmailVerification.deleteOne({ _id: verification._id });
      throw err;
    }

    return res.json({ message: genericMessage });
  } catch (err) {
    return next(err);
  }
};

export const verifyEmailVerificationOtp = async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase().trim();
    const now = new Date();
    const verification = await EmailVerification.findOneAndUpdate(
      {
        email,
        expiresAt: { $gt: now },
        registrationTokenHash: null,
        attempts: { $lt: maxOtpAttempts },
      },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    ).select('+otpHash');

    if (!verification?.otpHash) {
      return res.status(400).json({ message: invalidCodeMessage });
    }

    const submittedHash = Buffer.from(hashOtp(email, req.body.otp), 'hex');
    const storedHash = Buffer.from(verification.otpHash, 'hex');
    if (!timingSafeEqual(submittedHash, storedHash)) {
      return res.status(400).json({ message: invalidCodeMessage });
    }

    const registrationToken = randomBytes(32).toString('hex');
    const registrationTokenHash = hashRegistrationToken(registrationToken);
    const tokenExpiresAt = new Date(Date.now() + registrationTokenLifetimeMs);
    const verified = await EmailVerification.findOneAndUpdate(
      {
        _id: verification._id,
        otpHash: verification.otpHash,
        expiresAt: { $gt: now },
        registrationTokenHash: null,
      },
      {
        $set: { registrationTokenHash, expiresAt: tokenExpiresAt },
        $unset: { otpHash: '' },
      },
      { returnDocument: 'after' },
    );

    if (!verified) {
      return res.status(400).json({ message: invalidCodeMessage });
    }

    return res.json({
      message: 'Email verified. Use the registration token to create your account.',
      email_verification_token: registrationToken,
      expires_in_seconds: registrationTokenLifetimeMs / 1000,
    });
  } catch (err) {
    return next(err);
  }
};
