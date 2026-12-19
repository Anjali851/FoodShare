const express = require('express');
const mongoose = require('mongoose');
const FoodItem = require('../models/FoodItem');
const { requireAuth, requireRole } = require('../middleware/auth');
const { uploadFoodPhoto, saveFoodImage } = require('../middleware/upload');

const router = express.Router();

const EDITABLE_LISTING_FIELDS = [
  'title',
  'description',
  'availableQuantity',
  'unit',
  'category',
  'pickupAddress',
  'pickupTime',
  'expiresAt',
  'imageUrl',
];

const populateFoodItem = (query) =>
  query
    .populate('restaurant', 'name organizationName address phone')
    .populate('requests.ngo', 'name organizationName phone');

const isOwnerRestaurant = (item, userId) =>
  String(item.restaurant) === String(userId);

const isItemExpired = (item) =>
  item.status === 'expired' ||
  (Boolean(item.expiresAt) && new Date(item.expiresAt).getTime() <= Date.now());

const computeStatus = (availableQuantity, expiresAt) => {
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    return 'expired';
  }
  return availableQuantity === 0 ? 'collected' : 'available';
};

const parseOptionalDate = (rawValue) => {
  if (rawValue === undefined) return { provided: false, value: undefined };
  if (rawValue === null || rawValue === '') return { provided: true, value: null };
  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) {
    return { provided: true, invalid: true };
  }
  return { provided: true, value: parsed };
};

// Automatically mark available listings whose deadline has passed as expired
const markExpiredListings = async () => {
  await FoodItem.updateMany(
    {
      status: 'available',
      expiresAt: { $ne: null, $lte: new Date() },
    },
    { $set: { status: 'expired' } }
  );
};

// GET /api/food-items — list food items with optional status, category, and search filters
router.get('/', async (req, res, next) => {
  try {
    await markExpiredListings();

    const filter = {};
    if (
      req.query.status &&
      ['available', 'collected', 'expired'].includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }
    if (
      req.query.category &&
      ['cooked', 'packaged', 'bakery', 'produce', 'other'].includes(req.query.category)
    ) {
      filter.category = req.query.category;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const escaped = String(req.query.search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.title = { $regex: escaped, $options: 'i' };
    }

    const items = await populateFoodItem(FoodItem.find(filter)).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/food-items — create a food listing for the authenticated restaurant
router.post(
  '/',
  requireAuth,
  requireRole('restaurant'),
  uploadFoodPhoto,
  async (req, res, next) => {
    try {
      const {
        title,
        description,
        availableQuantity,
        unit,
        category,
        pickupAddress,
        pickupTime,
        expiresAt,
        imageUrl: rawImageUrl,
      } = req.body || {};

      const qty = Number(availableQuantity);
      if (!title || !pickupAddress || !Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: 'title, pickupAddress, and a whole availableQuantity (>= 1) are required',
        });
      }

      if (typeof rawImageUrl === 'string' && rawImageUrl.trim().startsWith('data:')) {
        return res.status(400).json({
          success: false,
          message: 'Base64 images are not allowed; upload an image file instead',
        });
      }

      const parsedExpiry = parseOptionalDate(expiresAt);
      if (parsedExpiry.invalid) {
        return res.status(400).json({
          success: false,
          message: 'Invalid expiration date format',
        });
      }
      if (parsedExpiry.value && parsedExpiry.value.getTime() <= Date.now()) {
        return res.status(400).json({
          success: false,
          message: 'Expiration deadline must be in the future',
        });
      }

      const imageUrl = req.file
        ? await saveFoodImage(req.file)
        : typeof rawImageUrl === 'string'
          ? rawImageUrl.trim()
          : '';

      const item = await FoodItem.create({
        title,
        description,
        availableQuantity: qty,
        unit: unit || 'plates',
        category,
        pickupAddress,
        pickupTime,
        imageUrl,
        expiresAt: parsedExpiry.provided ? parsedExpiry.value : null,
        status: 'available',
        restaurant: req.user._id,
      });

      const populatedItem = await populateFoodItem(FoodItem.findById(item._id));

      return res.status(201).json({
        success: true,
        message: 'Food listing created successfully',
        data: populatedItem,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// PATCH /api/food-items/:id — update own food listing (Restaurant owner only)
router.patch(
  '/:id',
  requireAuth,
  requireRole('restaurant'),
  uploadFoodPhoto,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid food item ID format',
        });
      }

      const item = await FoodItem.findById(id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Food item not found',
        });
      }

      if (!isOwnerRestaurant(item, req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'You can only edit your own food listings',
        });
      }

      const body = req.body || {};
      let hasUpdates = false;

      if (typeof body.imageUrl === 'string' && body.imageUrl.trim().startsWith('data:')) {
        return res.status(400).json({
          success: false,
          message: 'Base64 images are not allowed; upload an image file instead',
        });
      }

      for (const field of EDITABLE_LISTING_FIELDS) {
        if (body[field] === undefined) continue;

        if (field === 'availableQuantity') {
          const qty = Number(body.availableQuantity);
          if (!Number.isInteger(qty) || qty < 0) {
            return res.status(400).json({
              success: false,
              message: 'Available quantity must be a whole number of 0 or more',
            });
          }
          item.availableQuantity = qty;
        } else if (field === 'expiresAt') {
          const parsedExpiry = parseOptionalDate(body.expiresAt);
          if (parsedExpiry.invalid) {
            return res.status(400).json({
              success: false,
              message: 'Invalid expiration date format',
            });
          }
          item.expiresAt = parsedExpiry.value;
        } else {
          item[field] = body[field];
        }
        hasUpdates = true;
      }

      if (req.file) {
        item.imageUrl = await saveFoodImage(req.file);
        hasUpdates = true;
      }

      if (!hasUpdates) {
        return res.status(400).json({
          success: false,
          message: 'Please provide at least one valid field to update',
        });
      }

      item.status = computeStatus(item.availableQuantity, item.expiresAt);
      await item.save();
      const populatedItem = await populateFoodItem(FoodItem.findById(item._id));

      return res.status(200).json({
        success: true,
        message: 'Food listing updated successfully',
        data: populatedItem,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// DELETE /api/food-items/:id — remove a food listing (Admin or owning Restaurant)
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin', 'restaurant'),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid food item ID format',
        });
      }

      const item = await FoodItem.findById(id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Food item not found',
        });
      }

      if (req.user.role === 'restaurant' && !isOwnerRestaurant(item, req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'You can only delete your own food listings',
        });
      }

      await FoodItem.findByIdAndDelete(id);

      return res.status(200).json({
        success: true,
        message: 'Food item deleted successfully',
        data: { id: item._id },
      });
    } catch (error) {
      return next(error);
    }
  }
);

// PATCH /api/food-items/:id/quantity — add more quantity to own listing
router.patch(
  '/:id/quantity',
  requireAuth,
  requireRole('restaurant'),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { addQuantity } = req.body || {};

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid food item ID format',
        });
      }

      const qty = Number(addQuantity);
      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: 'Quantity to add must be a whole number of at least 1',
        });
      }

      const item = await FoodItem.findById(id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Food item not found',
        });
      }

      if (!isOwnerRestaurant(item, req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'You can only update quantity on your own food listings',
        });
      }

      if (isItemExpired(item)) {
        if (item.status !== 'expired') {
          item.status = 'expired';
          await item.save();
        }
        return res.status(400).json({
          success: false,
          message: 'Cannot add quantity to an expired listing. Edit the expiration deadline first.',
        });
      }

      item.availableQuantity += qty;
      item.status = 'available';
      await item.save();

      const populatedItem = await populateFoodItem(FoodItem.findById(item._id));

      return res.status(200).json({
        success: true,
        message: `Added ${qty} ${item.unit}. Total available: ${item.availableQuantity} ${item.unit}`,
        data: populatedItem,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// POST /api/food-items/:id/request — NGO submits a validated pickup request
router.post('/:id/request', requireAuth, requireRole('NGO'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { requestedQuantity } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid food item ID format',
      });
    }

    const qty = Number(requestedQuantity);
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({
        success: false,
        message: 'Requested quantity must be a whole number of at least 1',
      });
    }

    const item = await FoodItem.findById(id);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Food item not found',
      });
    }

    if (isItemExpired(item)) {
      if (item.status !== 'expired') {
        item.status = 'expired';
        await item.save();
      }
      return res.status(400).json({
        success: false,
        message: 'This food listing has expired and is no longer accepting requests',
      });
    }

    if (item.status === 'collected' || item.availableQuantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'This food listing is already collected and unavailable for requests',
      });
    }

    if (qty > item.availableQuantity) {
      return res.status(400).json({
        success: false,
        message: `Cannot request ${qty} ${item.unit}: only ${item.availableQuantity} ${item.unit} available`,
      });
    }

    item.requests.push({
      ngo: req.user._id,
      requestedQuantity: qty,
      status: 'pending',
    });

    await item.save();

    const populatedItem = await populateFoodItem(FoodItem.findById(item._id));

    return res.status(201).json({
      success: true,
      message: 'Food request sent successfully',
      data: populatedItem,
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/food-items/:id/requests/:requestId — NGO cancels its own pending request
router.delete(
  '/:id/requests/:requestId',
  requireAuth,
  requireRole('NGO'),
  async (req, res, next) => {
    try {
      const { id, requestId } = req.params;

      if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(requestId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid food item or request ID format',
        });
      }

      const item = await FoodItem.findById(id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Food item not found',
        });
      }

      const foodRequest = item.requests.id(requestId);
      if (!foodRequest) {
        return res.status(404).json({
          success: false,
          message: 'Food request not found',
        });
      }

      if (String(foodRequest.ngo) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'You can only cancel your own food requests',
        });
      }

      if (foodRequest.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: `Cannot cancel a request that has already been ${foodRequest.status}`,
        });
      }

      const idx = item.requests.findIndex((r) => String(r._id) === String(requestId));
      item.requests.splice(idx, 1);
      await item.save();

      const populatedItem = await populateFoodItem(FoodItem.findById(item._id));

      return res.status(200).json({
        success: true,
        message: 'Food request cancelled',
        data: populatedItem,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// PATCH /api/food-items/:id/requests/:requestId — Owning restaurant approves or rejects a request
router.patch(
  '/:id/requests/:requestId',
  requireAuth,
  requireRole('restaurant'),
  async (req, res, next) => {
    try {
      const { id, requestId } = req.params;
      const { action } = req.body || {};

      if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(requestId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid food item or request ID format',
        });
      }

      if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({
          success: false,
          message: 'Action must be approve or reject',
        });
      }

      const item = await FoodItem.findById(id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Food item not found',
        });
      }

      if (!isOwnerRestaurant(item, req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'You can only respond to requests on your own food listings',
        });
      }

      const foodRequest = item.requests.id(requestId);
      if (!foodRequest) {
        return res.status(404).json({
          success: false,
          message: 'Food request not found',
        });
      }

      if (foodRequest.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: `This request has already been ${foodRequest.status}`,
        });
      }

      if (action === 'reject') {
        foodRequest.status = 'rejected';
        await item.save();

        const populatedItem = await populateFoodItem(FoodItem.findById(item._id));
        return res.status(200).json({
          success: true,
          message: 'Request rejected',
          data: populatedItem,
        });
      }

      if (isItemExpired(item)) {
        if (item.status !== 'expired') {
          item.status = 'expired';
          await item.save();
        }
        return res.status(400).json({
          success: false,
          message: 'Cannot approve request: this food listing has expired',
        });
      }

      if (foodRequest.requestedQuantity > item.availableQuantity) {
        return res.status(400).json({
          success: false,
          message: `Cannot approve ${foodRequest.requestedQuantity} ${item.unit}: only ${item.availableQuantity} ${item.unit} available`,
        });
      }

      // Atomic conditional update prevents over-allocating if two approvals happen concurrently
      const updated = await FoodItem.findOneAndUpdate(
        {
          _id: id,
          restaurant: req.user._id,
          status: 'available',
          availableQuantity: { $gte: foodRequest.requestedQuantity },
          requests: {
            $elemMatch: { _id: requestId, status: 'pending' },
          },
        },
        {
          $inc: { availableQuantity: -foodRequest.requestedQuantity },
          $set: { 'requests.$.status': 'approved' },
        },
        { returnDocument: 'after' }
      );

      if (!updated) {
        return res.status(409).json({
          success: false,
          message:
            'Available quantity changed or this request was already processed. Please refresh.',
        });
      }

      if (updated.availableQuantity === 0 && updated.status !== 'collected') {
        updated.status = 'collected';
        await updated.save();
      }

      const populatedItem = await populateFoodItem(FoodItem.findById(updated._id));

      return res.status(200).json({
        success: true,
        message: `Approved ${foodRequest.requestedQuantity} ${updated.unit}. Remaining available: ${updated.availableQuantity} ${updated.unit}`,
        data: populatedItem,
      });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
