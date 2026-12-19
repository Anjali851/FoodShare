const express = require('express');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const { signAuthToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login — verify email, password, role, and status, then issue JWT
router.post('/login', async (req, res, next) => {
  try {
    const { email, password, role } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const user = await User.findOne({
      email: String(email).toLowerCase().trim(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (role && user.role !== role) {
      return res.status(403).json({
        success: false,
        message: `This account is registered as "${user.role}", not "${role}"`,
      });
    }

    if (user.accountStatus === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'This account has been suspended',
      });
    }

    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      data: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/auth/me — return the authenticated user profile
router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({
    success: true,
    data: req.user,
  });
});

module.exports = router;
