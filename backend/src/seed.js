const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('./models/User');
const FoodItem = require('./models/FoodItem');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const seedDatabase = async () => {
  const mongoUri = process.env.MONGO_URI || '';
  if (!mongoUri) {
    console.error('MONGO_URI is required in backend/.env.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      dbName: 'foodshare',
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);

    const ensureUser = async (userData, label) => {
      const existing = await User.findOne({ email: userData.email });
      if (existing) {
        console.log(`${label} already exists:`, existing.email);
        return existing;
      }
      const created = await User.create(userData);
      console.log(`Created ${label}:`, created.email);
      return created;
    };

    await ensureUser(
      {
        name: 'System Admin',
        email: 'admin@test.com',
        password: 'test123456',
        role: 'admin',
        phone: '9000000000',
        organizationName: 'FoodShare Administration',
        address: 'Hyderabad',
      },
      'Admin user'
    );

    const restaurantUser = await ensureUser(
      {
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        password: 'test123456',
        role: 'restaurant',
        phone: '9876543210',
        organizationName: 'Green Spoon Kitchen',
        address: 'Banjara Hills, Hyderabad',
      },
      'Restaurant user'
    );

    const ngoUser1 = await ensureUser(
      {
        name: 'Hope Care NGO',
        email: 'ngo@test.com',
        password: 'test123456',
        role: 'NGO',
        phone: '9123456780',
        organizationName: 'Hope Care Foundation',
        address: 'Secunderabad, Hyderabad',
      },
      'NGO 1 user'
    );

    await ensureUser(
      {
        name: 'Helping Hands NGO',
        email: 'ngo2@test.com',
        password: 'test123456',
        role: 'NGO',
        phone: '9123456789',
        organizationName: 'Helping Hands Trust',
        address: 'Madhapur, Hyderabad',
      },
      'NGO 2 user'
    );

    const existingFoodCount = await FoodItem.countDocuments();
    if (existingFoodCount === 0) {
      const sixHoursFromNow = new Date(Date.now() + 6 * 60 * 60 * 1000);
      const sampleFoodItems = [
        {
          title: 'Vegetable Biryani & Raita',
          description: 'Freshly prepared surplus lunch trays packed in hygienic containers.',
          availableQuantity: 30,
          unit: 'plates',
          category: 'cooked',
          pickupAddress: 'Banjara Hills, Hyderabad',
          pickupTime: 'Today, 7:00 PM - 9:30 PM',
          imageUrl: '/uploads/sample-biryani.jpg',
          expiresAt: sixHoursFromNow,
          status: 'available',
          restaurant: restaurantUser._id,
          requests: [
            {
              ngo: ngoUser1._id,
              requestedQuantity: 10,
              status: 'pending',
            },
          ],
        },
        {
          title: 'Assorted Bread Loaves & Croissants',
          description: 'Day-end bakery batch in sealed food-grade packets.',
          availableQuantity: 20,
          unit: 'packets',
          category: 'bakery',
          pickupAddress: 'Jubilee Hills, Hyderabad',
          pickupTime: 'Today, before 10:00 PM',
          imageUrl: '/uploads/sample-bakery.jpg',
          status: 'available',
          restaurant: restaurantUser._id,
          requests: [],
        },
        {
          title: 'Dal Tadka, Paneer Curry & Rice',
          description: 'Warm vegetarian dinner boxes ready for immediate NGO pickup.',
          availableQuantity: 25,
          unit: 'meals',
          category: 'cooked',
          pickupAddress: 'Madhapur, Hyderabad',
          pickupTime: 'Today, 8:00 PM - 9:30 PM',
          imageUrl: '/uploads/sample-thali.jpg',
          status: 'available',
          restaurant: restaurantUser._id,
          requests: [],
        },
        {
          title: 'Fresh Cut Fruit & Salad Bowls',
          description: 'Chilled surplus fruit bowls from corporate catering.',
          availableQuantity: 15,
          unit: 'bowls',
          category: 'produce',
          pickupAddress: 'Hitech City, Hyderabad',
          pickupTime: 'Today, before 8:30 PM',
          imageUrl: '/uploads/sample-fruit-salad.jpg',
          status: 'available',
          restaurant: restaurantUser._id,
          requests: [],
        },
      ];

      await FoodItem.insertMany(sampleFoodItems);
      console.log(`Inserted ${sampleFoodItems.length} sample food items.`);
    } else {
      console.log(`FoodItems collection already has ${existingFoodCount} item(s).`);
    }
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log('MongoDB connection closed cleanly.');
    }
  }
};

seedDatabase();
