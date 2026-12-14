const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = process.env.MONGODB_URI;

  if ((!uri || uri.includes('<username>')) && process.env.USE_IN_MEMORY_DB === 'true') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Using in-memory MongoDB instance for local development/testing.');
  }

  if (!uri || uri.includes('<username>')) {
    throw new Error(
      'MONGODB_URI is not configured. Set MONGODB_URI in backend/.env or set USE_IN_MEMORY_DB=true for local preview.'
    );
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name || 'default'})`);
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDB,
  disconnectDB
};
