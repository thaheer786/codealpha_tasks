require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('./seedData');

async function runSeed() {
  try {
    await connectDB();
    const summary = await seedDatabase({ clearExisting: true });
    console.log(
      `[Seed] Successfully seeded ${summary.usersCount} users and ${summary.postsCount} posts.`
    );
    console.log(
      `[Seed] Demo login -> username: ${summary.demoAccount.username} | email: ${summary.demoAccount.email} | password: ${summary.demoAccount.password}`
    );
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Failed:', err.message);
    await disconnectDB();
    process.exit(1);
  }
}

runSeed();
