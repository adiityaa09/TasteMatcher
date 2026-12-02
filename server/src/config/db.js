import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error('Missing MONGODB_URI environment variable.');
  }

  // Default to the "tastematch" database if the connection string has no db path
  const options = {};
  try {
    const parsed = new URL(env.mongodbUri);
    if (!parsed.pathname || parsed.pathname === '/') {
      options.dbName = 'tastematch';
    }
  } catch {
    options.dbName = 'tastematch';
  }

  await mongoose.connect(env.mongodbUri, options);
  console.log('Connected to MongoDB');
}
