import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { EmailVerification } from '../models/emailVerification.model.js';
import { User } from '../models/user.model.js';

const signToken = (userId, tokenVersion) =>
  jwt.sign({ id: userId, token_version: tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

export const signup = async (req, res, next) => {
  try {
    const {
      full_name,
      email,
      email_verification_token,
      password,
      address,
      phone_number,
      employee_id,
      designation,
      branch,
      department,
      experience,
      role,
    } = req.body;

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const verification = await EmailVerification.findOneAndUpdate(
      {
        email: normalizedEmail,
        registrationTokenHash: createHash('sha256')
          .update(email_verification_token)
          .digest('hex'),
        expiresAt: { $gt: new Date() },
      },
      { $set: { registrationTokenHash: null, expiresAt: new Date() } },
      { returnDocument: 'after' },
    );

    if (!verification) {
      return res.status(403).json({ message: 'Verify your email before registering' });
    }

    // Bootstrap: first admin is auto-approved so someone can approve others
    let is_approved = "pending";
    if (role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin', is_approved: 'approved' });
      is_approved = adminCount === 0 ? "approved" : "pending";
    }

    const user = await User.create({
      full_name,
      email: normalizedEmail,
      password,
      address,
      phone_number,
      employee_id,
      designation,
      branch,
      department,
      experience,
      role,
      is_email_verified: true,
      is_approved,
    });

    res.status(201).json({
      message: is_approved
        ? 'Registration successful. You can log in now.'
        : 'Registration successful. Await admin approval before login.',
      user,
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+password +token_version'
    );

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.is_approved) {
      return res.status(403).json({
        message: 'Account pending admin approval',
      });
    }

    const token = signToken(user._id, user.token_version);

    res.json({
      message: 'Login successful',
      token,
      user,
    });
  } catch (err) {
    next(err);
  }
};
