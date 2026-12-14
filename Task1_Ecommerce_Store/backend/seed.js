require('dotenv').config();
const User = require('./models/User');
const Product = require('./models/Product');
const { connectDB, disconnectDB } = require('./config/db');
const { sampleProducts } = require('./data/seedData');

/**
 * Seeds default users (admin + demo shopper) and sample products.
 * @param {Object} options
 * @param {boolean} options.reset - Clears existing products before inserting if true.
 */
async function seedDatabase({ reset = false } = {}) {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@novacart.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
  const userEmail = process.env.SEED_USER_EMAIL || 'customer@novacart.com';
  const userPassword = process.env.SEED_USER_PASSWORD || 'Customer@123';

  let adminUser = await User.findOne({ email: adminEmail });
  if (!adminUser) {
    adminUser = await User.create({
      name: 'Store Administrator',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });
    console.log(`Seeded admin user: ${adminEmail}`);
  }

  let demoUser = await User.findOne({ email: userEmail });
  if (!demoUser) {
    demoUser = await User.create({
      name: 'Aarav Sharma',
      email: userEmail,
      password: userPassword,
      role: 'user',
    });
    console.log(`Seeded demo customer: ${userEmail}`);
  }

  if (reset) {
    await Product.deleteMany({});
  }

  const existingCount = await Product.countDocuments();
  if (existingCount === 0) {
    await Product.insertMany(sampleProducts);
    console.log(`Seeded ${sampleProducts.length} sample products.`);
  } else {
    console.log(`Database already has ${existingCount} products. Skipping product insert.`);
  }

  return { adminUser, demoUser };
}

if (require.main === module) {
  const shouldReset = process.argv.includes('--reset');
  connectDB()
    .then(() => seedDatabase({ reset: shouldReset }))
    .then(async () => {
      console.log('Seed completed successfully.');
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await disconnectDB();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
