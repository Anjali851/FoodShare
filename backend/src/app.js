const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const foodItemRoutes = require('./routes/foodItems');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const app = express();

// Allow browser requests from the configured frontend origin
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Parse JSON and URL-encoded request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded food listing images
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

// Health check endpoint confirming server and MongoDB status
app.get('/api/health', async (req, res) => {
  const readyState = mongoose.connection.readyState;
  let databaseStatus = READY_STATE_LABELS[readyState] || 'unknown';

  if (readyState === 1 && mongoose.connection.db) {
    try {
      await mongoose.connection.db.admin().ping();
      databaseStatus = 'connected';
    } catch {
      databaseStatus = 'disconnected';
    }
  }

  res.status(200).json({
    success: true,
    server: 'online',
    database: databaseStatus,
    message: 'FoodShare API is running',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/food-items', foodItemRoutes);

// Handle unknown routes and unexpected errors
app.use(notFound);
app.use(errorHandler);

module.exports = app;
