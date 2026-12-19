const mongoose = require('mongoose');

const foodRequestSchema = new mongoose.Schema(
  {
    ngo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestedQuantity: {
      type: Number,
      required: [true, 'Requested quantity is required'],
      min: [1, 'Requested quantity must be at least 1'],
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
  }
);

const foodItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Food title is required'],
      trim: true,
      maxlength: [120, 'Food title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    availableQuantity: {
      type: Number,
      required: [true, 'Available quantity is required'],
      min: [0, 'Available quantity cannot be negative'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'plates',
      maxlength: [30, 'Unit cannot exceed 30 characters'],
    },
    category: {
      type: String,
      enum: {
        values: ['cooked', 'packaged', 'bakery', 'produce', 'other'],
        message: 'Invalid food category',
      },
      default: 'cooked',
    },
    pickupAddress: {
      type: String,
      required: [true, 'Pickup address is required'],
      trim: true,
      maxlength: [300, 'Pickup address cannot exceed 300 characters'],
    },
    pickupTime: {
      type: String,
      trim: true,
      default: 'Today, before 9:00 PM',
      maxlength: [100, 'Pickup time cannot exceed 100 characters'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Image URL cannot exceed 500 characters'],
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ['available', 'collected', 'expired'],
        message: 'Status must be available, collected, or expired',
      },
      default: 'available',
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Restaurant reference is required'],
    },
    requests: [foodRequestSchema],
  },
  {
    timestamps: true,
  }
);

const FoodItem = mongoose.model('FoodItem', foodItemSchema);

module.exports = FoodItem;
