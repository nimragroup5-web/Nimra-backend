import { User } from '../models/user.model.js';

export const getPendingUsers = async (_req, res, next) => {
  try {
    const users = await User.find({ is_approved: false }).sort({ createdAt: -1 });
    res.json({ count: users.length, users });
  } catch (err) {
    next(err);
  }
};

export const approveUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { is_approved: true },
      { returnDocument: 'after' }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'User approved',
      user,
    });
  } catch (err) {
    next(err);
  }
};

export const rejectUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.is_approved) {
      return res.status(400).json({ message: 'User is already approved' });
    }

    await user.deleteOne();

    res.json({ message: 'Registration rejected and user removed' });
  } catch (err) {
    next(err);
  }
};
