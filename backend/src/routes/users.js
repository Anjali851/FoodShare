const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_UPDATE_FIELDS = [
  'name',
  'email',
  'role',
  'phone',
  'organizationName',
  'address',
  'location',
];

// All user-management routes require an authenticated Admin
router.use(requireAuth, requireRole('admin'));

// GET /api/users — list all users without password hashes
router.get('/', async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      message:
        users.length === 0
          ? 'No users found in the database'
          : 'Users retrieved successfully',
      data: users,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/users — create a new user (Admin, Restaurant, or NGO)
router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role,
      phone,
      organizationName,
      address,
      location,
    } = req.body || {};

    const missingFields = [];
    if (!name || !String(name).trim()) missingFields.push('name');
    if (!email || !String(email).trim()) missingFields.push('email');
    if (!password) missingFields.push('password');

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required field(s): ${missingFields.join(', ')}`,
      });
    }

    const userData = { name, email, password };
    if (role !== undefined) userData.role = role;
    if (phone !== undefined) userData.phone = phone;
    if (organizationName !== undefined) userData.organizationName = organizationName;
    if (address !== undefined) userData.address = address;
    if (location !== undefined) userData.location = location;

    const createdUser = await User.create(userData);

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: createdUser,
    });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/users/:id — update profile fields
router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format',
      });
    }

    const body = req.body || {};
    if (body.password !== undefined || body.accountStatus !== undefined) {
      return res.status(400).json({
        success: false,
        message: 'Password and accountStatus cannot be updated through this endpoint',
      });
    }

    const updates = {};
    for (const field of ALLOWED_UPDATE_FIELDS) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one valid field to update',
      });
    }

    const updatedUser = await User.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true,
    }).select('-password');

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/users/:id — delete a user
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format',
      });
    }

    const deletedUser = await User.findByIdAndDelete(id).select('-password');
    if (!deletedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully',
      data: {
        id: deletedUser._id,
        email: deletedUser.email,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/users/:id/status — activate or suspend a user account
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { accountStatus } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format',
      });
    }

    if (!['active', 'suspended'].includes(accountStatus)) {
      return res.status(400).json({
        success: false,
        message: 'accountStatus must be active or suspended',
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      { accountStatus },
      { returnDocument: 'after', runValidators: true }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: `User marked as ${accountStatus}`,
      data: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
