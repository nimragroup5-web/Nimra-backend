import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

export const signup = async (req, res, next) => {
  try {
    const { first_name, last_name, email, password, address, phone_number, role } =
      req.body;

    if (!first_name || !last_name || !email || !password || !role) {
      return res.status(400).json({
        message: 'first_name, last_name, email, password, and role are required',
      });
    }

    if (!['employee', 'admin', 'client'].includes(role)) {
      return res.status(400).json({
        message: 'role must be employee, admin, or client',
      });
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    // Bootstrap: first admin is auto-approved so someone can approve others
    let is_approved = false;
    if (role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin', is_approved: true });
      is_approved = adminCount === 0;
    }

    const user = await User.create({
      first_name,
      last_name,
      email,
      password,
      address,
      phone_number,
      role,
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
      '+password'
    );

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.is_approved) {
      return res.status(403).json({
        message: 'Account pending admin approval',
      });
    }

    const token = signToken(user._id);

    res.json({
      message: 'Login successful',
      token,
      user,
    });
  } catch (err) {
    next(err);
  }
};
