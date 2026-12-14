require('dotenv').config();
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const User = require('./models/User');
const { seedDatabase } = require('./scripts/seedData');

const PORT = parseInt(process.env.PORT, 10) || 5000;

async function startServer() {
  try {
    await connectDB();

    if (process.env.USE_IN_MEMORY_DB === 'true') {
      const existingUsers = await User.countDocuments();
      if (existingUsers === 0) {
        const summary = await seedDatabase({ clearExisting: false });
        console.log(
          `[Server] Auto-seeded in-memory DB (${summary.usersCount} users, ${summary.postsCount} posts).`
        );
      }
    }

    const server = app.listen(PORT, () => {
      console.log(`[Server] SocialConnect running on http://localhost:${PORT}`);
    });

    const shutdown = async () => {
      console.log('[Server] Shutting down gracefully...');
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[Server] Failed to start:', err.message);
    process.exit(1);
  }
}

startServer();
