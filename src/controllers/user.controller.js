import { User } from '../models/user.model.js';

export const getPendingUsers = async (_req, res, next) => {
  try {
    const users = await User.find({ is_approved: 'pending' }).sort({ createdAt: -1 });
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

const listByRole = (role) => async (_req, res, next) => {
  try {
    const users = await User.find({ role }).sort({ createdAt: -1 });
    res.json({ count: users.length, users });
  } catch (err) {
    next(err);
  }
};

const getByRole = (role) => async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, role });
    if (!user) return res.status(404).json({ message: `${role} not found` });
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

const createByRole = (role) => async (req, res, next) => {
  try {
    const { first_name, last_name, email, password, address, phone_number } = req.body;

    if (!first_name || !last_name || !email || !password) {
      return res.status(400).json({
        message: 'first_name, last_name, email, and password are required',
      });
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const user = await User.create({
      first_name,
      last_name,
      email,
      password,
      address,
      phone_number,
      role,
      is_approved: 'approved',
    });

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
};

const updateByRole = (role) => async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, role }).select('+password');
    if (!user) return res.status(404).json({ message: `${role} not found` });

    const { first_name, last_name, email, password, address, phone_number, is_approved } =
      req.body;

    if (email && email.toLowerCase().trim() !== user.email) {
      const exists = await User.findOne({ email: email.toLowerCase().trim() });
      if (exists) return res.status(409).json({ message: 'Email already registered' });
      user.email = email;
    }

    if (first_name !== undefined) user.first_name = first_name;
    if (last_name !== undefined) user.last_name = last_name;
    if (address !== undefined) user.address = address;
    if (phone_number !== undefined) user.phone_number = phone_number;
    if (password) user.password = password;

    if (is_approved !== undefined) {
      if (!['pending', 'approved', 'rejected'].includes(is_approved)) {
        return res.status(400).json({
          message: 'is_approved must be pending, approved, or rejected',
        });
      }
      user.is_approved = is_approved;
    }

    await user.save();
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

const deleteByRole = (role) => async (req, res, next) => {
  try {
    const user = await User.findOneAndDelete({ _id: req.params.id, role });
    if (!user) return res.status(404).json({ message: `${role} not found` });
    res.json({ message: `${role} removed` });
  } catch (err) {
    next(err);
  }
};

export const getEmployees = listByRole('employee');
export const getEmployee = getByRole('employee');
export const createEmployee = createByRole('employee');
export const updateEmployee = updateByRole('employee');
export const deleteEmployee = deleteByRole('employee');

export const getClients = listByRole('client');
export const getClient = getByRole('client');
export const createClient = createByRole('client');
export const updateClient = updateByRole('client');
export const deleteClient = deleteByRole('client');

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
