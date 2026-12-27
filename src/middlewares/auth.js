import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';

export const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select('+token_version');
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    if ((decoded.token_version ?? 0) !== user.token_version) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    if (!user.is_approved) {
      return res.status(403).json({ message: 'Account pending approval' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

export const requireEmployee = (req, res, next) => {
  if (req.user?.role !== 'employee') {
    return res.status(403).json({ message: 'Employee access required' });
  }
  next();
};

export const requireAdminOrEmployee = (req, res, next) => {
  if (req.user?.role !== 'admin' && req.user?.role !== 'employee') {
    return res.status(403).json({ message: 'Admin or employee access required' });
  }
  next();
};
