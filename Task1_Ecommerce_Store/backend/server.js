require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
const { seedDatabase } = require('./seed');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    // Auto-seed when running in ephemeral in-memory mode
    if (process.env.USE_MEMORY_DB === 'true') {
      await seedDatabase();
    }

    app.listen(PORT, () => {
      console.log(`NovaCart E-commerce Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
